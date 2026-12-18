// Row-level security, tested against the real migrations (supabase/migrations) with real
// session claims. Mirrors access.test.ts: everything a client must never see or do is tried here.
import { beforeAll, describe, expect, it } from 'vitest';
import { clientComments, clientElements, clientPages, clientReviews, clientWelcome } from './access';
import { designTokens, resolveBlocks } from './elements';
import { loadDB, uuidFor } from './remote';
import { createProject } from './mutations';
import { seed, SEED_NOW } from './seed';
import { pageStatus } from './status';
import { createTestDb, refused, rows, type Q } from './testing/pg';
import { readSection, SEED, SLUG } from '@nineacre/site';

const ANNA = uuidFor('ar'); // Client admin, Portersville (pcs)
const MIKE = uuidFor('mm'); // Approver, pcs
const DANA = uuidFor('dr'); // Client admin, Carbon Cargo only
const ADVISORS = uuidFor('ag'); // Viewer, Zaptitude
const SAM = uuidFor('so'); // Viewer, Optima
const THOMAS = uuidFor('th'); // Studio owner
const JORDAN = uuidFor('js'); // Studio editor

let db: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => { db = await createTestDb(); }, 60_000);

const reader = (tx: Q) => (t: string) => rows(tx, `select * from public.${t}`);
const user = (d: Awaited<ReturnType<typeof loadDB>>, id: string) => d.users.find((u) => u.id === id)!;

describe('anonymous visitors', () => {
  it('can read nothing and call nothing', () =>
    db.scenario(async (as, tx) => {
      await as(null);
      for (const t of ['projects', 'pages', 'page_versions', 'profiles', 'comments']) {
        expect(await refused(tx, `select * from public.${t}`)).toMatch(/permission denied/);
      }
      expect(await refused(tx, `select public.publish_pages('pcs', array['pcs-type'])`)).toMatch(/permission denied/);
    }));
});

describe('a client (Anna, Portersville)', () => {
  it('sees only her project, its published client pages, and no drafts', () =>
    db.scenario(async (as, tx) => {
      await as(ANNA);
      const d = await loadDB(reader(tx));
      expect(d.projects.map((p) => p.id)).toEqual(['pcs']);
      const slugs = d.pages.map((p) => p.slug);
      expect(slugs).toContain('color');
      for (const hidden of ['type', 'logo', 'athletics']) expect(slugs).not.toContain(hidden);
      expect(await rows(tx, 'select * from public.page_drafts')).toEqual([]);
      expect(await rows(tx, `select * from public.page_versions where page_id = 'pcs-athletics'`)).toEqual([]);
      expect(d.pages.every((p) => pageStatus(p) === 'published')).toBe(true);
    }));

  it('gets the last published version, never the unpublished edit', () =>
    db.scenario(async (as, tx) => {
      await as(ANNA);
      const d = await loadDB(reader(tx));
      const color = clientPages(d, user(d, ANNA), 'pcs').find((p) => p.slug === 'color')!;
      expect(color.version).toBe(2);
      expect(color.blocks.find((b) => b.type === 'readout')!.props.revision).toBeUndefined();
    }));

  it('never receives team notes, even asking by id', () =>
    db.scenario(async (as, tx) => {
      await as(ANNA);
      expect(await rows(tx, `select * from public.comments where id in ('n1', 'n2')`)).toEqual([]);
      const d = await loadDB(reader(tx));
      expect(clientComments(d, user(d, ANNA), 'pcs', 'pcs-color').every((c) => c.visibility === 'client')).toBe(true);
    }));

  it('cannot write a team note, comment as someone else, or comment on a hidden page', () =>
    db.scenario(async (as, tx) => {
      await as(ANNA);
      const add = (page: string, vis: string, author = ANNA, project = 'pcs') =>
        refused(tx, `insert into public.comments (project_id, page_id, author_id, body, visibility) values ($1, $2, $3, 'x', $4)`, [project, page, author, vis]);
      expect(await add('pcs-color', 'team')).toMatch(/row-level security/);
      expect(await add('pcs-color', 'client', MIKE)).toMatch(/row-level security/);
      expect(await add('pcs-type', 'client')).toMatch(/row-level security/); // draft page
      expect(await add('pcs-athletics', 'client')).toMatch(/row-level security/); // internal page
      expect(await add('cc-audit', 'client', ANNA, 'cc')).toMatch(/row-level security/); // other project
      expect(await add('cc-audit', 'client', ANNA, 'pcs')).not.toBeNull(); // page from another project under her project id
    }));

  it('can comment on a published page, which shows in Recent activity', () =>
    db.scenario(async (as, tx) => {
      await as(ANNA);
      expect(await refused(tx, `insert into public.comments (project_id, page_id, author_id, body, visibility) values ('pcs', 'pcs-color', $1, 'Love the gold', 'client')`, [ANNA])).toBeNull();
      const [a] = await rows<{ text: string }>(tx, `select text from public.activity where project_id = 'pcs' order by created_at desc limit 1`);
      expect(a!.text).toBe('Anna commented on Color');
    }));

  it('cannot edit, publish or write versions directly', () =>
    db.scenario(async (as, tx) => {
      await as(ANNA);
      expect(await rows(tx, `update public.page_drafts set blocks = '[]' returning page_id`)).toEqual([]);
      expect(await rows(tx, `update public.pages set visibility = 'client' returning id`)).toEqual([]);
      expect(await refused(tx, `insert into public.page_versions (page_id, n, blocks) values ('pcs-type', 1, '[]')`)).toMatch(/permission denied/);
      expect(await refused(tx, `update public.review_items set status = 'approved'`)).toMatch(/permission denied/);
      expect(await refused(tx, `select public.publish_pages('pcs', array['pcs-type'])`)).toMatch(/Only owners and editors/);
      expect(await refused(tx, `select public.republish_page('pcs-overview', 1)`)).toMatch(/Only owners and editors/);
      expect(await rows(tx, 'select * from public.releases')).toEqual([]);
      expect(await rows(tx, 'select * from public.time_entries')).toEqual([]);
      expect(await rows(tx, 'select * from public.audit_log')).toEqual([]);
    }));

  it('sees the people she works with, not other clients', () =>
    db.scenario(async (as, tx) => {
      await as(ANNA);
      const ids = (await rows<{ id: string }>(tx, 'select id from public.profiles')).map((r) => r.id);
      expect(ids).toEqual(expect.arrayContaining([ANNA, MIKE, THOMAS]));
      expect(ids).not.toContain(DANA);
    }));
});

describe('other projects', () => {
  it('are invisible to clients who are not members', () =>
    db.scenario(async (as, tx) => {
      await as(DANA);
      const d = await loadDB(reader(tx));
      expect(d.projects.map((p) => p.id)).toEqual(['cc']);
      expect(d.pages.some((p) => p.projectId === 'pcs')).toBe(false);
      expect(d.reviews.some((r) => r.projectId === 'pcs')).toBe(false);
      expect(() => clientReviews(d, user(d, DANA), 'pcs')).toThrow();
    }));
});

