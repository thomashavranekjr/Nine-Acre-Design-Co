-- Marketing site content (the site editor at edit.nineacredesign.com, decided 2026-12-18).
--
-- Code owns section types and layout (packages/site, apps/web/components/site); this database owns
-- the content: which pages exist, their slugs and titles, their sections in order with props, and
-- site-wide settings (contact band, footer columns, login link).
--
-- Drafts are edited in place by the studio (owners and editors) through RLS. Publishing snapshots
-- the whole site, every page plus settings, into one numbered release, so the public site never
-- mixes a new page with an old nav. Releases are never changed: restoring an old one republishes
-- its snapshot as the next number. Anyone, signed in or not, reads only the latest release, and
-- only through public.site_live(); the tables themselves are studio-only.
--
-- Section props are JSON validated by the app (zod schemas in packages/site, which also migrate old
-- versions on read). The checks here keep the shape sane: an array of {id, type, props} objects.

create table public.site_pages (
  id text primary key default gen_random_uuid()::text,
  -- '' is the home page; others are lowercase words joined by - and / (packages/site SLUG).
  slug text not null unique
    check (slug = '' or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*)*$'),
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 1000),
  sections jsonb not null default '[]',
  ord int not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

/** One row: the site-wide settings draft. */
create table public.site_settings (
  id boolean primary key default true check (id),
  settings jsonb not null default '{}' check (jsonb_typeof(settings) = 'object'),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);
insert into public.site_settings default values;

/** Published snapshots: { settings, pages: [{ id, slug, title, description, sections }] }. */
create table public.site_releases (
  n int primary key check (n > 0),
  content jsonb not null,
  note text not null default '',
  published_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz not null default now()
);

/** An array of { id: string, type: string, v?: number, props?: object }, under 512 KB. */
create function private.site_sections_ok(x jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(x) = 'array' and octet_length(x::text) < 524288 and coalesce((
    select bool_and(coalesce(jsonb_typeof(s) = 'object'
                    and jsonb_typeof(s -> 'id') = 'string' and jsonb_typeof(s -> 'type') = 'string'
                    and coalesce(jsonb_typeof(s -> 'v'), 'number') = 'number'
                    and coalesce(jsonb_typeof(s -> 'props'), 'object') = 'object', false))
    from jsonb_array_elements(x) s), true)
$$;
alter table public.site_pages add constraint site_pages_sections_ok check (private.site_sections_ok(sections));

create function private.site_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
create trigger site_pages_touch before insert or update on public.site_pages
  for each row execute function private.site_touch();
create trigger site_settings_touch before update on public.site_settings
  for each row execute function private.site_touch();

/** Studio owners and editors run the site. */
create function private.site_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.studio_role() is not null
$$;

/** What publishing now would release: the drafts, pages in nav order. */
create function private.site_draft_content() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'settings', (select settings from public.site_settings),
    'pages', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'slug', slug, 'title', title, 'description', description, 'sections', sections)
                       order by ord, slug)
      from public.site_pages), '[]'))
$$;

