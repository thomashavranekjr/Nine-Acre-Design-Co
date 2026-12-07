-- Client portal first-time experience (decided 2026-12-07).
--
-- The first time a client opens a project's portal they get a welcome from the Nine Acre team
-- (with an optional personal note, set in Studio's Access panel) and a short tour. Finishing or
-- skipping it is remembered per person and project, so it follows them across devices.

-- The note and who signs it. Owners and Editors set them like other project settings
-- ("owners and editors update projects"); clients read them with the project.
alter table public.projects
  add column welcome_note text not null default '' check (char_length(welcome_note) <= 1200),
  add column welcome_by uuid references public.profiles (id) on delete set null;

-- When this member finished (or skipped) the welcome tour. Null: not yet.
alter table public.memberships add column onboarded_at timestamptz;

/** The signed-in member is done with the welcome tour on this project. Clients can't update
 *  memberships directly (that's access management), so this does the one write they need. */
create function public.finish_onboarding(p_project text) returns void
language sql security definer set search_path = '' as $$
  -- An archived project is read-only (migration 20261211…): nothing to record there.
  update public.memberships set onboarded_at = now()
  where project_id = p_project and user_id = auth.uid() and onboarded_at is null
    and not private.archived(p_project)
$$;
revoke all on function public.finish_onboarding(text) from public, anon;
grant execute on function public.finish_onboarding(text) to authenticated;

/** Access changes go to the audit log; finishing the tour isn't one. */
create or replace function private.audit_access() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'onboarded_at') = (to_jsonb(old) - 'onboarded_at') then
    return new;
  end if;
  insert into public.audit_log (actor_id, project_id, action, target, detail)
    values (auth.uid(), r ->> 'project_id', tg_table_name || '.' || lower(tg_op),
            coalesce(r ->> 'email', r ->> 'user_id'), jsonb_build_object('role', r ->> 'role'));
  return coalesce(new, old);
end $$;
