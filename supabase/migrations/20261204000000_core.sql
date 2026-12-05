-- Nine Acre portal: core schema, row-level security and write functions.
-- Implements design/Portal Handoff Spec.md §2–5 and Addendum A1–A2, A3 (spaces), A7 (audit).
--
-- Security model in one paragraph: every read and write is decided by private.can(project, capability),
-- which maps a person's role on a project to capabilities (Addendum A2 table). Studio Owners/Editors
-- hold an org-wide role in studio_members; everyone else (Collaborators and client roles) holds a
-- per-project row in memberships. Clients can read only published Version snapshots of client-visible
-- pages: drafts live in their own table with no client policy at all, and versions, reviews, releases
-- and activity are written only by the security-definer functions at the bottom, never directly.

create schema if not exists private;

-- ---------------------------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------------------------
create type public.studio_role as enum ('owner', 'editor');
create type public.project_role as enum ('collaborator', 'client_admin', 'approver', 'viewer');

-- ---------------------------------------------------------------------------------------------
-- People and organizations (Addendum A1–A2)
-- ---------------------------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  name text not null,
  init text not null default '',
  bg text not null default '#EEF1F3',
  fg text not null default '#22313D',
  -- Unused by security and by the app (loadDB derives studio vs client from roles). Kept for the seed.
  kind text not null default 'client' check (kind in ('studio', 'client')),
  title text,
  created_at timestamptz not null default now()
);

create table public.studio_members (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  role public.studio_role not null,
  created_at timestamptz not null default now()
);

