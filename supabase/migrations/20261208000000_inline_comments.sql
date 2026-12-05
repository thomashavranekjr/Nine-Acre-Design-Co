-- Inline comments in the client portal. A comment without thread_id starts a thread; replies
-- point at that root (one level, like Google Docs). A root may carry an anchor: where on the
-- page it was left. Anchors point at a block and survive republishing; the app re-finds them
-- in each new Version and lists the ones it can't place as "on an earlier version".
--   { blockId, kind: 'block' }                          the whole block
--   { blockId, kind: 'item', item }                     one swatch, image, file, row…
--   { blockId, kind: 'pin', item, x, y }                a point on an image, x/y in 0..1
--   { blockId, kind: 'text', quote: { exact, prefix, suffix }, start }  a text selection
-- Anyone who may comment in a thread may resolve or reopen it (decided 2026-12-05).

alter table public.comments
  add column thread_id text,
  add column anchor jsonb,
  add column version int,
  add column resolved_at timestamptz,
  add column resolved_by uuid references public.profiles (id),
  add constraint comments_id_page_visibility unique (id, page_id, visibility),
  -- A reply lives on its thread's page, in its thread's audience.
  add constraint comments_thread_fk foreign key (thread_id, page_id, visibility)
    references public.comments (id, page_id, visibility) on delete cascade,
  add constraint comments_replies_are_plain check (thread_id is null or (anchor is null and resolved_at is null)),
  add constraint comments_anchor_shape check (
    -- coalesce: a missing field makes the test null, which a check would let through.
    anchor is null or coalesce(
      jsonb_typeof(anchor) = 'object' and length(anchor ->> 'blockId') > 0 and case anchor ->> 'kind'
        when 'block' then true
        when 'item' then length(anchor ->> 'item') > 0
        when 'pin' then length(anchor ->> 'item') > 0
          and (anchor ->> 'x')::numeric between 0 and 1 and (anchor ->> 'y')::numeric between 0 and 1
        when 'text' then length(anchor -> 'quote' ->> 'exact') between 1 and 2000
        else false end, false));

create index on public.comments (thread_id);

/** Replies go to a thread's root, never to another reply. */
create function private.comment_is_root_reply() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.thread_id is not null and exists (select 1 from public.comments where id = new.thread_id and thread_id is not null) then
    raise exception 'Reply to the thread, not to a reply';
  end if;
  return new;
end $$;
create trigger comments_reply_to_root before insert on public.comments
  for each row execute function private.comment_is_root_reply();

-- The app sends the ids it generated (and the anchor), so what's on screen matches what's saved.
grant insert (id, thread_id, anchor, version) on public.comments to authenticated;

/** Resolve or reopen a thread: anyone who may post in it. */
create function public.set_thread_resolved(p_thread text, p_resolved boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.comments;
begin
  select * into c from public.comments where id = p_thread and thread_id is null;
  if c.id is null then raise exception 'No such thread'; end if;
  if not (case c.visibility
            when 'team' then private.can(c.project_id, 'note.create')
            else private.can(c.project_id, 'comment.create') and private.can_read_page(c.page_id) end) then
    raise exception 'You can’t resolve this thread' using errcode = '42501';
  end if;
  update public.comments
    set resolved_at = case when p_resolved then now() end,
        resolved_by = case when p_resolved then auth.uid() end
    where id = p_thread;
  perform private.audit(c.project_id, case when p_resolved then 'thread.resolve' else 'thread.reopen' end, p_thread);
end $$;
revoke all on function public.set_thread_resolved(text, boolean) from public, anon;
grant execute on function public.set_thread_resolved(text, boolean) to authenticated;

/** Client comments and replies show in the portal's Recent activity (matches addComment). */
create or replace function private.on_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.visibility = 'client' and not private.can(new.project_id, 'page.edit') then
    insert into public.activity (project_id, actor_id, audience, text, created_at)
      values (new.project_id, new.author_id, 'client',
              private.short_name(new.author_id) || case when new.thread_id is null then ' commented on ' else ' replied on ' end ||
              coalesce((select label from public.pages where id = new.page_id), 'a page'),
              new.created_at);
  end if;
  return new;
end $$;
