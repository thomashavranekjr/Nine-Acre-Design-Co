-- Studio team admin (Addendum A2): Owners invite Owners and Editors by email, change their roles and
-- remove them. Until now studio_members could only be written by hand in the SQL editor.
--
-- A studio invitation becomes a studio_members row when the invited address first signs in (or on
-- the next sign-in through claim_invitations), exactly like project invitations. The app emails it
-- through app/api/studio/invitations/[id]/email. Everyone in the studio can see the team and the
-- open invitations; only Owners change anything, and the studio can never be left without an Owner.

create table public.studio_invitations (
  id text primary key default gen_random_uuid()::text,
  email text not null check (email = lower(email) and email like '%_@_%._%'),
  role public.studio_role not null,
  invited_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
create unique index studio_invitations_open_once on public.studio_invitations (email) where accepted_at is null;

-- Supabase's defaults grant everything on new tables: start from nothing.
revoke all on public.studio_invitations from anon, authenticated;
grant select, insert, delete on public.studio_invitations to authenticated;
grant update (role), delete on public.studio_members to authenticated;

alter table public.studio_invitations enable row level security;

create policy "the studio sees its invitations" on public.studio_invitations for select to authenticated
  using (private.studio_role() is not null);
create policy "owners invite to the studio" on public.studio_invitations for insert to authenticated
  with check (private.studio_role() = 'owner' and invited_by = auth.uid() and accepted_at is null);
create policy "owners withdraw open studio invitations" on public.studio_invitations for delete to authenticated
  using (private.studio_role() = 'owner' and accepted_at is null);

create policy "owners change studio roles" on public.studio_members for update to authenticated
  using (private.studio_role() = 'owner') with check (private.studio_role() = 'owner');
create policy "owners remove people from the studio" on public.studio_members for delete to authenticated
  using (private.studio_role() = 'owner');

/** The studio always keeps at least one Owner (they alone can manage the team and create projects). */
create function private.keep_an_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner')
     and not exists (select 1 from public.studio_members where role = 'owner' and user_id <> old.user_id) then
    raise exception 'The studio needs at least one owner';
  end if;
  return coalesce(new, old);
end $$;
create trigger keep_an_owner before update or delete on public.studio_members
  for each row execute function private.keep_an_owner();

create trigger audit_studio_invitations after insert or delete on public.studio_invitations
  for each row execute function private.audit_access();

/** Open studio invitations for an address become studio membership (Owner if any invite says so). */
create function private.claim_studio_invitations(uid uuid, mail text) returns int
language plpgsql security definer set search_path = '' as $$
declare r public.studio_role;
begin
  with inv as (
    update public.studio_invitations set accepted_at = now()
    where email = mail and accepted_at is null
    returning role
  )
  select case when count(*) = 0 then null
              when bool_or(role = 'owner') then 'owner'::public.studio_role
              else 'editor'::public.studio_role end
    into r from inv;
  if r is null then return 0; end if;
  insert into public.studio_members (user_id, role) values (uid, r) on conflict (user_id) do nothing;
  return 1;
end $$;
revoke all on function private.claim_studio_invitations(uuid, text) from public, anon, authenticated;

-- The two places invitations are claimed (core migration) now claim studio invitations too.

create or replace function public.claim_invitations() returns int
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
  return claimed + private.claim_studio_invitations(auth.uid(), mail);
end $$;

create or replace function private.on_auth_user_created() returns trigger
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
    perform private.claim_studio_invitations(new.id, lower(new.email));
  end if;
  return new;
end $$;