create table public.client_orgs (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  -- Client admins may only invite these domains; also seeds the export access rule (A6).
  email_domains text[] not null default '{}',
  identity_provider text check (identity_provider in ('google', 'azure', 'email')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- Projects, access, spaces
-- ---------------------------------------------------------------------------------------------
create table public.projects (
  id text primary key default gen_random_uuid()::text,
  client_org_id text references public.client_orgs (id) on delete set null,
  name text not null,
  short text not null,
  mono text not null,
  accent text not null,
  engagement text not null,
  kind text not null check (kind in ('Client', 'Nine Acre product')),
  domain text not null default '',
  phase int not null default 0,
  phases text[] not null default '{}',
  phase_state text not null default '',
  -- Portal "Your team" list: [{ userId, role }] in display order.
  team jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create table public.memberships (
  project_id text not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.project_role not null,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create table public.invitations (
  id text primary key default gen_random_uuid()::text,
  project_id text not null references public.projects (id) on delete cascade,
  email text not null check (email = lower(email) and email like '%_@_%._%'),
  role public.project_role not null,
  invited_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
create unique index invitations_open_once on public.invitations (project_id, email) where accepted_at is null;

create table public.spaces (
  id text primary key default gen_random_uuid()::text,
  project_id text not null references public.projects (id) on delete cascade,
  kind text not null default 'working' check (kind in ('working', 'brand_portal', 'launch_kit', 'custom')),
  name text not null,
  ord int not null default 0,
  export_target jsonb,
  unique (id, project_id)
);

-- ---------------------------------------------------------------------------------------------
-- Pages: metadata, working draft, immutable versions (spec §3–5)
-- ---------------------------------------------------------------------------------------------
create table public.pages (
  id text primary key default gen_random_uuid()::text,
  project_id text not null references public.projects (id) on delete cascade,
  space_id text not null,
  slug text not null,
  label text not null,
  group_label text not null default '',
  icon text not null default '·',
  ord int not null default 0,
  visibility text not null default 'client' check (visibility in ('client', 'internal')),
  request_approval boolean not null default false,
  intro text,
  meta jsonb,
  unique (project_id, slug),
  unique (id, project_id),
  -- A page can't claim a space from another project.
  foreign key (space_id, project_id) references public.spaces (id, project_id) on delete cascade
);

-- Separate table so no client policy can ever reach a draft.
create table public.page_drafts (
  page_id text primary key references public.pages (id) on delete cascade,
  blocks jsonb not null default '[]',
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id)
);

create table public.page_versions (
  page_id text not null references public.pages (id) on delete cascade,
  n int not null check (n > 0),
  blocks jsonb not null,
  published_at timestamptz not null default now(),
  published_by uuid references public.profiles (id),
  note text,
  primary key (page_id, n)
);

create function private.versions_are_immutable() returns trigger language plpgsql as $$
begin
  raise exception 'Published versions are immutable; republish instead (spec §5)';
end $$;
create trigger page_versions_immutable before update on public.page_versions
  for each row execute function private.versions_are_immutable();

-- ---------------------------------------------------------------------------------------------
-- Reviews, comments, releases, activity, time, audit
-- ---------------------------------------------------------------------------------------------
create table public.review_items (
  id text primary key default gen_random_uuid()::text,
  project_id text not null,
  page_id text not null,
  version int not null,
  title text not null,
  meta text not null default '',
  round text not null default '',
  preview jsonb not null default '{}',
  status text not null default 'open' check (status in ('open', 'approved', 'changes')),
  created_at timestamptz not null default now(),
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  foreign key (page_id, project_id) references public.pages (id, project_id) on delete cascade
);

create table public.comments (
  id text primary key default gen_random_uuid()::text,
  project_id text not null,
  page_id text not null,
  author_id uuid not null references public.profiles (id),
  body text not null check (length(trim(body)) > 0),
  -- team = Studio notes, never sent to clients; client = the portal thread.
  visibility text not null check (visibility in ('team', 'client')),
  created_at timestamptz not null default now(),
  foreign key (page_id, project_id) references public.pages (id, project_id) on delete cascade
);

create table public.releases (
  id text primary key default gen_random_uuid()::text,
  project_id text not null references public.projects (id) on delete cascade,
  pages jsonb not null, -- [{ pageId, version }]
  note text not null default '',
  notified_users uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id)
);

create table public.activity (
  id text primary key default gen_random_uuid()::text,
  project_id text not null references public.projects (id) on delete cascade,
  actor_id uuid references public.profiles (id),
  text text not null,
  audience text not null check (audience in ('client', 'team')),
  created_at timestamptz not null default now()
);

create table public.time_entries (
  id text primary key default gen_random_uuid()::text,
  project_id text not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id),
  date date not null,
  hours numeric(5, 2) not null check (hours > 0 and hours <= 24),
  category text not null check (category in ('Discovery', 'Strategy', 'Design', 'Revisions', 'Meetings', 'Admin')),
  page_id text,
  description text not null default '',
  foreign key (page_id, project_id) references public.pages (id, project_id) on delete set null (page_id)
);

-- Append-only record of publishes, approvals, invites and role changes (Addendum A7).
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  project_id text,
  action text not null,
  target text,
  detail jsonb not null default '{}'
);

create index on public.pages (project_id);
create index on public.memberships (user_id);
create index on public.review_items (project_id);
create index on public.comments (project_id, page_id);
create index on public.activity (project_id, created_at desc);
create index on public.time_entries (project_id, date desc);

-- ---------------------------------------------------------------------------------------------
-- Access helpers. Security definer so policies can call them without recursing through RLS.
-- ---------------------------------------------------------------------------------------------
create function private.studio_role() returns public.studio_role
language sql stable security definer set search_path = '' as $$
  select role from public.studio_members where user_id = auth.uid()
$$;

/** owner | editor (org-wide) or the person's role on this project, else null. */
create function private.role_on(pid text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select role::text from public.studio_members where user_id = auth.uid()),
    (select role::text from public.memberships where project_id = pid and user_id = auth.uid())
  )
  where exists (select 1 from public.projects where id = pid)
$$;

/** The capability table from Addendum A2. */
create function private.role_can(role text, cap text) returns boolean
language sql immutable set search_path = '' as $$
  select case cap
    when 'project.manage' then role = 'owner'
    when 'page.edit'      then role in ('owner', 'editor', 'collaborator')
    when 'publish'        then role in ('owner', 'editor')
    when 'member.invite'  then role in ('owner', 'editor', 'client_admin')
    when 'page.read'      then role is not null
    -- Open decision (Addendum A9): the current build lets Viewers comment.
    when 'comment.create' then role is not null
    when 'note.create'    then role in ('owner', 'editor', 'collaborator')
    when 'review.decide'  then role in ('client_admin', 'approver')
    when 'time.log'       then role in ('owner', 'editor', 'collaborator')
    when 'time.read_all'  then role = 'owner'
    else false
  end