describe('reviews', () => {
  it('only approvers and client admins on the project decide', () =>
    db.scenario(async (as, tx) => {
      await as(ADVISORS);
      expect(await refused(tx, `select public.decide_review('pcs-p1', 'approved')`)).toMatch(/Only approvers/);
      await as(SAM);
      expect(await refused(tx, `select public.decide_review('optima-o1', 'approved')`)).toMatch(/Only approvers/);
      await as(THOMAS); // the studio doesn't approve on the client's behalf
      expect(await refused(tx, `select public.decide_review('pcs-p1', 'approved')`)).toMatch(/Only approvers/);
      await as(MIKE);
      expect(await refused(tx, `select public.decide_review('pcs-p1', 'approved')`)).toBeNull();
      const [r] = await rows<{ status: string; decided_by: string }>(tx, `select status, decided_by from public.review_items where id = 'pcs-p1'`);
      expect(r).toEqual({ status: 'approved', decided_by: MIKE });
      const [a] = await rows<{ text: string }>(tx, `select text from public.activity where project_id = 'pcs' order by created_at desc limit 1`);
      expect(a!.text).toMatch(/^Dr\. McDonald approved /);
    }));
});

describe('publishing (spec §5)', () => {
  it('snapshots drafts into v n+1, writes a release, opens reviews, and the client sees it', () =>
    db.scenario(async (as, tx) => {
      await as(JORDAN); // editor: org-wide, may publish
      const [{ rel }] = await rows<{ rel: string }>(tx,
        `select public.publish_pages('pcs', array['pcs-color', 'pcs-type'], 'Round 2', true, $1) as rel`,
        [JSON.stringify({ 'pcs-color': { swatches: ['#0F365C', '#D4B038'] } })]) as [{ rel: string }];
      expect(rel).toBeTruthy();
      const [release] = await rows<{ notified_users: string[] }>(tx, 'select notified_users from public.releases where id = $1', [rel]);
      expect([...release!.notified_users].sort()).toEqual([ANNA, MIKE].sort());

      await as(ANNA);
      const d = await loadDB(reader(tx));
      const pages = clientPages(d, user(d, ANNA), 'pcs');
      expect(pages.find((p) => p.slug === 'color')!.version).toBe(3);
      expect(pages.map((p) => p.slug)).toContain('type');
      const review = d.reviews.find((r) => r.pageId === 'pcs-color' && r.version === 3)!;
      expect(review.preview.swatches).toEqual(['#0F365C', '#D4B038']);
    }));

  it('never publishes internal pages and skips unchanged ones', () =>
    db.scenario(async (as, tx) => {
      await as(THOMAS);
      const [{ rel }] = await rows<{ rel: string | null }>(tx, `select public.publish_pages('pcs', array['pcs-athletics', 'pcs-overview']) as rel`) as [{ rel: null }];
      expect(rel).toBeNull();
      expect(await rows(tx, `select n from public.page_versions where page_id = 'pcs-athletics'`)).toEqual([]);
    }));

  it('rolls back by republishing; published versions are never changed', () =>
    db.scenario(async (as, tx) => {
      await as(THOMAS);
      const before = await rows(tx, `select * from public.page_versions where page_id = 'pcs-overview' and n = 2`);
      await rows(tx, `select public.republish_page('pcs-overview', 2)`);
      const ns = (await rows<{ n: number }>(tx, `select n from public.page_versions where page_id = 'pcs-overview' order by n`)).map((r) => r.n);
      expect(ns).toEqual([1, 2, 3, 4, 5]);
      expect(await rows(tx, `select * from public.page_versions where page_id = 'pcs-overview' and n = 2`)).toEqual(before);
      await as('postgres');
      expect(await refused(tx, `update public.page_versions set note = 'x'`)).toMatch(/immutable/);
    }));

  it('a page switched to internal disappears from the client at once', () =>
    db.scenario(async (as, tx) => {
      await as(THOMAS);
      await rows(tx, `update public.pages set visibility = 'internal' where id = 'pcs-story'`);
      await as(ANNA);
      expect(await rows(tx, `select * from public.pages where id = 'pcs-story'`)).toEqual([]);
      expect(await rows(tx, `select * from public.page_versions where page_id = 'pcs-story'`)).toEqual([]);
    }));
});

describe('studio roles (Addendum A2)', () => {
  it('owners and editors see every project and its drafts', () =>
    db.scenario(async (as, tx) => {
      await as(JORDAN);
      const d = await loadDB(reader(tx));
      expect(d.projects.map((p) => p.id).sort()).toEqual(['cc', 'htaz', 'optima', 'pcs', 'zap']);
      expect(pageStatus(d.pages.find((p) => p.id === 'pcs-color')!)).toBe('changes');
      expect(pageStatus(d.pages.find((p) => p.id === 'pcs-type')!)).toBe('draft');
    }));

  it('a new owner counts as studio from the role alone, whatever the profile says', () =>
    db.scenario(async (as, tx) => {
      const NEW_OWNER = '00000000-0000-4000-8000-0000000000a1';
      await as('postgres');
      await rows(tx, `insert into auth.users (id, email, email_confirmed_at) values ($1, 'owner@gmail.com', now())`, [NEW_OWNER]);
      await rows(tx, `insert into public.studio_members (user_id, role) values ($1, 'owner')`, [NEW_OWNER]);
      await as(NEW_OWNER);
      const d = await loadDB(reader(tx));
      expect(user(d, NEW_OWNER).kind).toBe('studio'); // profile.kind is still the default 'client'
      expect(d.projects.length).toBe(5);
      expect(user(d, ANNA).kind).toBe('client');
    }));

  it('collaborators work on their projects only, and cannot publish', () =>
    db.scenario(async (as, tx) => {
      const COLLAB = '00000000-0000-4000-8000-00000000c011';
      await as('postgres');
      await rows(tx, `insert into auth.users (id, email, email_confirmed_at) values ($1, 'fl@freelance.studio', now())`, [COLLAB]);
      await rows(tx, `insert into public.memberships (project_id, user_id, role) values ('pcs', $1, 'collaborator')`, [COLLAB]);
      await as(COLLAB);
      expect((await rows<{ id: string }>(tx, 'select id from public.projects')).map((r) => r.id)).toEqual(['pcs']);
      expect((await rows(tx, `select * from public.page_drafts where page_id = 'pcs-type'`)).length).toBe(1);
      expect(await refused(tx, `insert into public.comments (project_id, page_id, author_id, body, visibility) values ('pcs', 'pcs-type', $1, 'note', 'team')`, [COLLAB])).toBeNull();
      expect(await refused(tx, `select public.publish_pages('pcs', array['pcs-type'])`)).toMatch(/Only owners and editors/);
      expect(await refused(tx, `insert into public.invitations (project_id, email, role, invited_by) values ('pcs', 'a@ourpcs.org', 'viewer', $1)`, [COLLAB])).toMatch(/row-level security/);
    }));

  it('only owners read time for everyone and the audit log', () =>
    db.scenario(async (as, tx) => {
      await as(JORDAN);
      expect(await rows(tx, 'select * from public.time_entries')).toEqual([]); // none of it is Jordan's
      expect(await rows(tx, 'select * from public.audit_log')).toEqual([]);
      await as(THOMAS);
      expect((await rows(tx, 'select * from public.time_entries')).length).toBeGreaterThan(0);
      await rows(tx, `select public.publish_pages('pcs', array['pcs-type'])`);
      expect((await rows<{ action: string }>(tx, `select action from public.audit_log where action = 'publish'`)).length).toBe(1);
    }));
});

