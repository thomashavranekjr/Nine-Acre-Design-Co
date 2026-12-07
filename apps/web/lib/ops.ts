// How each mutation is saved to Supabase: the third argument to act().
// Row writes use the ids the local mutation generated, so what's on screen and what's saved
// match. Publishing, restoring and review decisions go through the database functions, which
// check permissions and do the work in one transaction. Row-level security checks the rest.
import { ROLE_TO_SQL, projectFiles, type ClientRole, type DB, type ID, type ReviewStatus } from '@nineacre/db';
import type { Remote } from './store';

type Result = { error: { message: string } | null };
const ok = ({ error }: Result) => { if (error) throw new Error(error.message); };
const added = <T extends { id: ID }>(next: T[], prev: T[]) => next.filter((x) => !prev.some((p) => p.id === x.id));
const pageIn = (db: DB, id: ID) => {
  const p = db.pages.find((x) => x.id === id);
  if (!p) throw new Error('Page not found');
  return p;
};

/** Save a page's working draft (block add, move, remove, edit). */
export const saveDraft = (pageId: ID): Remote => async (sb, next) => {
  const { draft } = pageIn(next, pageId);
  ok(await sb.from('page_drafts').update({ blocks: draft.blocks, updated_at: draft.updatedAt, updated_by: draft.updatedBy || null }).eq('page_id', pageId));
};

/** Save a page's settings (name, visibility, approval, group, order). */
export const savePage = (pageId: ID): Remote => async (sb, next) => {
  const p = pageIn(next, pageId);
  ok(await sb.from('pages').update({ label: p.label, visibility: p.visibility, request_approval: p.requestApproval, group_label: p.group, ord: p.order }).eq('id', pageId));
};

/** Save a project's page order and sections (Studio nav drag and drop, section rename):
 *  only the pages whose order or section changed. */
export const savePageOrder = (projectId: ID): Remote => async (sb, next, prev) => {
  const moved = next.pages.filter((p) => {
    if (p.projectId !== projectId) return false;
    const o = prev.pages.find((x) => x.id === p.id);
    return !o || o.order !== p.order || o.group !== p.group;
  });
  const res = await Promise.all(moved.map((p) => sb.from('pages').update({ group_label: p.group, ord: p.order }).eq('id', p.id)));
  res.forEach(ok);
};

export const addPage = (pageId: ID): Remote => async (sb, next) => {
  const p = pageIn(next, pageId);
  const { data: space, error } = await sb.from('spaces').select('id').eq('project_id', p.projectId).order('ord').limit(1).single();
  if (error) throw new Error(error.message);
  ok(await sb.from('pages').insert({
    id: p.id, project_id: p.projectId, space_id: space.id, slug: p.slug, label: p.label, group_label: p.group,
    icon: p.icon, ord: p.order, visibility: p.visibility, request_approval: p.requestApproval,
  }));
  ok(await sb.from('page_drafts').insert({ page_id: p.id, blocks: p.draft.blocks, updated_by: p.draft.updatedBy || null }));
};

/**
 * Publish (spec §5). Review-card previews (e.g. palette swatches) come from the local publish.
 * With notify on, the server then emails the client contacts the release recorded
 * (app/api/releases/[id]/email). If that fails the pages are still published, and the toast says so.
 */
export const publish = (projectId: ID, pageIds: ID[], note: string, notify: boolean): Remote => async (sb, next, prev) => {
  const previews = Object.fromEntries(added(next.reviews, prev.reviews).map((r) => [r.pageId, r.preview]));
  const res = await sb.rpc('publish_pages', { p_project: projectId, p_page_ids: pageIds, p_note: note, p_notify: notify, p_previews: previews });
  ok(res);
  const releaseId = res.data as string | null;
  if (!notify || !releaseId) return;
  const sent = await fetch(`/api/releases/${releaseId}/email`, { method: 'POST' }).catch(() => null);
  if (!sent?.ok) {
    const why = await sent?.json().then((j: { error?: string }) => j.error).catch(() => null);
    return `Published, but the client email wasn’t sent${why ? `: ${why}` : ''}`;
  }
};

export const republish = (pageId: ID, n: number): Remote => async (sb) => {
  ok(await sb.rpc('republish_page', { p_page: pageId, p_n: n }));
};

export const decideReview = (reviewId: ID, status: ReviewStatus): Remote => async (sb) => {
  ok(await sb.rpc('decide_review', { p_review: reviewId, p_status: status }));
};