$$;

create function private.can(pid text, cap text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.role_can(private.role_on(pid), cap), false)
$$;

/** A page a client may see: client visibility and at least one published version. */
create function private.page_published(pid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.pages p
    where p.id = pid and p.visibility = 'client'
      and exists (select 1 from public.page_versions v where v.page_id = p.id)
  )
$$;

create function private.page_project(pid text) returns text
language sql stable security definer set search_path = '' as $$
  select project_id from public.pages where id = pid
$$;

/** Can read this page: the team sees everything, clients only published client pages. */
create function private.can_read_page(pid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can(private.page_project(pid), 'page.edit')
      or (private.can(private.page_project(pid), 'page.read') and private.page_published(pid))
$$;

/** Two people share a project (so they may see each other's names). */
create function private.shares_project(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.studio_members where user_id = other)
      or exists (select 1 from public.studio_members where user_id = auth.uid())
      or exists (
        select 1 from public.memberships a join public.memberships b using (project_id)
        where a.user_id = auth.uid() and b.user_id = other
      )
$$;

/** "Dr. McDonald", "Anna": how activity lines name people (matches shortName in mutations.ts). */
create function private.short_name(uid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when name like 'Dr.%' then 'Dr. ' || (regexp_split_to_array(name, '\s+'))[array_length(regexp_split_to_array(name, '\s+'), 1)]
              else split_part(name, ' ', 1) end
  from public.profiles where id = uid
$$;

create function private.audit(pid text, action text, target text, detail jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor_id, project_id, action, target, detail) values (auth.uid(), pid, action, target, detail)
$$;

-- ---------------------------------------------------------------------------------------------
-- Grants. Supabase grants everything on public to anon/authenticated by default; take it back
-- and give only what the policies below are written for. Anonymous visitors get nothing.
-- ---------------------------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon;
revoke all on schema private from public;
revoke all on all functions in schema private from public;
grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

grant select on public.profiles, public.studio_members, public.client_orgs, public.projects, public.memberships,
  public.invitations, public.spaces, public.pages, public.page_drafts, public.page_versions, public.review_items,
  public.comments, public.releases, public.activity, public.time_entries, public.audit_log to authenticated;
grant update (name, init, title) on public.profiles to authenticated;
grant insert, update, delete on public.client_orgs, public.projects, public.memberships, public.spaces,
  public.pages, public.page_drafts to authenticated;
grant insert, delete on public.invitations, public.time_entries to authenticated;
grant insert (project_id, page_id, author_id, body, visibility), delete on public.comments to authenticated;
grant insert on public.activity to authenticated;
-- page_versions, review_items, releases and audit_log: no direct writes; see functions below.

alter table public.profiles enable row level security;
alter table public.studio_members enable row level security;
alter table public.client_orgs enable row level security;
alter table public.projects enable row level security;
alter table public.memberships enable row level security;
alter table public.invitations enable row level security;
alter table public.spaces enable row level security;
alter table public.pages enable row level security;
alter table public.page_drafts enable row level security;
alter table public.page_versions enable row level security;
alter table public.review_items enable row level security;
alter table public.comments enable row level security;
alter table public.releases enable row level security;
alter table public.activity enable row level security;
alter table public.time_entries enable row level security;
alter table public.audit_log enable row level security;

-- ---------------------------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------------------------
create policy "see yourself and people you work with" on public.profiles for select to authenticated
  using (id = auth.uid() or private.shares_project(id));
create policy "edit your own name" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "everyone signed in can see who the studio is" on public.studio_members for select to authenticated
  using (true);

create policy "studio and the org's own people" on public.client_orgs for select to authenticated
  using (private.studio_role() is not null
         or exists (select 1 from public.projects p where p.client_org_id = client_orgs.id and private.can(p.id, 'page.read')));
create policy "owners manage orgs" on public.client_orgs for all to authenticated
  using (private.studio_role() = 'owner') with check (private.studio_role() = 'owner');

create policy "members read their projects" on public.projects for select to authenticated
  using (private.can(id, 'page.read'));
create policy "owners create projects" on public.projects for insert to authenticated
  with check (private.studio_role() = 'owner');
create policy "owners and editors update projects" on public.projects for update to authenticated
  using (private.can(id, 'publish')) with check (private.can(id, 'publish'));
create policy "owners delete projects" on public.projects for delete to authenticated
  using (private.can(id, 'project.manage'));

create policy "members see each other" on public.memberships for select to authenticated
  using (private.can(project_id, 'page.read'));
create policy "owners and editors manage access" on public.memberships for all to authenticated
  using (private.can(project_id, 'publish')) with check (private.can(project_id, 'publish'));

create policy "inviters see invitations" on public.invitations for select to authenticated
  using (private.can(project_id, 'member.invite'));
create policy "invite: studio anyone, client admins their own domain" on public.invitations for insert to authenticated
  with check (
    invited_by = auth.uid() and accepted_at is null and private.can(project_id, 'member.invite')
    and (
      private.can(project_id, 'publish')
      or (role <> 'collaborator' and exists (
            select 1 from public.projects p join public.client_orgs o on o.id = p.client_org_id
            where p.id = project_id and split_part(email, '@', 2) = any (o.email_domains)))
    ));
create policy "inviters withdraw open invitations" on public.invitations for delete to authenticated
  using (accepted_at is null and private.can(project_id, 'member.invite'));

create policy "members read spaces" on public.spaces for select to authenticated
  using (private.can(project_id, 'page.read'));
create policy "owners and editors shape spaces" on public.spaces for all to authenticated
  using (private.can(project_id, 'publish')) with check (private.can(project_id, 'publish'));

create policy "team sees all pages, clients published client pages" on public.pages for select to authenticated
  using (private.can(project_id, 'page.edit') or (private.can(project_id, 'page.read') and private.page_published(id)));
create policy "team edits pages" on public.pages for all to authenticated
  using (private.can(project_id, 'page.edit')) with check (private.can(project_id, 'page.edit'));

create policy "drafts are team-only" on public.page_drafts for all to authenticated
  using (private.can(private.page_project(page_id), 'page.edit'))
  with check (private.can(private.page_project(page_id), 'page.edit'));

create policy "versions of readable pages" on public.page_versions for select to authenticated
  using (private.can_read_page(page_id));

create policy "reviews on readable pages" on public.review_items for select to authenticated
  using (private.can_read_page(page_id));

create policy "team notes to the team, client thread to readers" on public.comments for select to authenticated
  using (case visibility
           when 'team' then private.can(project_id, 'note.create')
           else private.can_read_page(page_id) end);
create policy "write as yourself, in a thread you may use" on public.comments for insert to authenticated
  with check (author_id = auth.uid() and case visibility
           when 'team' then private.can(project_id, 'note.create')
           else private.can(project_id, 'comment.create') and private.can_read_page(page_id) end);
create policy "delete your own comment" on public.comments for delete to authenticated
  using (author_id = auth.uid());

create policy "releases are team-only" on public.releases for select to authenticated
  using (private.can(project_id, 'page.edit'));

create policy "client activity to members, team activity to the team" on public.activity for select to authenticated
  using (case audience when 'team' then private.can(project_id, 'page.edit') else private.can(project_id, 'page.read') end);
create policy "the team can post activity" on public.activity for insert to authenticated
  with check (actor_id = auth.uid() and private.can(project_id, 'page.edit'));

create policy "your own time, or all of it for owners" on public.time_entries for select to authenticated
  using ((user_id = auth.uid() and private.can(project_id, 'time.log')) or private.can(project_id, 'time.read_all'));
create policy "log your own time" on public.time_entries for insert to authenticated
  with check (user_id = auth.uid() and private.can(project_id, 'time.log'));
create policy "delete your own time, owners any" on public.time_entries for delete to authenticated
  using ((user_id = auth.uid() and private.can(project_id, 'time.log')) or private.can(project_id, 'time.read_all'));

create policy "owners read the audit log" on public.audit_log for select to authenticated
  using (private.studio_role() = 'owner');

-- ---------------------------------------------------------------------------------------------
-- Write functions: the only way to create versions, reviews, releases and decisions.
-- Each runs in one transaction and checks capabilities itself (security definer bypasses RLS).
-- ---------------------------------------------------------------------------------------------

/**
 * Publish (spec §5): snapshot each changed client-visible Draft into Version n+1, open a
 * ReviewItem where "Request client approval" is on, write one Release and one activity line.
 * p_previews: optional { pageId: preview } for review cards (e.g. palette swatches computed in
 * the app with packages/color). Returns the release id, or null when nothing needed publishing.
 */
create function public.publish_pages(p_project text, p_page_ids text[], p_note text default '', p_notify boolean default false, p_previews jsonb default '{}')
returns text language plpgsql security definer set search_path = '' as $$
declare
  pg record;
  n int;
  published jsonb := '[]';
  labels text[] := '{}';
  rel text;
  proj public.projects;
  notified uuid[] := '{}';
begin
  if not private.can(p_project, 'publish') then
    raise exception 'Only owners and editors can publish' using errcode = '42501';
  end if;
  select * into proj from public.projects where id = p_project;

  for pg in
    select p.*, d.blocks as draft_blocks,
           (select v.blocks from public.page_versions v where v.page_id = p.id order by v.n desc limit 1) as last_blocks,
           (select max(v.n) from public.page_versions v where v.page_id = p.id) as last_n
    from public.pages p join public.page_drafts d on d.page_id = p.id
    where p.project_id = p_project and p.id = any (p_page_ids) and p.visibility = 'client'
    order by p.ord
    for update of p
  loop
    continue when pg.last_blocks is not null and pg.last_blocks = pg.draft_blocks;
    n := coalesce(pg.last_n, 0) + 1;
    insert into public.page_versions (page_id, n, blocks, published_by, note)
      values (pg.id, n, pg.draft_blocks, auth.uid(), nullif(p_note, ''));
    published := published || jsonb_build_object('pageId', pg.id, 'version', n);
    labels := labels || pg.label;
    if pg.request_approval then
      insert into public.review_items (project_id, page_id, version, title, meta, round, preview)
        values (p_project, pg.id, n, pg.label, pg.group_label || ' · v' || n, proj.phase_state,
                coalesce(p_previews -> pg.id, '{"bg":"#F2F4F6"}'));
    end if;
  end loop;

  if jsonb_array_length(published) = 0 then return null; end if;

  if p_notify then
    select coalesce(array_agg(user_id), '{}') into notified from public.memberships
      where project_id = p_project and role <> 'collaborator';
  end if;
  insert into public.releases (project_id, pages, note, notified_users, created_by)
    values (p_project, published, coalesce(p_note, ''), notified, auth.uid()) returning id into rel;
  insert into public.activity (project_id, actor_id, audience, text)
    values (p_project, auth.uid(), 'client', private.short_name(auth.uid()) || ' published ' ||
            case when array_length(labels, 1) = 1 then labels[1] else array_length(labels, 1) || ' pages' end);
  perform private.audit(p_project, 'publish', rel, jsonb_build_object('pages', published, 'notify', p_notify));
  return rel;
end $$;

/** Rollback = republish an old snapshot as Version n+1 (spec §5). Old versions are never touched. */
create function public.republish_page(p_page text, p_n int) returns int
language plpgsql security definer set search_path = '' as $$
declare
  pid text := private.page_project(p_page);
  old jsonb;
  n int;
begin
  if not private.can(pid, 'publish') then
    raise exception 'Only owners and editors can publish' using errcode = '42501';
  end if;
  select blocks into old from public.page_versions where page_id = p_page and page_versions.n = p_n;
  if old is null then raise exception 'No version %', p_n; end if;
  select max(v.n) + 1 into n from public.page_versions v where v.page_id = p_page;
  insert into public.page_versions (page_id, n, blocks, published_by, note) values (p_page, n, old, auth.uid(), 'Restored v' || p_n);
  update public.page_drafts set blocks = old, updated_at = now(), updated_by = auth.uid() where page_id = p_page;
  insert into public.releases (project_id, pages, note, created_by)
    values (pid, jsonb_build_array(jsonb_build_object('pageId', p_page, 'version', n)), 'Restored v' || p_n, auth.uid());
  perform private.audit(pid, 'republish', p_page, jsonb_build_object('from', p_n, 'to', n));
  return n;
end $$;

/** Approve or request changes (client admins and approvers). Addendum A5 hooks in here later. */
create function public.decide_review(p_review text, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.review_items;
begin
  select * into r from public.review_items where id = p_review;
  if r.id is null or not private.can(r.project_id, 'review.decide') or not private.page_published(r.page_id) then
    raise exception 'Only approvers can decide' using errcode = '42501';
  end if;
  if p_status not in ('open', 'approved', 'changes') then raise exception 'Bad status %', p_status; end if;
  update public.review_items
    set status = p_status,
        decided_by = case when p_status = 'open' then null else auth.uid() end,
        decided_at = case when p_status = 'open' then null else now() end
    where id = p_review;
  if p_status <> 'open' then
    insert into public.activity (project_id, actor_id, audience, text)
      values (r.project_id, auth.uid(), 'client', private.short_name(auth.uid()) || ' ' ||
              case p_status when 'approved' then 'approved ' else 'requested changes on ' end || r.title);
  end if;
  perform private.audit(r.project_id, 'review.' || p_status, p_review);
end $$;

/** Turn open invitations for the signed-in person's verified email into memberships. */
create function public.claim_invitations() returns int
language plpgsql security definer set search_path = '' as $$
declare
  mail text;
  claimed int;
begin
  select lower(email) into mail from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if mail is null then return 0; end if;
  with inv as (
    update public.invitations set accepted_at = now()
    where email = mail and accepted_at is null
    returning project_id, role
  ), ins as (
    insert into public.memberships (project_id, user_id, role)
    select project_id, auth.uid(), role from inv
    on conflict (project_id, user_id) do nothing
    returning project_id
  )
  select count(*) into claimed from ins;
  return claimed;
end $$;

grant execute on function public.publish_pages(text, text[], text, boolean, jsonb), public.republish_page(text, int),
  public.decide_review(text, text), public.claim_invitations() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------------------------

/** Every new sign-in gets a profile (name from the identity provider, else the email). */
create function private.on_auth_user_created() returns trigger
language plpgsql security definer set search_path = '' as $$
declare nm text := coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name',
                            initcap(regexp_replace(split_part(new.email, '@', 1), '[._-]+', ' ', 'g')));
begin
  insert into public.profiles (id, email, name, init)
    values (new.id, lower(new.email), nm,
            upper(left(split_part(nm, ' ', 1), 1) || left(split_part(nm, ' ', 2), 1)))
    on conflict (id) do nothing;
  if new.email_confirmed_at is not null then
    -- Invitations already waiting for this address become memberships right away.
    insert into public.memberships (project_id, user_id, role)
      select project_id, new.id, role from public.invitations where email = lower(new.email) and accepted_at is null
      on conflict do nothing;
    update public.invitations set accepted_at = now() where email = lower(new.email) and accepted_at is null;
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.on_auth_user_created();

/** A client comment shows in the portal's Recent activity (matches addComment in mutations.ts). */
create function private.on_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.visibility = 'client' and not private.can(new.project_id, 'page.edit') then
    insert into public.activity (project_id, actor_id, audience, text, created_at)
      values (new.project_id, new.author_id, 'client',
              private.short_name(new.author_id) || ' commented on ' || coalesce((select label from public.pages where id = new.page_id), 'a page'),
              new.created_at);
  end if;
  return new;
end $$;
create trigger on_comment after insert on public.comments for each row execute function private.on_comment();

/** Access changes go to the audit log. */
create function private.audit_access() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  insert into public.audit_log (actor_id, project_id, action, target, detail)
    values (auth.uid(), r ->> 'project_id', tg_table_name || '.' || lower(tg_op),
            coalesce(r ->> 'email', r ->> 'user_id'), jsonb_build_object('role', r ->> 'role'));
  return coalesce(new, old);
end $$;
create trigger audit_memberships after insert or update or delete on public.memberships
  for each row execute function private.audit_access();
create trigger audit_invitations after insert or delete on public.invitations
  for each row execute function private.audit_access();
create trigger audit_studio_members after insert or update or delete on public.studio_members
  for each row execute function private.audit_access();

-- Functions created above default to EXECUTE for everyone (and Supabase adds anon): narrow again.
revoke all on all functions in schema public from public, anon;
grant execute on function public.publish_pages(text, text[], text, boolean, jsonb), public.republish_page(text, int),
  public.decide_review(text, text), public.claim_invitations() to authenticated;
revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