describe('invitations', () => {
  it('client admins invite their own domain only, never collaborators; approvers cannot invite', () =>
    db.scenario(async (as, tx) => {
      const invite = (by: string, email: string, role = 'viewer') =>
        refused(tx, `insert into public.invitations (project_id, email, role, invited_by) values ('pcs', $1, $2, $3)`, [email, role, by]);
      await as(ANNA);
      expect(await invite(ANNA, 'new.teacher@ourpcs.org')).toBeNull();
      expect(await invite(ANNA, 'someone@gmail.com')).toMatch(/row-level security/);
      expect(await invite(ANNA, 'helper@ourpcs.org', 'collaborator')).toMatch(/row-level security/);
      expect(await invite(MIKE, 'x@ourpcs.org')).toMatch(/row-level security/); // as someone else
      await as(MIKE);
      expect(await invite(MIKE, 'x@ourpcs.org')).toMatch(/row-level security/);
      await as(THOMAS);
      expect(await invite(THOMAS, 'board.member@gmail.com', 'approver')).toBeNull();
    }));

  it('become a membership when the invited person first signs in', () =>
    db.scenario(async (as, tx) => {
      await as(ANNA);
      await rows(tx, `insert into public.invitations (project_id, email, role, invited_by) values ('pcs', 'new.teacher@ourpcs.org', 'viewer', $1)`, [ANNA]);
      await as('postgres');
      const NEW = '00000000-0000-4000-8000-00000000e001';
      await rows(tx, `insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ($1, 'new.teacher@ourpcs.org', now(), '{"full_name":"Jo Teacher"}')`, [NEW]);
      await as(NEW);
      const d = await loadDB(reader(tx));
      expect(d.projects.map((p) => p.id)).toEqual(['pcs']);
      expect(d.projects[0]!.members.find((m) => m.userId === NEW)?.role).toBe('Viewer');
      expect(user(d, NEW).name).toBe('Jo Teacher');
      expect(d.pages.some((p) => p.slug === 'type')).toBe(false);
    }));
});

describe('studio team (migration 20261210…)', () => {
  const inviteStudio = (tx: Q, by: string, email: string, role = 'editor') =>
    refused(tx, `insert into public.studio_invitations (email, role, invited_by) values ($1, $2, $3)`, [email, role, by]);
  const roleOf = async (tx: Q, id: string) => (await rows<{ role: string }>(tx, 'select role from public.studio_members where user_id = $1', [id]))[0]?.role;

  it('only owners invite; the studio sees open invitations, clients never do', () =>
    db.scenario(async (as, tx) => {
      await as(JORDAN);
      expect(await inviteStudio(tx, JORDAN, 'new.designer@nineacre.co')).toMatch(/row-level security/);
      await as(ANNA);
      expect(await inviteStudio(tx, ANNA, 'x@ourpcs.org')).toMatch(/row-level security|permission denied/);
      await as(THOMAS);
      expect(await inviteStudio(tx, JORDAN, 'new.designer@nineacre.co')).toMatch(/row-level security/); // as someone else
      expect(await inviteStudio(tx, THOMAS, 'new.designer@nineacre.co')).toBeNull();
      expect(await inviteStudio(tx, THOMAS, 'new.designer@nineacre.co', 'owner')).toMatch(/duplicate key|studio_invitations_open_once/);
      await as(JORDAN);
      expect((await rows(tx, 'select * from public.studio_invitations')).length).toBe(1);
      expect((await rows(tx, 'delete from public.studio_invitations returning id')).length).toBe(0); // editors can't withdraw
      await as(ANNA);
      expect(await rows(tx, 'select * from public.studio_invitations')).toEqual([]);
      await as(THOMAS);
      expect((await rows(tx, 'delete from public.studio_invitations returning id')).length).toBe(1);
    }));

  it('an invited address joins the studio on first sign-in, or on its next sign-in if it already has an account', () =>
    db.scenario(async (as, tx) => {
      await as(THOMAS);
      await inviteStudio(tx, THOMAS, 'new.designer@nineacre.co');
      await inviteStudio(tx, THOMAS, 'arhoden@ourpcs.org', 'owner');
      await as('postgres');
      const NEW = '00000000-0000-4000-8000-00000000d001';
      await rows(tx, `insert into auth.users (id, email, email_confirmed_at) values ($1, 'New.Designer@nineacre.co', now())`, [NEW]);
      expect(await roleOf(tx, NEW)).toBe('editor');
      await as(NEW);
      const d = await loadDB(reader(tx));
      expect(user(d, NEW).kind).toBe('studio');
      expect(d.projects.length).toBe(5);
      // Anna already has an account: the invite waits for claim_invitations (run by /auth/callback).
      await as('postgres');
      const annaEmail = (await rows<{ email: string }>(tx, 'select email from auth.users where id = $1', [ANNA]))[0]!.email;
      expect(annaEmail).toBe('arhoden@ourpcs.org');
      await as(ANNA);
      expect(await roleOf(tx, ANNA)).toBeUndefined();
      await rows(tx, 'select public.claim_invitations()');
      expect(await roleOf(tx, ANNA)).toBe('owner');
      expect((await rows(tx, 'select * from public.studio_invitations where accepted_at is null'))).toEqual([]);
    }));

  it('owners change roles and remove people; editors cannot; the last owner stays', () =>
    db.scenario(async (as, tx) => {
      await as(JORDAN);
      expect((await rows(tx, `update public.studio_members set role = 'owner' where user_id = $1 returning user_id`, [JORDAN])).length).toBe(0);
      expect((await rows(tx, 'delete from public.studio_members where user_id = $1 returning user_id', [THOMAS])).length).toBe(0);
      await as(THOMAS);
      expect(await refused(tx, `update public.studio_members set role = 'editor' where user_id = $1`, [THOMAS])).toMatch(/at least one owner/);
      expect(await refused(tx, 'delete from public.studio_members where user_id = $1', [THOMAS])).toMatch(/at least one owner/);
      expect(await refused(tx, `update public.studio_members set user_id = $1 where user_id = $2`, [ANNA, JORDAN])).toMatch(/permission denied/);
      await rows(tx, `update public.studio_members set role = 'owner' where user_id = $1`, [JORDAN]);
      expect(await refused(tx, `update public.studio_members set role = 'editor' where user_id = $1`, [THOMAS])).toBeNull();
      await as(JORDAN); // now the only owner
      expect(await refused(tx, 'delete from public.studio_members where user_id = $1', [JORDAN])).toMatch(/at least one owner/);
      expect((await rows(tx, 'delete from public.studio_members where user_id = $1 returning user_id', [THOMAS])).length).toBe(1);
      expect((await rows<{ action: string }>(tx, `select action from public.audit_log where action in ('studio_members.update', 'studio_members.delete')`)).map((r) => r.action).sort())
        .toEqual(['studio_members.delete', 'studio_members.update', 'studio_members.update']);
    }));
});

