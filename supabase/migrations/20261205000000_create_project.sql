-- Studio "New project": a project, its client org (new or existing), a Working space and a
-- starter Overview page, in one transaction. Owners only (Addendum A2: project.manage).
-- The app passes the ids and starter blocks it generated, so its optimistic copy matches.

create function public.create_project(
  p_id text,
  p_name text,
  p_short text,
  p_mono text,
  p_accent text,
  p_engagement text,
  p_org_id text default null,
  p_new_org_name text default null,
  p_new_org_domains text[] default '{}',
  p_overview_blocks jsonb default '[]'
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  d text;
begin
  if private.studio_role() is distinct from 'owner' then
    raise exception 'Only owners can create projects' using errcode = '42501';
  end if;
  if p_id !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_id) not between 2 and 40 then
    raise exception 'Project ids use lowercase letters, numbers and dashes';
  end if;
  if exists (select 1 from public.projects where id = p_id) then
    raise exception 'A project called “%” already exists', p_id;
  end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Give the project a name'; end if;
  if p_accent !~ '^#[0-9A-Fa-f]{6}$' then raise exception 'Accent must be a hex color'; end if;
  foreach d in array coalesce(p_new_org_domains, '{}') loop
    if d !~ '^[a-z0-9.-]+\.[a-z]{2,}$' then raise exception 'Not an email domain: %', d; end if;
  end loop;

  if p_new_org_name is not null then
    if p_org_id is null or trim(p_new_org_name) = '' then raise exception 'Name the client organization'; end if;
    insert into public.client_orgs (id, name, email_domains) values (p_org_id, trim(p_new_org_name), p_new_org_domains);
  elsif p_org_id is not null and not exists (select 1 from public.client_orgs where id = p_org_id) then
    raise exception 'No such client';
  end if;

  insert into public.projects (id, client_org_id, name, short, mono, accent, engagement, kind, domain, phase, phases, phase_state, team)
    values (p_id, p_org_id, trim(p_name), coalesce(nullif(trim(p_short), ''), trim(p_name)), p_mono, p_accent, p_engagement,
            case when p_org_id is null then 'Nine Acre product' else 'Client' end,
            'nineacredesign.com/portal/' || p_id, 0, array['Discover', 'Define', 'Design', 'Deliver'], 'Discover',
            jsonb_build_array(jsonb_build_object('userId', auth.uid(), 'role', 'Nine Acre')));
  insert into public.spaces (id, project_id, kind, name) values (p_id || '-working', p_id, 'working', 'Working');
  insert into public.pages (id, project_id, space_id, slug, label, group_label, icon, ord)
    values (p_id || '-overview', p_id, p_id || '-working', 'overview', 'Overview', 'Project', '◎', 0);
  insert into public.page_drafts (page_id, blocks, updated_by) values (p_id || '-overview', p_overview_blocks, auth.uid());
  perform private.audit(p_id, 'project.create', p_id, jsonb_build_object('org', p_org_id, 'newOrg', p_new_org_name is not null));
  return p_id;
end $$;

revoke all on function public.create_project(text, text, text, text, text, text, text, text, text[], jsonb) from public, anon;
grant execute on function public.create_project(text, text, text, text, text, text, text, text, text[], jsonb) to authenticated;
