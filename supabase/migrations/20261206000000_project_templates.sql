-- Project templates (Addendum A3): create_project now takes the starter pages and phases the
-- app built from a template, instead of a single Overview page. Templates are presets; the app
-- sends the pages it generated so its optimistic copy matches what's stored.
-- p_pages: [{ slug, label, group, icon, visibility, blocks: [...] }, ...]

drop function public.create_project(text, text, text, text, text, text, text, text, text[], jsonb);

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
  p_phases text[] default array['Discover', 'Define', 'Design', 'Deliver'],
  p_pages jsonb default '[]',
  p_template text default null
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  d text;
  pg jsonb;
  i int := 0;
  slugs text[] := '{}';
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
  if coalesce(cardinality(p_phases), 0) not between 1 and 8
     or exists (select 1 from unnest(p_phases) ph where coalesce(trim(ph), '') = '') then
    raise exception 'A project needs 1 to 8 named phases';
  end if;
  if jsonb_typeof(p_pages) is distinct from 'array' or jsonb_array_length(p_pages) not between 1 and 30 then
    raise exception 'A project starts with 1 to 30 pages';
  end if;
  for pg in select * from jsonb_array_elements(p_pages) loop
    if coalesce(pg->>'slug', '') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'Bad page slug: %', pg->>'slug'; end if;
    if pg->>'slug' = any (slugs) then raise exception 'Two pages called “%”', pg->>'slug'; end if;
    slugs := slugs || (pg->>'slug');
    if coalesce(trim(pg->>'label'), '') = '' then raise exception 'Every page needs a name'; end if;
    if coalesce(pg->>'visibility', 'client') not in ('client', 'internal') then raise exception 'Bad page visibility'; end if;
    if jsonb_typeof(coalesce(pg->'blocks', '[]')) <> 'array' then raise exception 'Page blocks must be a list'; end if;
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
            'nineacredesign.com/portal/' || p_id, 0, p_phases, p_phases[1],
            jsonb_build_array(jsonb_build_object('userId', auth.uid(), 'role', 'Nine Acre')));
  insert into public.spaces (id, project_id, kind, name) values (p_id || '-working', p_id, 'working', 'Working');
  for pg in select * from jsonb_array_elements(p_pages) loop
    insert into public.pages (id, project_id, space_id, slug, label, group_label, icon, ord, visibility)
      values (p_id || '-' || (pg->>'slug'), p_id, p_id || '-working', pg->>'slug', trim(pg->>'label'),
              coalesce(pg->>'group', ''), coalesce(nullif(pg->>'icon', ''), '·'), i, coalesce(pg->>'visibility', 'client'));
    insert into public.page_drafts (page_id, blocks, updated_by)
      values (p_id || '-' || (pg->>'slug'), coalesce(pg->'blocks', '[]'), auth.uid());
    i := i + 1;
  end loop;
  perform private.audit(p_id, 'project.create', p_id,
    jsonb_build_object('org', p_org_id, 'newOrg', p_new_org_name is not null, 'template', p_template));
  return p_id;
end $$;

revoke all on function public.create_project(text, text, text, text, text, text, text, text, text[], text[], jsonb, text) from public, anon;
grant execute on function public.create_project(text, text, text, text, text, text, text, text, text[], text[], jsonb, text) to authenticated;