describe('archiving and deleting projects (migration 20261211…)', () => {
  const archive = (tx: Q, on = true) => refused(tx, 'select public.set_project_archived($1, $2)', ['pcs', on]);

  it('only owners archive; an archived project is read-only for everyone but still readable', () =>
    db.scenario(async (as, tx) => {
      await as(JORDAN);
      expect(await archive(tx)).toMatch(/Only owners/);
      await as(THOMAS);
      expect(await archive(tx)).toBeNull();
      // The team still reads drafts; nobody writes.
      expect((await rows(tx, `select * from public.page_drafts where page_id = 'pcs-type'`)).length).toBe(1);
      expect(await refused(tx, `update public.page_drafts set blocks = '[]' where page_id = 'pcs-type'`)).toMatch(/archived/);
      expect(await refused(tx, `update public.pages set label = 'X' where id = 'pcs-type'`)).toMatch(/archived/);
      expect(await refused(tx, `select public.publish_pages('pcs', array['pcs-type'])`)).toMatch(/archived/);
      expect(await refused(tx, `insert into public.comments (project_id, page_id, author_id, body, visibility) values ('pcs', 'pcs-type', $1, 'note', 'team')`, [THOMAS])).toMatch(/archived/);
      expect(await refused(tx, `insert into public.time_entries (project_id, user_id, date, hours, category, description) values ('pcs', $1, '2026-12-06', 1, 'Design', 'x')`, [THOMAS])).toMatch(/archived/);
      expect(await refused(tx, `update public.projects set name = 'X' where id = 'pcs'`)).toMatch(/archived/);
      // Clients keep their published pages but can't comment or decide.
      await as(ANNA);
      const d = await loadDB(reader(tx));
      expect(d.projects.find((p) => p.id === 'pcs')!.archivedAt).toBeTruthy();
      expect(clientPages(d, user(d, ANNA), 'pcs').length).toBeGreaterThan(0);
      expect(await refused(tx, `insert into public.comments (project_id, page_id, author_id, body, visibility) values ('pcs', 'pcs-timeline', $1, 'hi', 'client')`, [ANNA])).toMatch(/archived/);
      const open = (await rows<{ id: string }>(tx, `select id from public.review_items where project_id = 'pcs' and status = 'open' limit 1`))[0];
      if (open) expect(await refused(tx, `select public.decide_review($1, 'approved')`, [open.id])).toMatch(/archived/);
      await as(THOMAS);
      expect(await archive(tx, false)).toBeNull();
      expect(await refused(tx, `update public.pages set label = 'Typography' where id = 'pcs-type'`)).toBeNull();
      expect((await rows<{ action: string }>(tx, `select action from public.audit_log where action like 'project.%' order by id`)).map((r) => r.action))
        .toEqual(['project.archive', 'project.unarchive']);
    }));

  it('only an archived project can be deleted, by an owner; everything in it goes, the audit log stays', () =>
    db.scenario(async (as, tx) => {
      const count = async (t: string) => (await rows<{ n: number }>(tx, `select count(*)::int n from public.${t} where project_id = 'pcs'`))[0]!.n;
      await as(THOMAS);
      expect((await rows(tx, `delete from public.projects where id = 'pcs' returning id`)).length).toBe(0); // not archived
      await archive(tx);
      await as(JORDAN);
      expect((await rows(tx, `delete from public.projects where id = 'pcs' returning id`)).length).toBe(0); // editor
      await as(THOMAS);
      expect((await rows(tx, `delete from public.projects where id = 'pcs' returning id`)).length).toBe(1);
      await as('postgres');
      for (const t of ['pages', 'memberships', 'comments', 'review_items', 'activity', 'time_entries']) expect(await count(t)).toBe(0);
      expect((await rows(tx, `select * from public.page_drafts where page_id like 'pcs-%'`)).length).toBe(0);
      expect((await rows<{ action: string }>(tx, `select action from public.audit_log where project_id = 'pcs' and action like 'project.%' order by id`)).map((r) => r.action))
        .toEqual(['project.archive', 'project.delete']);
      await as(ANNA);
      expect((await loadDB(reader(tx))).projects).toEqual([]);
    }));
});

describe('portal welcome (migration 20261212…)', () => {
  it('owners and editors write the note; each client finishes the tour for themselves, unaudited', () =>
    db.scenario(async (as, tx) => {
      const note = () => `update public.projects set welcome_note = 'Hi there', welcome_by = $1 where id = 'pcs' returning id`;
      await as(ANNA);
      expect((await rows(tx, note(), [THOMAS])).length).toBe(0); // clients can't
      expect(await refused(tx, `update public.memberships set onboarded_at = now() where project_id = 'pcs' and user_id = $1`, [ANNA])).toBeNull();
      expect((await rows<{ onboarded_at: string | null }>(tx, `select onboarded_at from public.memberships where project_id = 'pcs' and user_id = $1`, [ANNA]))[0]!.onboarded_at).toBeNull(); // RLS skipped it
      await as(JORDAN);
      expect((await rows(tx, note(), [THOMAS])).length).toBe(1);
      await as(ANNA);
      let d = await loadDB(reader(tx));
      expect(clientWelcome(d, user(d, ANNA), 'pcs')).toMatchObject({ note: 'Hi there', from: { id: THOMAS }, onboarded: false });
      expect(await refused(tx, `select public.finish_onboarding('pcs')`)).toBeNull();
      expect(await refused(tx, `select public.finish_onboarding('cc')`)).toBeNull(); // not hers: nothing happens
      d = await loadDB(reader(tx));
      expect(clientWelcome(d, user(d, ANNA), 'pcs')!.onboarded).toBe(true);
      await as(MIKE);
      d = await loadDB(reader(tx));
      expect(clientWelcome(d, user(d, MIKE), 'pcs')!.onboarded).toBe(false); // per person
      await as('postgres');
      expect((await rows(tx, `select * from public.memberships where project_id = 'cc' and onboarded_at is not null`)).length).toBe(0);
      expect((await rows(tx, `select * from public.audit_log where action = 'memberships.update'`)).length).toBe(0);
      expect(await refused(tx, `update public.projects set welcome_note = repeat('x', 1201) where id = 'pcs'`)).toMatch(/check constraint/);
    }));
});