/**
 * Comments and team notes. Client comments add their own activity line on the server, and the
 * studio team gets an email (app/api/comments/[id]/email). The email is best-effort: the comment
 * is saved either way, and the client isn't told about the studio's mail.
 */
export const addComment: Remote = async (sb, next, prev) => {
  for (const c of added(next.comments, prev.comments)) {
    ok(await sb.from('comments').insert({
      id: c.id, project_id: c.projectId, page_id: c.pageId, author_id: c.authorId, body: c.body, visibility: c.visibility,
      thread_id: c.threadId ?? null, anchor: c.anchor ?? null, version: c.version ?? null,
    }));
    const author = next.users.find((u) => u.id === c.authorId);
    if (c.visibility === 'client' && author?.kind !== 'studio') {
      await fetch(`/api/comments/${c.id}/email`, { method: 'POST' }).catch(() => null);
    }
  }
};

export const deleteComment = (id: ID): Remote => async (sb) => {
  ok(await sb.from('comments').delete().eq('id', id));
};

export const setThreadResolved = (id: ID, resolved: boolean): Remote => async (sb) => {
  ok(await sb.rpc('set_thread_resolved', { p_thread: id, p_resolved: resolved }));
};

export const logTime: Remote = async (sb, next, prev) => {
  for (const t of added(next.time, prev.time)) {
    ok(await sb.from('time_entries').insert({
      id: t.id, project_id: t.projectId, user_id: t.userId, date: t.date, hours: t.hours, category: t.category,
      page_id: t.pageId || null, description: t.desc,
    }));
  }
};

export const deleteTime = (id: ID): Remote => async (sb) => {
  ok(await sb.from('time_entries').delete().eq('id', id));
};

/**
 * Invitations become memberships when the person first signs in (see claim_invitations).
 * After saving, the server emails the invite (app/api/invitations/[id]/email). If that fails
 * the invitation still stands, and the toast says the email didn't go.
 */
export const invite = (projectId: ID, email: string, role: ClientRole): Remote => async (sb) => {
  const { data } = await sb.auth.getUser();
  const id = crypto.randomUUID();
  ok(await sb.from('invitations').insert({ id, project_id: projectId, email: email.trim().toLowerCase(), role: ROLE_TO_SQL[role], invited_by: data.user?.id }));
  const res = await fetch(`/api/invitations/${id}/email`, { method: 'POST' }).catch(() => null);
  if (!res?.ok) {
    const why = await res?.json().then((j: { error?: string }) => j.error).catch(() => null);
    return `Invite saved, but the email wasn’t sent${why ? `: ${why}` : ''}`;
  }
};

// ---- Archiving and deleting projects (migration 20261211…) -----------------------------------

export const setProjectArchived = (projectId: ID, archived: boolean): Remote => async (sb) => {
  ok(await sb.rpc('set_project_archived', { p_project: projectId, p_archived: archived }));
};

/** Every object under `<project>/` in page-files (names are `<project>/<page>/<id>/<name>`). */
async function listProjectFiles(sb: Parameters<Remote>[0], projectId: ID): Promise<string[]> {
  const out: string[] = [];
  const walk = async (prefix: string, depth: number) => {
    const { data, error } = await sb.storage.from('page-files').list(prefix, { limit: 1000 });
    if (error) throw new Error(error.message);
    for (const e of data ?? []) {
      const path = `${prefix}/${e.name}`;
      if (depth === 3) out.push(path); else await walk(path, depth + 1);
    }
  };
  await walk(projectId, 1);
  return out;
}

/** Removes the project's uploaded files, then the project (the database cascades the rest). */
export const deleteProject = (projectId: ID): Remote => async (sb, _next, prev) => {
  const files = [...new Set([...projectFiles(prev, projectId), ...(await listProjectFiles(sb, projectId))])];
  if (files.length) {
    const { error } = await sb.storage.from('page-files').remove(files);
    if (error) throw new Error(`Couldn’t remove the project’s files: ${error.message}`);
  }
  const { data, error } = await sb.from('projects').delete().eq('id', projectId).select('id');
  ok({ error });
  if (!data?.length) throw new Error('Only owners can delete a project, once it’s archived');
};

// ---- Portal welcome (migration 20261212…) -----------------------------------------------

