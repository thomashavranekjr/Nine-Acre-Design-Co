-- Page files: PDFs and self-contained web pages (an interactive deck) shown inline by the File
-- viewer block, with a download. Decided 2026-12-05: files sit in a private bucket; the team
-- uploads them in Studio, and a client can open one only once it is in the published version of a
-- page they can read. A draft file, an internal page's file, or a file swapped out of the live
-- version stays team-only.
--
-- Object names are `<project id>/<page id>/<file id>/<file name>`. The File viewer block stores the
-- name as props.file.path, so a published version that shows a file names it exactly.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('page-files', 'page-files', false, 52428800, array['application/pdf', 'text/html'])
on conflict (id) do nothing;

-- The page an object belongs to, if its name is well formed and the page is in that project.
create function private.file_page(object_name text) returns text
language sql stable security definer set search_path = '' as $$
  select p.id from public.pages p
  where p.id = split_part(object_name, '/', 2)
    and p.project_id = split_part(object_name, '/', 1)
    and array_length(string_to_array(object_name, '/'), 1) = 4
$$;

-- Is the object shown by the latest published version of a page this person can read?
create function private.file_readable(object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select private.can_read_page(pg)
       and (select v.blocks from public.page_versions v where v.page_id = pg order by v.n desc limit 1)
           @> jsonb_build_array(jsonb_build_object('props', jsonb_build_object('file', jsonb_build_object('path', object_name))))
    from private.file_page(object_name) pg
  ), false)
$$;

create function private.file_editable(object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select private.can(private.page_project(pg), 'page.edit') from private.file_page(object_name) pg where pg is not null), false)
$$;

revoke all on function private.file_page(text), private.file_readable(text), private.file_editable(text) from public;
grant execute on function private.file_page(text), private.file_readable(text), private.file_editable(text) to authenticated;

create policy "page files: the team, or readers of the published page" on storage.objects for select to authenticated
  using (bucket_id = 'page-files' and (private.file_editable(name) or private.file_readable(name)));
create policy "page files: the team uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'page-files' and private.file_editable(name));
create policy "page files: the team removes" on storage.objects for delete to authenticated
  using (bucket_id = 'page-files' and private.file_editable(name));