describe('creating projects', () => {
  const OVERVIEW = [{ slug: 'overview', label: 'Overview', group: 'Project', icon: '◎', blocks: [{ id: 'b1', type: 'hero', title: 'Welcome', sub: '', props: {} }] }];
  const create = (tx: Q, id: string, org: { id?: string; newName?: string; domains?: string[] } = {}, pages: unknown = OVERVIEW, phases?: string[]) =>
    refused(tx, `select public.create_project($1, 'Acme Rebrand', 'Acme', 'AC', '#44799A', 'Brand Identity & Strategy', $2, $3, $4, coalesce($5::text[], array['Discover','Define','Design','Deliver']), $6::jsonb, 'blank')`,
      [id, org.id ?? null, org.newName ?? null, org.domains ?? [], phases ?? null, JSON.stringify(pages)]);

  it('only owners can create, and a new client org comes with it', () =>
    db.scenario(async (as, tx) => {
      await as(JORDAN);
      expect(await create(tx, 'acme', { id: 'acme-org', newName: 'Acme Inc.', domains: ['acme.com'] })).toMatch(/Only owners/);
      await as(ANNA);
      expect(await create(tx, 'acme', { id: 'acme-org', newName: 'Acme Inc.', domains: ['acme.com'] })).toMatch(/Only owners/);
      await as(THOMAS);
      expect(await create(tx, 'acme', { id: 'acme-org', newName: 'Acme Inc.', domains: ['acme.com'] })).toBeNull();
      const d = await loadDB(reader(tx));
      const p = d.projects.find((x) => x.id === 'acme')!;
      expect(p).toMatchObject({ kind: 'Client', orgId: 'acme-org', domain: 'nineacredesign.com/portal/acme' });
      expect(d.orgs.find((o) => o.id === 'acme-org')!.emailDomains).toEqual(['acme.com']);
      expect(d.pages.filter((x) => x.projectId === 'acme').map((x) => x.slug)).toEqual(['overview']);
      expect(pageStatus(d.pages.find((x) => x.id === 'acme-overview')!)).toBe('draft');
      // Its client admin may invite only the org's domain.
      await rows(tx, `insert into public.memberships (project_id, user_id, role) values ('acme', $1, 'client_admin')`, [DANA]);
      await as(DANA);
      expect(await refused(tx, `insert into public.invitations (project_id, email, role, invited_by) values ('acme', 'cfo@acme.com', 'viewer', $1)`, [DANA])).toBeNull();
      expect(await refused(tx, `insert into public.invitations (project_id, email, role, invited_by) values ('acme', 'x@gmail.com', 'viewer', $1)`, [DANA])).toMatch(/row-level security/);
    }));

  it('rejects duplicate ids, bad ids, bad domains and unknown orgs; allows no org', () =>
    db.scenario(async (as, tx) => {
      await as(THOMAS);
      expect(await create(tx, 'pcs')).toMatch(/already exists/);
      expect(await create(tx, 'Bad Id')).toMatch(/lowercase/);
      expect(await create(tx, 'acme', { id: 'acme-org', newName: 'Acme', domains: ['not a domain'] })).toMatch(/Not an email domain/);
      expect(await create(tx, 'acme', { id: 'nope' })).toMatch(/No such client/);
      expect(await create(tx, 'acme', { id: 'pcs-org' })).toBeNull(); // existing org
      expect(await create(tx, 'side-project')).toBeNull();
      const [p] = await rows<{ kind: string }>(tx, `select kind from public.projects where id = 'side-project'`);
      expect(p!.kind).toBe('Nine Acre product');
      expect((await rows(tx, `select * from public.audit_log where action = 'project.create'`)).length).toBe(2);
    }));

  it('starts from a template: its pages in order, phases, internal pages hidden from clients', () =>
    db.scenario(async (as, tx) => {
      await as(THOMAS);
      const { db: local, template } = createProject(seed(), { id: 'acme', name: 'Acme', short: '', engagement: 'Internal Product Development', accent: '#44799A', org: { existing: 'pcs-org' } }, 'th', SEED_NOW);
      expect(template).toBe('product');
      const pages = local.pages.filter((p) => p.projectId === 'acme').map((x) => ({ slug: x.slug, label: x.label, group: x.group, icon: x.icon, visibility: x.visibility, blocks: x.draft.blocks }));
      expect(await create(tx, 'acme', { id: 'pcs-org' }, pages, ['Shape', 'Prove', 'Design', 'Build'])).toBeNull();
      const d = await loadDB(reader(tx));
      expect(d.projects.find((p) => p.id === 'acme')).toMatchObject({ phases: ['Shape', 'Prove', 'Design', 'Build'], phaseState: 'Shape' });
      const stored = d.pages.filter((p) => p.projectId === 'acme').sort((a, b) => a.order - b.order);
      expect(stored.map((p) => p.slug)).toEqual(['overview', 'reviews', 'roadmap', 'strategy', 'prototype', 'research', 'files']);
      expect(stored.map((p) => p.draft.blocks)).toEqual(pages.map((p) => p.blocks));
      // Template pages are drafts: a client on the org sees none of them until they're published.
      await rows(tx, `insert into public.memberships (project_id, user_id, role) values ('acme', $1, 'client_admin')`, [ANNA]);
      await as(ANNA);
      expect(await rows(tx, `select id from public.pages where project_id = 'acme'`)).toEqual([]);
    }));

  it('rejects bad starter pages and phases', () =>
    db.scenario(async (as, tx) => {
      await as(THOMAS);
      const page = (o: object) => [{ ...OVERVIEW[0], ...o }];
      expect(await create(tx, 'acme', {}, [])).toMatch(/1 to 30 pages/);
      expect(await create(tx, 'acme', {}, page({ slug: 'Bad Slug' }))).toMatch(/Bad page slug/);
      expect(await create(tx, 'acme', {}, [...OVERVIEW, ...OVERVIEW])).toMatch(/Two pages/);
      expect(await create(tx, 'acme', {}, page({ label: ' ' }))).toMatch(/needs a name/);
      expect(await create(tx, 'acme', {}, page({ visibility: 'public' }))).toMatch(/visibility/);
      expect(await create(tx, 'acme', {}, page({ blocks: {} }))).toMatch(/must be a list/);
      expect(await create(tx, 'acme', {}, OVERVIEW, [])).toMatch(/named phases/);
      expect(await rows(tx, `select id from public.projects where id = 'acme'`)).toEqual([]);
    }));
});

