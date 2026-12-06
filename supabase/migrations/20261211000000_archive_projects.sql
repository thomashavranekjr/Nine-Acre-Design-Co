-- Archiving and deleting projects (decided 2026-12-06). Owners only (Addendum A2: project.manage).
--
-- An archived project is read-only for everyone: clients keep reading its published pages, the
-- team keeps reading drafts and notes, and nobody writes anything (pages, drafts, publishing,
-- comments, reviews, access, time, brand elements, uploads) until an Owner unarchives it. That's
-- enforced by a trigger on every table that belongs to a project, so no policy or function can
-- forget it. Only an archived project can be deleted; deleting cascades to everything in it, and
-- the audit log keeps a record. The app removes the project's uploaded files first.

alter table public.projects add column archived_at timestamptz;

/** Is this project archived? (A project that no longer exists, mid-delete, isn't.) */
create function private.archived(pid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select archived_at is not null from public.projects where id = pid), false)
$$;

/** Refuses any write to a row of an archived project. TG_ARGV[0]: 'project_id' or 'page_id'. */
create function private.refuse_archived() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r jsonb := to_jsonb(coalesce(new, old));
  pid text := case tg_argv[0] when 'page_id' then private.page_project(r ->> 'page_id') else r ->> 'project_id' end;
begin
  if private.archived(pid) then
    raise exception 'This project is archived. Unarchive it to make changes.' using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['spaces', 'pages', 'memberships', 'invitations', 'review_items', 'comments', 'releases',
                           'activity', 'time_entries', 'brand_elements'] loop
    execute format('create trigger refuse_archived before insert or update or delete on public.%I
                    for each row execute function private.refuse_archived(''project_id'')', t);
  end loop;
  foreach t in array array['page_drafts', 'page_versions'] loop
    execute format('create trigger refuse_archived before insert or update or delete on public.%I
                    for each row execute function private.refuse_archived(''page_id'')', t);
  end loop;
end $$;

/** The project row itself: while archived only set_project_archived may touch it (to unarchive). */
create function private.refuse_archived_project() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.archived_at is not null and new.archived_at is not null then
    raise exception 'This project is archived. Unarchive it to make changes.' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger refuse_archived before update on public.projects
  for each row execute function private.refuse_archived_project();

/** Archive or unarchive (Owners). Recorded in the audit log. */
create function public.set_project_archived(p_project text, p_archived boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can(p_project, 'project.manage') then
    raise exception 'Only owners can archive projects';
  end if;
  update public.projects set archived_at = case when p_archived then coalesce(archived_at, now()) end where id = p_project;
  insert into public.audit_log (actor_id, project_id, action, target)
    values (auth.uid(), p_project, case when p_archived then 'project.archive' else 'project.unarchive' end, p_project);
end $$;
revoke all on function public.set_project_archived(text, boolean) from public, anon;
grant execute on function public.set_project_archived(text, boolean) to authenticated;

-- Delete: Owners, and only once the project is archived.
drop policy "owners delete projects" on public.projects;
create policy "owners delete archived projects" on public.projects for delete to authenticated
  using (private.can(id, 'project.manage') and archived_at is not null);

create function private.audit_project_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (actor_id, project_id, action, target, detail)
    values (auth.uid(), old.id, 'project.delete', old.id, jsonb_build_object('name', old.name));
  return old;
end $$;
create trigger audit_project_delete after delete on public.projects
  for each row execute function private.audit_project_delete();

-- No uploads into an archived project (removing files stays allowed, so a delete can clear them).
drop policy "page files: the team uploads" on storage.objects;
create policy "page files: the team uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'page-files' and private.file_editable(name) and not private.archived(split_part(name, '/', 1)));

revoke all on function private.archived(text), private.refuse_archived(), private.refuse_archived_project(),
  private.audit_project_delete() from public, anon;
grant execute on function private.archived(text) to authenticated;