/** Row-level security skips the update for anyone but Owners and Editors: no row back means "not allowed". */
export const saveWelcome = (projectId: ID): Remote => async (sb, next) => {
  const p = next.projects.find((x) => x.id === projectId);
  if (!p) throw new Error('Project not found');
  const { data, error } = await sb.from('projects').update({ welcome_note: p.welcomeNote ?? '', welcome_by: p.welcomeBy ?? null }).eq('id', projectId).select('id');
  ok({ error });
  if (!data?.length) throw new Error('Only owners and editors can change the welcome');
};

export const finishOnboarding = (projectId: ID): Remote => async (sb) => {
  ok(await sb.rpc('finish_onboarding', { p_project: projectId }));
};

// ---- Studio team (migration 20261210…) ------------------------------------------------------

/** Saves the studio invitation the local mutation added, then the server emails it. */
export const inviteToStudio: Remote = async (sb, next, prev) => {
  const inv = added(next.studioInvites, prev.studioInvites)[0];
  if (!inv) return;
  const { data } = await sb.auth.getUser();
  ok(await sb.from('studio_invitations').insert({ id: inv.id, email: inv.email, role: ROLE_TO_SQL[inv.role], invited_by: data.user?.id }));
  const res = await fetch(`/api/studio/invitations/${encodeURIComponent(inv.id)}/email`, { method: 'POST' }).catch(() => null);
  if (!res?.ok) {
    const why = await res?.json().then((j: { error?: string }) => j.error).catch(() => null);
    return `Invite saved, but the email wasn’t sent${why ? `: ${why}` : ''}`;
  }
};

export const withdrawStudioInvite = (id: ID): Remote => async (sb) => {
  const { data, error } = await sb.from('studio_invitations').delete().eq('id', id).select('id');
  ok({ error });
  if (!data?.length) throw new Error('Only owners can withdraw an invitation');
};

/** Row-level security skips rows it won't let you change, so an empty result means "not allowed". */
export const setStudioRole = (userId: ID, role: 'Owner' | 'Editor'): Remote => async (sb) => {
  const { data, error } = await sb.from('studio_members').update({ role: ROLE_TO_SQL[role] }).eq('user_id', userId).select('user_id');
  ok({ error });
  if (!data?.length) throw new Error('Only owners can change studio roles');
};

export const removeFromStudio = (userId: ID): Remote => async (sb) => {
  const { data, error } = await sb.from('studio_members').delete().eq('user_id', userId).select('user_id');
  ok({ error });
  if (!data?.length) throw new Error('Only owners can remove people from the studio');
};

/** New project (Studio dashboard): one database call creates the org, project, space and Overview page. */
export const createProject = (projectId: ID, template: string): Remote => async (sb, next, prev) => {
  const p = next.projects.find((x) => x.id === projectId);
  if (!p) throw new Error('Project not found');
  const newOrg = p.orgId && !prev.orgs.some((o) => o.id === p.orgId) ? next.orgs.find((o) => o.id === p.orgId) : undefined;
  ok(await sb.rpc('create_project', {
    p_id: p.id, p_name: p.name, p_short: p.short, p_mono: p.mono, p_accent: p.accent, p_engagement: p.engagement,
    p_org_id: p.orgId ?? null,
    p_new_org_name: newOrg?.name ?? null,
    p_new_org_domains: newOrg?.emailDomains ?? [],
    p_phases: p.phases,
    p_pages: next.pages.filter((x) => x.projectId === p.id).sort((a, b) => a.order - b.order)
      .map((x) => ({ slug: x.slug, label: x.label, group: x.group, icon: x.icon, visibility: x.visibility, blocks: x.draft.blocks })),
    p_template: template,
  }));
};

// ---- Brand elements (Addendum A5) ---------------------------------------------------------

/** New proposals. The database re-resolves drafts that show elements when they change. */
export const proposeElements: Remote = async (sb, next, prev) => {
  for (const e of added(next.elements, prev.elements)) {
    ok(await sb.from('brand_elements').insert({ id: e.id, project_id: e.projectId, key: e.key, kind: e.kind, name: e.name, value: e.value }));
  }
};

export const deleteElement = (id: ID): Remote => async (sb) => {
  ok(await sb.from('brand_elements').delete().eq('id', id));
};

export const attachElements = (reviewId: ID, ids: ID[]): Remote => async (sb) => {
  ok(await sb.rpc('attach_elements', { p_review: reviewId, p_ids: ids }));
};

export const confirmElements = (ids: ID[]): Remote => async (sb) => {
  ok(await sb.rpc('confirm_elements', { p_ids: ids }));
};