describe('brand elements', () => {
  const propose = async (tx: Q, name: string, hex: string, key = 'color.primary') =>
    (await rows<{ id: string }>(tx, `insert into public.brand_elements (project_id, key, kind, name, value) values ('pcs', $1, 'color', $2, $3::jsonb) returning id`,
      [key, name, JSON.stringify({ hex, role: 'Primary' })]))[0]!.id;
  const status = async (tx: Q, id: string) => (await rows<{ status: string }>(tx, `select status from public.brand_elements where id = $1`, [id]))[0]?.status;

  it('go proposed → in review → approved → confirmed, and only confirmed ones reach clients', () =>
    db.scenario(async (as, tx) => {
      await as(ANNA);
      expect(await refused(tx, `insert into public.brand_elements (project_id, key, kind, name, value) values ('pcs', 'color.x', 'color', 'X', '{"hex":"#000000"}')`)).toMatch(/row-level security/);
      await as(THOMAS);
      const navy = await propose(tx, 'PCS Navy', '#0F365C');
      expect(await refused(tx, `insert into public.brand_elements (project_id, key, kind, name, value) values ('pcs', 'color.bad', 'color', 'Bad', '{"hex":"navy"}')`)).toMatch(/check constraint/);
      expect(await refused(tx, `update public.brand_elements set status = 'confirmed' where id = $1`, [navy])).toMatch(/permission denied/);
      await as(ANNA);
      expect(await rows(tx, `select id from public.brand_elements`)).toEqual([]);
      expect(await refused(tx, `select public.attach_elements('pcs-p2', array[$1])`, [navy])).toMatch(/Only owners and editors/);

      await as(JORDAN);
      expect(await refused(tx, `select public.attach_elements('cc-n1', array[$1])`, [navy])).toMatch(/Only owners and editors|already been decided/);
      expect(await refused(tx, `select public.attach_elements('pcs-p2', array[$1])`, [navy])).toBeNull();
      expect(await status(tx, navy)).toBe('in_review');
      // Values freeze once they're up for review.
      await rows(tx, `update public.brand_elements set value = '{"hex":"#000000"}' where id = $1`, [navy]);
      expect((await rows<{ value: { hex: string } }>(tx, `select value from public.brand_elements where id = $1`, [navy]))[0]!.value.hex).toBe('#0F365C');
      expect(await refused(tx, `select public.confirm_elements(array[$1])`, [navy])).toMatch(/hasn’t been approved/);

      await as(MIKE);
      expect(await refused(tx, `select public.decide_review('pcs-p2', 'approved')`)).toBeNull();
      expect(await status(tx, navy)).toBeUndefined(); // approved, not yet confirmed: still hidden from clients
      expect(await refused(tx, `select public.confirm_elements(array[$1])`, [navy])).toMatch(/Only owners and editors/);
      await as(JORDAN);
      expect(await status(tx, navy)).toBe('approved');
      expect(await refused(tx, `select public.confirm_elements(array[$1])`, [navy])).toBeNull();

      await as(ANNA);
      expect(await status(tx, navy)).toBe('confirmed');
      const d = await loadDB(reader(tx));
      expect(clientElements(d, user(d, ANNA), 'pcs').map((e) => [e.name, e.value.hex])).toEqual([['PCS Navy', '#0F365C']]);
      expect(designTokens(d.elements, 'pcs').json).toContain('"$value": "#0F365C"');
      await as(DANA);
      expect(await rows(tx, `select id from public.brand_elements`)).toEqual([]);
    }));

  it('confirming a new value supersedes the old one, which is kept as history', () =>
    db.scenario(async (as, tx) => {
      const through = async (id: string) => {
        await as(THOMAS); await rows(tx, `select public.attach_elements('pcs-p2', array[$1])`, [id]);
        await as(MIKE); await rows(tx, `select public.decide_review('pcs-p2', 'approved')`);
        await as(THOMAS); await rows(tx, `select public.confirm_elements(array[$1])`, [id]);
        await as(MIKE); await rows(tx, `select public.decide_review('pcs-p2', 'open')`);
      };
      await as(THOMAS);
      const v1 = await propose(tx, 'PCS Navy', '#0F365C');
      await through(v1);
      await as(THOMAS);
      const v2 = await propose(tx, 'PCS Navy', '#123E6A');
      await through(v2);
      await as(ANNA);
      const all = await rows<{ id: string; status: string; supersedes: string | null }>(tx, `select id, status, supersedes from public.brand_elements order by status desc`);
      expect(all).toEqual([{ id: v1, status: 'superseded', supersedes: null }, { id: v2, status: 'confirmed', supersedes: v1 }]);
      await as(THOMAS);
      expect((await rows(tx, `select * from public.audit_log where action = 'element.confirm'`)).length).toBe(2);
    }));

  it('changes requested sends elements back to proposed', () =>
    db.scenario(async (as, tx) => {
      await as(THOMAS);
      const gold = await propose(tx, 'PCS Gold', '#D4B038', 'color.secondary');
      await rows(tx, `select public.attach_elements('pcs-p2', array[$1])`, [gold]);
      await as(MIKE);
      await rows(tx, `select public.decide_review('pcs-p2', 'changes')`);
      await as(THOMAS);
      expect(await rows(tx, `select status, review_id from public.brand_elements where id = $1`, [gold])).toEqual([{ status: 'proposed', review_id: null }]);
      expect(await refused(tx, `delete from public.brand_elements where id = $1`, [gold])).toBeNull();
    }));

  it('blocks referencing elements resolve on save, follow confirmations, and freeze on publish', () =>
    db.scenario(async (as, tx) => {
      await as(THOMAS);
      const v1 = await propose(tx, 'PCS Navy', '#0F365C');
      const block = { id: 'bpal', type: 'palette', title: 'Palette', sub: '1 color', v: 1, props: { items: [], elementIds: [v1, 'missing'] } };
      await rows(tx, `update public.page_drafts set blocks = $1::jsonb where page_id = 'pcs-type'`, [JSON.stringify([block])]);
      const draft = async () => (await rows<{ blocks: { props: { elements: { id: string; value: { hex: string } }[] } }[] }>(tx, `select blocks from public.page_drafts where page_id = 'pcs-type'`))[0]!.blocks;
      expect((await draft())[0]!.props.elements).toEqual([{ id: v1, key: 'color.primary', kind: 'color', name: 'PCS Navy', value: { hex: '#0F365C', role: 'Primary' } }]);
      // The app's resolver gives the same answer as the database's.
      const d0 = await loadDB(reader(tx));
      expect(resolveBlocks([block as never], d0.elements, 'pcs')).toEqual(await draft());

      // Editing the proposal re-resolves the draft.
      await rows(tx, `update public.brand_elements set value = '{"hex":"#0E3459","role":"Primary"}' where id = $1`, [v1]);
      expect((await draft())[0]!.props.elements[0]!.value.hex).toBe('#0E3459');

      // Once v1 is confirmed and then superseded by v2, the same block shows v2.
      for (const id of [v1]) {
        await rows(tx, `select public.attach_elements('pcs-p2', array[$1])`, [id]);
        await as(MIKE); await rows(tx, `select public.decide_review('pcs-p2', 'approved')`);
        await as(THOMAS); await rows(tx, `select public.confirm_elements(array[$1])`, [id]);
      }
      await rows(tx, `select public.publish_pages('pcs', array['pcs-type'])`);
      await as(MIKE); await rows(tx, `select public.decide_review('pcs-p2', 'open')`);
      await as(THOMAS);
      const v2 = await propose(tx, 'PCS Navy', '#123E6A');
      await rows(tx, `select public.attach_elements('pcs-p2', array[$1])`, [v2]);
      await as(MIKE); await rows(tx, `select public.decide_review('pcs-p2', 'approved')`);
      await as(THOMAS); await rows(tx, `select public.confirm_elements(array[$1])`, [v2]);
      expect((await draft())[0]!.props.elements.map((e) => [e.id, e.value.hex])).toEqual([[v2, '#123E6A']]);

      // The published version kept v1's value; the page now shows unpublished changes.
      const d = await loadDB(reader(tx));
      const page = d.pages.find((p) => p.id === 'pcs-type')!;
      expect((page.versions.at(-1)!.blocks[0]!.props.elements as { value: { hex: string } }[])[0]!.value.hex).toBe('#0E3459');
      expect(pageStatus(page)).toBe('changes');
    }));
});

describe('page files (storage)', () => {
  const put = (tx: Q, name: string) => refused(tx, `insert into storage.objects (bucket_id, name) values ('page-files', $1)`, [name]);
  const see = async (tx: Q, name: string) => (await rows(tx, `select name from storage.objects where bucket_id = 'page-files' and name = $1`, [name])).length > 0;
  const showIn = (tx: Q, page: string, path: string) =>
    rows(tx, `update public.page_drafts set blocks = blocks || jsonb_build_array(jsonb_build_object('id', 'bf', 'type', 'viewer', 'title', 'Proposal', 'sub', 'PDF', 'v', 1, 'props', jsonb_build_object('file', jsonb_build_object('path', $2::text, 'name', 'Proposal.pdf', 'type', 'application/pdf', 'size', 1)))) where page_id = $1`, [page, path]);

  it('the team uploads; a client can open a file only once the page’s published version shows it', () =>
    db.scenario(async (as, tx) => {
      const path = 'pcs/pcs-type/f1/Proposal.pdf';
      await as(ANNA);
      expect(await put(tx, path)).toMatch(/row-level security/);
      await as(THOMAS);
      expect(await put(tx, path)).toBeNull();
      expect(await see(tx, path)).toBe(true);
      await showIn(tx, 'pcs-type', path);

      await as(ANNA);
      expect(await see(tx, path)).toBe(false); // only in a draft
      await as(THOMAS);
      await rows(tx, `select public.publish_pages('pcs', array['pcs-type'])`);
      await as(ANNA);
      expect(await see(tx, path)).toBe(true);
      expect(await refused(tx, `delete from storage.objects where name = $1`, [path])).toBeNull();
      expect(await see(tx, path)).toBe(true); // her delete matched nothing
      await as(DANA);
      expect(await see(tx, path)).toBe(false); // another org's client

      // Swapped out of the live version: team-only again.
      await as(THOMAS);
      await rows(tx, `update public.page_drafts set blocks = '[]' where page_id = 'pcs-type'`);
      await rows(tx, `select public.publish_pages('pcs', array['pcs-type'])`);
      await as(ANNA);
      expect(await see(tx, path)).toBe(false);
    }));

  it('accepts PDFs, web pages and PNG images', () =>
    db.scenario(async (_as, tx) => {
      const [b] = await rows<{ allowed_mime_types: string[] }>(tx, `select allowed_mime_types from storage.buckets where id = 'page-files'`);
      expect(b!.allowed_mime_types).toEqual(['application/pdf', 'text/html', 'image/png']);
    }));

  it('internal pages’ files stay team-only, and names must point at a page of that project', () =>
    db.scenario(async (as, tx) => {
      await as(THOMAS);
      const path = 'pcs/pcs-type/f2/Plan.pdf';
      expect(await put(tx, path)).toBeNull();
      await showIn(tx, 'pcs-type', path);
      await rows(tx, `select public.publish_pages('pcs', array['pcs-type'])`);
      await rows(tx, `update public.pages set visibility = 'internal' where id = 'pcs-type'`);
      await as(ANNA);
      expect(await see(tx, path)).toBe(false);

      await as(THOMAS);
      expect(await put(tx, 'cc/pcs-type/f3/x.pdf')).toMatch(/row-level security/); // page from another project
      expect(await put(tx, 'pcs/pcs-type/x.pdf')).toMatch(/row-level security/); // no file id
      expect(await put(tx, 'pcs/nope/f4/x.pdf')).toMatch(/row-level security/);
      await as(DANA);
      expect(await put(tx, 'pcs/pcs-type/f5/x.pdf')).toMatch(/row-level security/);
    }));
});

