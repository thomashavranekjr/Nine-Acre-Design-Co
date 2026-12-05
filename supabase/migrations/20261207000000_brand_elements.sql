-- Brand elements (Addendum A5). A confirmed color, typeface, logo… that the brand portal is
-- built from. Lifecycle: proposed → in_review (attached to a review) → approved (the client
-- approved that review) → confirmed (an Owner or Editor confirms it; A9, decided 2026-12-05).
-- Confirming an element supersedes the confirmed one with the same key; superseded rows are kept
-- as the change log. Values are editable only while proposed.
--
-- Blocks reference elements by id (props.elementIds). Every draft save resolves them into
-- props.elements (a snapshot of each element's current value), so publishing freezes exact values
-- into the Version, and an element change shows as unpublished changes on the pages using it.

create table public.brand_elements (
  id text primary key default gen_random_uuid()::text,
  project_id text not null references public.projects (id) on delete cascade,
  key text not null check (key ~ '^[a-z0-9]+(\.[a-z0-9-]+)*$'),
  kind text not null check (kind in ('color', 'type', 'logo', 'voice', 'asset', 'pattern', 'rule')),
  name text not null check (trim(name) <> ''),
  value jsonb not null default '{}',
  status text not null default 'proposed' check (status in ('proposed', 'in_review', 'approved', 'confirmed', 'superseded')),
  review_id text references public.review_items (id) on delete set null,
  supersedes text references public.brand_elements (id),
  created_by uuid default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now(),
  confirmed_by uuid references public.profiles (id),
  confirmed_at timestamptz,
  check (kind <> 'color' or value ->> 'hex' ~ '^#[0-9A-Fa-f]{6}$')
);
-- One confirmed element per key.
create unique index brand_elements_one_confirmed on public.brand_elements (project_id, key) where status = 'confirmed';

-- New tables get Supabase's default grants (everything, to anon too); take them back first.
revoke all on public.brand_elements from anon, authenticated;
grant select, delete on public.brand_elements to authenticated;
grant insert (id, project_id, key, kind, name, value) on public.brand_elements to authenticated;
grant update (key, kind, name, value) on public.brand_elements to authenticated;
alter table public.brand_elements enable row level security;

-- The team sees everything; clients see what's been confirmed (and what it replaced).
create policy "team reads elements, clients read confirmed" on public.brand_elements for select to authenticated
  using (private.can(project_id, 'page.edit')
         or (private.can(project_id, 'page.read') and status in ('confirmed', 'superseded')));
create policy "team proposes elements" on public.brand_elements for insert to authenticated
  with check (private.can(project_id, 'page.edit') and status = 'proposed');
create policy "team edits proposals" on public.brand_elements for update to authenticated
  using (private.can(project_id, 'page.edit') and status = 'proposed')
  with check (private.can(project_id, 'page.edit') and status = 'proposed');
create policy "team deletes proposals" on public.brand_elements for delete to authenticated
  using (private.can(project_id, 'page.edit') and status = 'proposed');

-- ---- Resolving element references in drafts -------------------------------------------------

create function private.element_snapshot(e public.brand_elements) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', e.id, 'key', e.key, 'kind', e.kind, 'name', e.name, 'value', e.value)
$$;

/** Fills props.elements for every block with props.elementIds. A confirmed (or superseded)
 *  element resolves to whatever is confirmed for its key now; any other resolves to itself. */
create function private.resolve_elements(pid text, blocks jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when jsonb_typeof(blocks) <> 'array' then blocks else coalesce((
    select jsonb_agg(
      case when jsonb_typeof(b -> 'props' -> 'elementIds') = 'array' then
        jsonb_set(b, '{props,elements}', coalesce((
          select jsonb_agg(r.snap order by ids.ord)
          from jsonb_array_elements_text(b -> 'props' -> 'elementIds') with ordinality ids (eid, ord)
          join public.brand_elements e on e.id = ids.eid and e.project_id = pid
          cross join lateral (
            select coalesce(
              (select private.element_snapshot(c) from public.brand_elements c
                where e.status in ('confirmed', 'superseded') and c.project_id = pid and c.key = e.key and c.status = 'confirmed'),
              private.element_snapshot(e)) as snap
          ) r
        ), '[]'))
      else b end
      order by i)
    from jsonb_array_elements(blocks) with ordinality t (b, i)
  ), '[]') end
$$;

create function private.resolve_draft() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.blocks := private.resolve_elements(private.page_project(new.page_id), new.blocks);
  return new;
end $$;
create trigger page_drafts_resolve before insert or update of blocks on public.page_drafts
  for each row execute function private.resolve_draft();

/** When an element changes, re-resolve the drafts that reference elements in its project. */
create function private.elements_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.page_drafts d set blocks = d.blocks
    from public.pages p
    where p.id = d.page_id and p.project_id = coalesce(new.project_id, old.project_id)
      and d.blocks::text like '%"elementIds"%';
  return null;
end $$;
create trigger brand_elements_changed after insert or update or delete on public.brand_elements
  for each row execute function private.elements_changed();

-- ---- Lifecycle ------------------------------------------------------------------------------

/** Puts proposed elements up for the client's approval on an open review. */
create function public.attach_elements(p_review text, p_ids text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.review_items;
begin
  select * into r from public.review_items where id = p_review;
  if r.id is null or not private.can(r.project_id, 'publish') then
    raise exception 'Only owners and editors can attach elements to a review' using errcode = '42501';
  end if;
  if r.status <> 'open' then raise exception 'That review has already been decided'; end if;
  if coalesce(cardinality(p_ids), 0) = 0 or exists (
    select 1 from unnest(p_ids) i left join public.brand_elements e
      on e.id = i and e.project_id = r.project_id and e.status = 'proposed'
    where e.id is null) then
    raise exception 'Only proposed elements from this project can be attached';
  end if;
  update public.brand_elements set status = 'in_review', review_id = p_review where id = any (p_ids);
  perform private.audit(r.project_id, 'element.attach', p_review, jsonb_build_object('elements', to_jsonb(p_ids)));
end $$;

/** Confirms approved elements; each supersedes the confirmed element with the same key. */
create function public.confirm_elements(p_ids text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  e public.brand_elements;
  prev text;
begin
  if coalesce(cardinality(p_ids), 0) = 0
     or (select count(*) from public.brand_elements where id = any (p_ids)) <> cardinality(p_ids) then
    raise exception 'No such element';
  end if;
  for e in select * from public.brand_elements where id = any (p_ids) order by created_at, id loop
    if not private.can(e.project_id, 'publish') then
      raise exception 'Only owners and editors can confirm elements' using errcode = '42501';
    end if;
    if e.status <> 'approved' then raise exception '“%” hasn’t been approved', e.name; end if;
    select id into prev from public.brand_elements where project_id = e.project_id and key = e.key and status = 'confirmed';
    if prev is not null then
      update public.brand_elements set status = 'superseded' where id = prev;
    end if;
    update public.brand_elements
      set status = 'confirmed', supersedes = prev, confirmed_by = auth.uid(), confirmed_at = now()
      where id = e.id;
    perform private.audit(e.project_id, 'element.confirm', e.id, jsonb_build_object('key', e.key, 'supersedes', prev));
  end loop;
end $$;

/** decide_review, now also moving the review's elements: approved → approved,
 *  changes requested → back to proposed (detached), reopened → in review. */
create or replace function public.decide_review(p_review text, p_status text) returns void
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
  update public.brand_elements
    set status = case p_status when 'approved' then 'approved' when 'changes' then 'proposed' else 'in_review' end,
        review_id = case when p_status = 'changes' then null else review_id end
    where review_id = p_review and status in ('in_review', 'approved');
  if p_status <> 'open' then
    insert into public.activity (project_id, actor_id, audience, text)
      values (r.project_id, auth.uid(), 'client', private.short_name(auth.uid()) || ' ' ||
              case p_status when 'approved' then 'approved ' else 'requested changes on ' end || r.title);
  end if;
  perform private.audit(r.project_id, 'review.' || p_status, p_review);
end $$;

revoke all on function public.attach_elements(text, text[]) from public, anon;
revoke all on function public.confirm_elements(text[]) from public, anon;
grant execute on function public.attach_elements(text, text[]) to authenticated;
grant execute on function public.confirm_elements(text[]) to authenticated;