/** Replace the drafts with a snapshot (restore, discard changes). */
create function private.site_load_drafts(c jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.site_pages where true;
  insert into public.site_pages (id, slug, title, description, sections, ord)
    select p ->> 'id', p ->> 'slug', p ->> 'title', coalesce(p ->> 'description', ''), coalesce(p -> 'sections', '[]'), i::int
    from jsonb_array_elements(c -> 'pages') with ordinality as t (p, i);
  update public.site_settings set settings = c -> 'settings' where id;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Grants and policies. Supabase grants everything to the API roles by default; take it back.
-- ---------------------------------------------------------------------------------------------
revoke all on public.site_pages, public.site_settings, public.site_releases from anon, authenticated;
grant select, delete on public.site_pages to authenticated;
grant insert (id, slug, title, description, sections, ord), update (slug, title, description, sections, ord)
  on public.site_pages to authenticated;
grant select, update (settings) on public.site_settings to authenticated;
grant select on public.site_releases to authenticated;
-- site_releases: no direct writes; see publish_site and restore_site.

alter table public.site_pages enable row level security;
alter table public.site_settings enable row level security;
alter table public.site_releases enable row level security;

create policy "the studio edits site pages" on public.site_pages for all to authenticated
  using (private.site_editor()) with check (private.site_editor());
create policy "the studio reads site settings" on public.site_settings for select to authenticated
  using (private.site_editor());
create policy "the studio edits site settings" on public.site_settings for update to authenticated
  using (private.site_editor()) with check (private.site_editor());
create policy "the studio reads site history" on public.site_releases for select to authenticated
  using (private.site_editor());

-- ---------------------------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------------------------

/** The live site for everyone: the latest release with its number, or null before the first. */
create function public.site_live() returns jsonb
language sql stable security definer set search_path = '' as $$
  select content || jsonb_build_object('n', n, 'publishedAt', published_at)
  from public.site_releases order by n desc limit 1
$$;

/** The unpublished site as publishing would release it (editor preview). Studio only. */
create function public.site_draft() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.site_editor() then
    raise exception 'Only the studio can see the site draft' using errcode = '42501';
  end if;
  return private.site_draft_content();
end $$;

/**
 * Publish the drafts as the next release. Returns its number, or null when nothing changed.
 * The site needs a home page (slug '').
 */
create function public.publish_site(p_note text default '') returns int
language plpgsql security definer set search_path = '' as $$
declare
  c jsonb;
  last public.site_releases;
  n int;
begin
  if not private.site_editor() then
    raise exception 'Only owners and editors can publish the site' using errcode = '42501';
  end if;
  perform 1 from public.site_settings where id for update; -- one publish at a time
  c := private.site_draft_content();
  if not exists (select 1 from public.site_pages where slug = '') then
    raise exception 'The site needs a home page';
  end if;
  select * into last from public.site_releases order by site_releases.n desc limit 1;
  if last.content = c then return null; end if;
  n := coalesce(last.n, 0) + 1;
  insert into public.site_releases (n, content, note, published_by) values (n, c, coalesce(p_note, ''), auth.uid());
  perform private.audit(null, 'site.publish', n::text, jsonb_build_object('pages', jsonb_array_length(c -> 'pages')));
  return n;
end $$;

/** Republish release p_n as the next release and make it the draft again. Returns the new number. */
create function public.restore_site(p_n int) returns int
language plpgsql security definer set search_path = '' as $$
declare
  c jsonb;
  n int;
begin
  if not private.site_editor() then
    raise exception 'Only owners and editors can publish the site' using errcode = '42501';
  end if;
  perform 1 from public.site_settings where id for update;
  select content into c from public.site_releases where site_releases.n = p_n;
  if c is null then raise exception 'No site release %', p_n; end if;
  select max(r.n) + 1 into n from public.site_releases r;
  insert into public.site_releases (n, content, note, published_by) values (n, c, 'Restored release ' || p_n, auth.uid());
  perform private.site_load_drafts(c);
  perform private.audit(null, 'site.restore', n::text, jsonb_build_object('from', p_n));
  return n;
end $$;

/** Throw away unpublished changes: the drafts go back to the live release. */
create function public.discard_site_draft() returns void
language plpgsql security definer set search_path = '' as $$
declare c jsonb;
begin
  if not private.site_editor() then
    raise exception 'Only the studio can edit the site' using errcode = '42501';
  end if;
  perform 1 from public.site_settings where id for update;
  select content into c from public.site_releases order by n desc limit 1;
  if c is null then raise exception 'Nothing has been published yet'; end if;
  perform private.site_load_drafts(c);
end $$;

revoke all on function private.site_sections_ok(jsonb), private.site_touch(), private.site_editor(),
  private.site_draft_content(), private.site_load_drafts(jsonb) from public;
grant execute on function private.site_sections_ok(jsonb), private.site_touch(), private.site_editor() to authenticated;

revoke all on function public.site_live(), public.site_draft(), public.publish_site(text), public.restore_site(int),
  public.discard_site_draft() from public, anon, authenticated;
grant execute on function public.site_live() to anon, authenticated;
grant execute on function public.site_draft(), public.publish_site(text), public.restore_site(int),
  public.discard_site_draft() to authenticated;