describe('inline comments', () => {
  const ANCHOR = JSON.stringify({ blockId: 'b-readout', kind: 'text', quote: { exact: 'Twelve colors', prefix: '', suffix: ', four' }, start: 0 });
  const post = (tx: Q, id: string, author: string, opts: { thread?: string; anchor?: string; page?: string; vis?: string } = {}) =>
    refused(tx, `insert into public.comments (id, project_id, page_id, author_id, body, visibility, thread_id, anchor, version)
                 values ($1, 'pcs', $2, $3, 'Looks good', $4, $5, $6::jsonb, 3)`,
      [id, opts.page ?? 'pcs-color', author, opts.vis ?? 'client', opts.thread ?? null, opts.anchor ?? null]);

  it('clients start anchored threads with their own ids, and reply to them', () =>
    db.scenario(async (as, tx) => {
      await as(ANNA);
      expect(await post(tx, 'c-root', ANNA, { anchor: ANCHOR })).toBeNull();
      await as(MIKE);
      expect(await post(tx, 'c-reply', MIKE, { thread: 'c-root' })).toBeNull();
      const acts = await rows<{ text: string }>(tx, `select text from public.activity where project_id = 'pcs'`);
      expect(acts.map((a) => a.text)).toEqual(expect.arrayContaining(['Anna commented on Color', 'Dr. McDonald replied on Color']));
      await as(THOMAS);
      expect(await post(tx, 'c-team-reply', THOMAS, { thread: 'c-root' })).toBeNull();
      const got = await rows<{ id: string; anchor: { kind: string } | null; thread_id: string | null }>(tx,
        `select id, anchor, thread_id from public.comments where id like 'c-%' order by created_at, id`);
      expect(got.find((c) => c.id === 'c-root')!.anchor!.kind).toBe('text');
      expect(got.filter((c) => c.thread_id === 'c-root')).toHaveLength(2);
    }));

  it('keeps threads one level deep, on one page, with well-formed anchors', () =>
    db.scenario(async (as, tx) => {
      await as(ANNA);
      expect(await post(tx, 'c-root', ANNA)).toBeNull();
      expect(await post(tx, 'c-r1', ANNA, { thread: 'c-root' })).toBeNull();
      expect(await post(tx, 'c-r2', ANNA, { thread: 'c-r1' })).toMatch(/Reply to the thread/);
      expect(await post(tx, 'c-r3', ANNA, { thread: 'c-root', page: 'pcs-audit' })).toMatch(/foreign key/);
      expect(await post(tx, 'c-r4', ANNA, { thread: 'c-root', anchor: ANCHOR })).toMatch(/check constraint/);
      expect(await post(tx, 'c-bad', ANNA, { anchor: JSON.stringify({ blockId: 'b1', kind: 'pin', item: 'x', x: 2, y: 0.5 }) })).toMatch(/check constraint/);
      expect(await post(tx, 'c-bad2', ANNA, { anchor: JSON.stringify({ kind: 'block' }) })).toMatch(/check constraint/);
      await as(THOMAS);
      expect(await post(tx, 'n-root', THOMAS, { vis: 'team' })).toBeNull();
      // A client reply can't land in a team thread, even by naming it.
      await as(ANNA);
      expect(await post(tx, 'c-r5', ANNA, { thread: 'n-root' })).not.toBeNull();
    }));

  it('anyone who may post in a thread can resolve and reopen it; nobody else can', () =>
    db.scenario(async (as, tx) => {
      await as(ANNA);
      expect(await post(tx, 'c-root', ANNA, { anchor: ANCHOR })).toBeNull();
      expect(await refused(tx, `update public.comments set resolved_at = now() where id = 'c-root'`)).toMatch(/permission denied/);
      await as(MIKE);
      expect(await refused(tx, `select public.set_thread_resolved('c-root', true)`)).toBeNull();
      const [r] = await rows<{ resolved_by: string }>(tx, `select resolved_by from public.comments where id = 'c-root'`);
      expect(r!.resolved_by).toBe(MIKE);
      await as(THOMAS);
      expect(await refused(tx, `select public.set_thread_resolved('c-root', false)`)).toBeNull();
      await as(DANA);
      expect(await refused(tx, `select public.set_thread_resolved('c-root', true)`)).toMatch(/can’t resolve/);
      await as(ANNA);
      expect(await refused(tx, `select public.set_thread_resolved('n2', true)`)).toMatch(/can’t resolve/); // a team note
    }));

  it('deleting a thread’s first comment removes its replies; others’ comments stay put', () =>
    db.scenario(async (as, tx) => {
      await as(ANNA);
      expect(await post(tx, 'c-root', ANNA)).toBeNull();
      await as(MIKE);
      expect(await post(tx, 'c-reply', MIKE, { thread: 'c-root' })).toBeNull();
      await as(ANNA);
      await tx.query(`delete from public.comments where id = 'c-reply'`); // not hers: RLS hides it from the delete
      await as('postgres');
      expect(await rows(tx, `select id from public.comments where id = 'c-reply'`)).toHaveLength(1);
      await as(ANNA);
      await tx.query(`delete from public.comments where id = 'c-root'`);
      await as('postgres');
      expect(await rows(tx, `select id from public.comments where id in ('c-root', 'c-reply')`)).toHaveLength(0);
    }));
});

describe('marketing site content (migration 20261218…)', () => {
  type Live = { n: number; settings: { contact: { email: string } }; pages: { id: string; slug: string; title: string; sections: { id: string; type: string; props: Record<string, unknown> }[] }[] };
  const live = async (tx: Q) => (await rows<{ site_live: Live | null }>(tx, 'select public.site_live()'))[0]!.site_live;
  const publish = async (tx: Q) => (await rows<{ n: number | null }>(tx, 'select public.publish_site() as n'))[0]!.n;
  const retitle = (tx: Q, slug: string, title: string) => rows(tx, 'update public.site_pages set title = $2 where slug = $1 returning id', [slug, title]);

  it('starts from the site seed, published as release 1, which reads back through the section registry', () =>
    db.scenario(async (as, tx) => {
      await as(null);
      const site = (await live(tx))!;
      expect(site.n).toBe(1);
      expect(site.pages.map((p) => p.slug)).toEqual(SEED.pages.map((p) => p.slug));
      expect(site.pages[0]!.id).toBe('home');
      expect(site.settings.contact.email).toBe(SEED.settings.contact.email);
      for (const p of site.pages) for (const sec of p.sections) expect(readSection(sec)).not.toBeNull();
      // Running the content script again changes nothing.
      await as('postgres');
      const { siteSql } = await import('./site');
      await tx.exec(siteSql({ ...SEED, pages: SEED.pages.slice(0, 1) }));
      expect((await rows(tx, 'select id from public.site_pages')).length).toBe(SEED.pages.length);
      expect((await rows(tx, 'select n from public.site_releases')).length).toBe(1);
    }));

  it('visitors and clients read only the live site; drafts, history and writes are studio-only', () =>
    db.scenario(async (as, tx) => {
      for (const who of [null, ANNA, DANA]) {
        await as(who);
        expect((await live(tx))!.n).toBe(1);
        for (const t of ['site_pages', 'site_settings', 'site_releases']) {
          const r = await refused(tx, `select * from public.${t}`);
          if (who === null) expect(r).toMatch(/permission denied/);
          else expect(await rows(tx, `select * from public.${t}`)).toEqual([]);
        }
        expect(await refused(tx, `insert into public.site_pages (slug, title) values ('x', 'X')`)).toMatch(/permission denied|row-level security/);
        expect(await refused(tx, 'select public.publish_site()')).toMatch(/permission denied|Only owners and editors/);
        expect(await refused(tx, 'select public.site_draft()')).toMatch(/permission denied|Only the studio/);
        expect(await refused(tx, 'select public.restore_site(1)')).toMatch(/permission denied|Only owners and editors/);
        expect(await refused(tx, 'select public.discard_site_draft()')).toMatch(/permission denied|Only the studio/);
      }
      await as(ANNA);
      expect(await retitle(tx, '', 'Hacked')).toEqual([]);
      expect(await rows(tx, 'update public.site_settings set settings = \'{}\' returning id')).toEqual([]);
      expect(await refused(tx, `insert into public.site_releases (n, content) values (9, '{}')`)).toMatch(/permission denied/);
    }));

  it('editors change drafts without touching the live site until they publish', () =>
    db.scenario(async (as, tx) => {
      await as(JORDAN);
      expect(await retitle(tx, 'brand', 'Our brand')).toHaveLength(1);
      expect(await refused(tx, `insert into public.site_pages (slug, title, sections, ord) values ('services', 'Services', '[{"id":"s1","type":"page-title","props":{}}]', 20)`)).toBeNull();
      const [p] = await rows<{ updated_by: string }>(tx, `select updated_by from public.site_pages where slug = 'services'`);
      expect(p!.updated_by).toBe(JORDAN);
      const draft = (await rows<{ d: Live }>(tx, 'select public.site_draft() as d'))[0]!.d;
      expect(draft.pages.at(-1)!.slug).toBe('services');

      await as(null);
      expect((await live(tx))!.pages.find((x) => x.slug === 'brand')!.title).toBe(SEED.pages.find((x) => x.slug === 'brand')!.title);
      expect((await live(tx))!.pages.some((x) => x.slug === 'services')).toBe(false);

      await as(JORDAN);
      expect(await publish(tx)).toBe(2);
      expect(await publish(tx)).toBeNull(); // nothing changed since
      await as(null);
      const site = (await live(tx))!;
      expect(site.n).toBe(2);
      expect(site.pages.find((x) => x.slug === 'brand')!.title).toBe('Our brand');
      expect(site.pages.at(-1)!.slug).toBe('services');
      await as(THOMAS);
      const [rel] = await rows<{ published_by: string }>(tx, 'select published_by from public.site_releases where n = 2');
      expect(rel!.published_by).toBe(JORDAN);
      expect((await rows(tx, `select * from public.audit_log where action = 'site.publish' and target = '2'`))).toHaveLength(1);
    }));

  it('keeps slugs unique and well formed, sections well shaped, and a home page to publish', () =>
    db.scenario(async (as, tx) => {
      await as(THOMAS);
      const add = (slug: string, sections = '[]') =>
        refused(tx, 'insert into public.site_pages (slug, title, sections) values ($1, $2, $3::jsonb)', [slug, 'T', sections]);
      for (const ok of ['about', 'work/new-thing']) {
        expect(SLUG.test(ok)).toBe(true);
        expect(await add(ok)).toBeNull();
      }
      for (const bad of ['About', '/about', 'about/', 'a--b', 'a b', 'work//x']) {
        expect(SLUG.test(bad)).toBe(false);
        expect(await add(bad)).toMatch(/check constraint/);
      }
      expect(await add('work')).toMatch(/duplicate key/);
      for (const bad of ['{}', '[1]', '[{"type":"hero"}]', '[{"id":"a","type":"hero","props":[]}]', '[{"id":"a","type":"hero","v":"2"}]']) {
        expect(await add('fresh', bad)).toMatch(/check constraint/);
      }
      expect(await refused(tx, `update public.site_pages set title = '' where slug = 'work'`)).toMatch(/check constraint/);
      expect(await refused(tx, `update public.site_pages set id = 'x' where slug = 'work'`)).toMatch(/permission denied/);

      await rows(tx, `update public.site_pages set slug = 'old-home' where slug = ''`);
      expect(await refused(tx, 'select public.publish_site()')).toMatch(/needs a home page/);
    }));

  it('restoring republishes an old release as the next one and makes it the draft; discarding resets the draft', () =>
    db.scenario(async (as, tx) => {
      await as(THOMAS);
      await retitle(tx, 'brand', 'Brand v2');
      await rows(tx, `delete from public.site_pages where slug = 'work/fbcs'`);
      expect(await publish(tx)).toBe(2);

      await retitle(tx, 'brand', 'Unpublished');
      await rows(tx, 'select public.discard_site_draft()');
      expect((await rows<{ title: string }>(tx, `select title from public.site_pages where slug = 'brand'`))[0]!.title).toBe('Brand v2');

      expect((await rows<{ n: number }>(tx, 'select public.restore_site(1) as n'))[0]!.n).toBe(3);
      expect(await refused(tx, 'select public.restore_site(9)')).toMatch(/No site release 9/);
      const slugs = (await rows<{ slug: string }>(tx, 'select slug from public.site_pages order by ord')).map((r) => r.slug);
      expect(slugs).toEqual(SEED.pages.map((p) => p.slug));
      expect(await publish(tx)).toBeNull(); // the draft is the restored release
      await as(null);
      const site = (await live(tx))!;
      expect(site.n).toBe(3);
      expect(site.pages.find((x) => x.slug === 'brand')!.title).toBe(SEED.pages.find((x) => x.slug === 'brand')!.title);
      await as(THOMAS);
      expect((await rows<{ note: string }>(tx, 'select note from public.site_releases where n = 3'))[0]!.note).toBe('Restored release 1');
      expect((await rows<{ n: number }>(tx, 'select n from public.site_releases order by n')).map((r) => r.n)).toEqual([1, 2, 3]);
    }));
});
