// Tries to read what a client must never see, with a client "token" (the client user).
import { describe, expect, it } from 'vitest';
import {
  AccessDenied, addComment, addBlock, cleanDomains, clientComments, createProject, clientPages, clientReviews, decideReview,
  pageStatus, publish, republish, seed, setBlockFile, setVisibility,
  addElementBlock, attachElements, clientElements, confirmElements, deleteElement, designTokens, proposeElement,
  deleteComment, setThreadResolved, arrangePages, renameGroup, pagesOf, editBlock, blockChange,
  inviteToStudio, withdrawStudioInvite, setStudioRole, removeFromStudio, studioTeam,
  setProjectArchived, deleteProject, projectFiles, logTime,
  clientWelcome, setWelcome, finishOnboarding,
} from './index';

const db0 = seed();
const user = (id: string) => db0.users.find((u) => u.id === id)!;
const anna = user('ar'), dana = user('dr'), advisors = user('ag');
const NOW = '2026-12-02T10:00:00.000Z';
const page = (db: ReturnType<typeof seed>, id: string) => db.pages.find((p) => p.id === id)!;

describe('derived page status (spec §4)', () => {
  it('matches the Studio design', () => {
    const s = (id: string) => pageStatus(page(db0, id));
    expect(s('pcs-overview')).toBe('published');
    expect(s('pcs-color')).toBe('changes');
    expect(s('pcs-type')).toBe('draft');
    expect(s('pcs-athletics')).toBe('internal');
  });
});

describe('client reads (RLS stand-in)', () => {
  it('hides drafts and internal pages from the nav', () => {
    const slugs = clientPages(db0, anna, 'pcs').map((p) => p.slug);
    expect(slugs).toContain('color');
    expect(slugs).not.toContain('type');
    expect(slugs).not.toContain('logo');
    expect(slugs).not.toContain('athletics');
  });

  it('serves the last published version, never unpublished edits', () => {
    const color = clientPages(db0, anna, 'pcs').find((p) => p.slug === 'color')!;
    const draft = page(db0, 'pcs-color').draft.blocks;
    expect(color.version).toBe(2);
    expect(JSON.stringify(color.blocks)).not.toBe(JSON.stringify(draft));
    // The draft readout carries revision 2; the client still gets the published one.
    expect(color.blocks.find((b) => b.type === 'readout')!.props.revision).toBeUndefined();
    expect(draft.find((b) => b.type === 'readout')!.props.revision).toBe(2);
  });

  it('denies projects the client is not a member of', () => {
    expect(() => clientPages(db0, dana, 'pcs')).toThrow(AccessDenied);
    expect(() => clientReviews(db0, dana, 'pcs')).toThrow(AccessDenied);
  });

  it('never returns team notes, even when asked for that page by id', () => {
    const notes = clientComments(db0, anna, 'pcs', 'pcs-color');
    expect(notes.every((c) => c.visibility === 'client')).toBe(true);
    expect(clientComments(db0, anna, 'pcs', 'pcs-athletics')).toEqual([]);
  });

  it('does not let a client write a team note', () => {
    expect(() => addComment(db0, { projectId: 'pcs', pageId: 'pcs-color', authorId: 'ar', body: 'x', visibility: 'team', now: NOW })).toThrow(AccessDenied);
  });

  it('does not let clients edit or publish', () => {
    expect(() => addBlock(db0, 'pcs-color', 'text', 'ar', NOW)).toThrow(AccessDenied);
    expect(() => publish(db0, { projectId: 'pcs', pageIds: ['pcs-type'], note: '', notify: false, by: 'ar', now: NOW })).toThrow(AccessDenied);
  });

  it('only lets approvers decide reviews', () => {
    expect(() => decideReview(db0, 'pcs-p1', 'approved', 'ag', NOW)).toThrow(); // viewer, other project
    const db = decideReview(db0, 'pcs-p1', 'approved', 'mm', NOW);
    expect(db.reviews.find((r) => r.id === 'pcs-p1')!.status).toBe('approved');
    expect(() => decideReview(db0, 'zap-x', 'approved', advisors.id, NOW)).toThrow();
  });

  it('hides a page again the moment it is switched to internal', () => {
    const db = setVisibility(db0, 'pcs-story', 'internal', 'th');
    expect(clientPages(db, anna, 'pcs').map((p) => p.slug)).not.toContain('story');
  });
});

describe('publish flow (spec §5)', () => {
  it('snapshots the draft into v n+1 and the client sees it', () => {
    const db = publish(db0, { projectId: 'pcs', pageIds: ['pcs-color', 'pcs-type'], note: 'Round 2', notify: true, by: 'th', now: NOW });
    expect(pageStatus(page(db, 'pcs-color'))).toBe('published');
    expect(page(db, 'pcs-color').versions.at(-1)!.n).toBe(3);
    const slugs = clientPages(db, anna, 'pcs').map((p) => p.slug);
    expect(slugs).toContain('type');
    expect(db.releases.at(-1)!.notifiedUsers.sort()).toEqual(['ar', 'mm']);
    // Color has "Request client approval" on, so it lands in the client's Reviews.
    expect(clientReviews(db, anna, 'pcs').filter((r) => r.pageId === 'pcs-color' && r.version === 3)).toHaveLength(1);
    // The palette exploration gives the review card one blue + gold per direction.
    const review = clientReviews(db, anna, 'pcs').find((r) => r.pageId === 'pcs-color' && r.version === 3)!;
    expect(review.preview.swatches).toEqual(['#0F365C', '#D4B038', '#14284B', '#D6B565', '#1F57A5', '#F7C948', '#0C1D33', '#EFA521', '#2C4A66', '#D2B36A']);
  });

  it('never publishes internal pages', () => {
    const db = publish(db0, { projectId: 'pcs', pageIds: ['pcs-athletics'], note: '', notify: false, by: 'th', now: NOW });
    expect(page(db, 'pcs-athletics').versions).toHaveLength(0);
  });

  it('rolls back by republishing an old version as a new one', () => {
    const db = republish(db0, 'pcs-overview', 2, 'th', NOW);
    const p = page(db, 'pcs-overview');
    expect(p.versions.map((v) => v.n)).toEqual([1, 2, 3, 4, 5]);
    expect(p.versions[1]).toEqual(page(db0, 'pcs-overview').versions[1]); // old versions untouched
  });
});

describe('activity lines', () => {
  it('names people the way the design does', () => {
    const db = addComment(db0, { projectId: 'pcs', pageId: 'pcs-color', authorId: 'mm', body: 'Looks good', visibility: 'client', now: NOW });
    expect(db.activity.at(-1)!.text).toBe('Dr. McDonald commented on Color');
  });
});

describe('editing blocks in place (Studio draft view)', () => {
  const tl = page(db0, 'pcs-timeline'), blk = tl.draft.blocks.find((b) => b.type === 'timeline')!;
  const items = blk.props.items as [string, string, string, number][];

  it('edits the draft only; the client keeps the published version until publish', () => {
    const next = [[...items[0]!.slice(0, 3), 2], ...items.slice(1)].map((x, i) => (i === 0 ? ['Kickoff, revised', ...x.slice(1)] : x));
    const db = editBlock(db0, tl.id, blk.id, { title: 'Roadmap', props: { items: next } }, 'js', NOW);
    const b = page(db, tl.id).draft.blocks.find((x) => x.id === blk.id)!;
    expect(b).toMatchObject({ title: 'Roadmap', v: 1, sub: `${items.length} milestones` });
    expect((b.props.items as string[][])[0]![0]).toBe('Kickoff, revised');
    expect(blockChange(page(db, tl.id), b)).toBe('edited');
    expect(pageStatus(page(db, tl.id))).toBe('changes');
    const shown = clientPages(db, anna, 'pcs').find((p) => p.id === tl.id)!;
    expect(shown.blocks.find((x) => x.id === blk.id)!.title).toBe(blk.title);
  });

  it('refuses props the block schema rejects, blank titles, and clients', () => {
    expect(() => editBlock(db0, tl.id, blk.id, { props: { items: [['a', 'b', 'c', 7]] } }, 'th', NOW)).toThrow(/Timeline/);
    expect(page(editBlock(db0, tl.id, blk.id, { title: '   ' }, 'th', NOW), tl.id).draft.blocks.find((x) => x.id === blk.id)!.title).toBe(blk.title);
    expect(() => editBlock(db0, tl.id, blk.id, { title: 'X' }, 'ar', NOW)).toThrow(AccessDenied);
  });
});

describe('studio team (demo store)', () => {
  const roles = (db: ReturnType<typeof seed>) => Object.fromEntries(studioTeam(db).map((t) => [t.user.id, t.role]));

  it('lists Owners and Editors; only owners invite, and never twice or someone already in', () => {
    expect(roles(db0)).toEqual({ th: 'Owner', js: 'Editor' });
    const db = inviteToStudio(db0, '  New.Designer@NineAcre.co ', 'Editor', 'th', NOW);
    expect(db.studioInvites).toMatchObject([{ email: 'new.designer@nineacre.co', role: 'Editor', invitedBy: 'th' }]);
    expect(() => inviteToStudio(db, 'new.designer@nineacre.co', 'Owner', 'th', NOW)).toThrow(/already been invited/);
    expect(() => inviteToStudio(db0, user('js').email, 'Owner', 'th', NOW)).toThrow(/already in the studio/);
    expect(() => inviteToStudio(db0, 'nope', 'Editor', 'th', NOW)).toThrow(/email/);
    expect(() => inviteToStudio(db0, 'x@nineacre.co', 'Editor', 'js', NOW)).toThrow(AccessDenied);
    expect(() => inviteToStudio(db0, 'x@nineacre.co', 'Editor', 'ar', NOW)).toThrow(AccessDenied);
    expect(withdrawStudioInvite(db, db.studioInvites[0]!.id, 'th').studioInvites).toEqual([]);
  });

  it('owners change roles and remove people, never the last owner', () => {
    expect(() => setStudioRole(db0, 'th', 'Editor', 'th')).toThrow(/at least one owner/);
    expect(() => removeFromStudio(db0, 'th', 'th')).toThrow(/at least one owner/);
    expect(() => setStudioRole(db0, 'th', 'Editor', 'js')).toThrow(AccessDenied);
    const two = setStudioRole(db0, 'js', 'Owner', 'th');
    expect(roles(two)).toEqual({ th: 'Owner', js: 'Owner' });
    const out = removeFromStudio(two, 'th', 'js');
    expect(roles(out)).toEqual({ js: 'Owner' });
    expect(user('th').kind).toBe('studio');
    expect(out.users.find((u) => u.id === 'th')!.kind).toBe('client');
    expect(() => removeFromStudio(out, 'js', 'th')).toThrow(AccessDenied); // no longer studio
  });
});

describe('archiving and deleting projects (demo store)', () => {
  it('archived projects stay readable but refuse every write until unarchived; owners only', () => {
    expect(() => setProjectArchived(db0, 'pcs', true, 'js', NOW)).toThrow(AccessDenied);
    const db = setProjectArchived(db0, 'pcs', true, 'th', NOW);
    expect(db.projects.find((p) => p.id === 'pcs')!.archivedAt).toBe(NOW);
    expect(clientPages(db, anna, 'pcs').length).toBe(clientPages(db0, anna, 'pcs').length);
    const t = page(db, 'pcs-timeline');
    expect(() => editBlock(db, t.id, t.draft.blocks[0]!.id, { title: 'X' }, 'th', NOW)).toThrow(/archived/);
    expect(() => publish(db, { projectId: 'pcs', pageIds: ['pcs-type'], note: '', notify: false, by: 'th', now: NOW })).toThrow(/archived/);
    expect(() => addComment(db, { projectId: 'pcs', pageId: t.id, authorId: 'ar', body: 'hi', visibility: 'client', now: NOW })).toThrow(/archived/);
    expect(() => logTime(db, { projectId: 'pcs', userId: 'th', date: '2026-12-06', hours: 1, category: 'Design', pageId: '', desc: '' })).toThrow(/archived/);
    const back = setProjectArchived(db, 'pcs', false, 'th', NOW);
    expect(back.projects.find((p) => p.id === 'pcs')!.archivedAt).toBeUndefined();
    expect(() => editBlock(back, t.id, t.draft.blocks[0]!.id, { title: 'X' }, 'th', NOW)).not.toThrow();
  });

  it('deletes only archived projects, with everything in them', () => {
    expect(() => deleteProject(db0, 'pcs', 'th')).toThrow(/Archive the project/);
    const archived = setProjectArchived(db0, 'pcs', true, 'th', NOW);
    expect(() => deleteProject(archived, 'pcs', 'js')).toThrow(AccessDenied);
    const db = deleteProject(archived, 'pcs', 'th');
    expect(db.projects.some((p) => p.id === 'pcs')).toBe(false);
    for (const k of ['pages', 'reviews', 'comments', 'activity', 'time'] as const) expect(db[k].some((x) => x.projectId === 'pcs')).toBe(false);
    expect(db.pages.length).toBeGreaterThan(0); // other projects untouched
    const withFile = setBlockFile(db0, 'pcs-timeline', page(db0, 'pcs-timeline').draft.blocks[0]!.id, { path: 'pcs/pcs-timeline/f1/deck.pdf', name: 'deck.pdf', type: 'application/pdf', size: 1 }, 'th', NOW);
    expect(projectFiles(withFile, 'pcs')).toEqual([]); // not a viewer block: setBlockFile ignores it
  });
});

describe('portal welcome (demo store)', () => {
  it('shows the studio note to client members until they finish; studio people never get it', () => {
    expect(clientWelcome(db0, anna, 'pcs')).toEqual({ note: '', from: undefined, onboarded: false });
    expect(clientWelcome(db0, user('th'), 'pcs')).toBeNull();
    expect(() => setWelcome(db0, 'pcs', 'Hi', 'th', 'ar')).toThrow(AccessDenied); // client admin
    expect(() => setWelcome(db0, 'pcs', 'Hi', 'ar', 'th')).toThrow(/Nine Acre/); // signer must be studio on the team
    expect(() => setWelcome(db0, 'pcs', 'x'.repeat(1201), 'th', 'th')).toThrow(/1200/);
    const db = setWelcome(db0, 'pcs', '  Hi Anna — glad you are here.  ', 'th', 'js');
    expect(clientWelcome(db, anna, 'pcs')).toMatchObject({ note: 'Hi Anna — glad you are here.', from: { id: 'th' }, onboarded: false });
    const done = finishOnboarding(db, 'pcs', 'ar', NOW);
    expect(clientWelcome(done, anna, 'pcs')!.onboarded).toBe(true);
    expect(clientWelcome(done, user('mm'), 'pcs')!.onboarded).toBe(false); // per person
    expect(finishOnboarding(done, 'pcs', 'ar', '2027-01-01T00:00:00.000Z')).toBe(done); // first time stands
    expect(() => clientWelcome(db0, dana, 'pcs')).toThrow(AccessDenied); // not her project
    const archived = setProjectArchived(db0, 'pcs', true, 'th', NOW);
    expect(clientWelcome(archived, anna, 'pcs')).toBeNull();
    expect(finishOnboarding(archived, 'pcs', 'ar', NOW)).toBe(archived);
    expect(() => setWelcome(archived, 'pcs', 'Hi', 'th', 'th')).toThrow(/archived/);
  });
});

describe('creating projects', () => {
  const input = { id: 'Acme Rebrand', name: 'Acme Rebrand', short: 'Acme', engagement: 'Brand Identity & Strategy', accent: '#44799A',
    org: { create: { id: 'acme-org', name: 'Acme Inc.', emailDomains: cleanDomains('@Acme.com, acme.co.uk junk') } } };

  it('makes the project, its org and an Overview page; owners only', () => {
    const { db, projectId } = createProject(db0, input, 'th', NOW);
    expect(projectId).toBe('acme-rebrand');
    expect(db.orgs.find((o) => o.id === 'acme-org')!.emailDomains).toEqual(['acme.com', 'acme.co.uk']);
    expect(db.projects.find((p) => p.id === projectId)).toMatchObject({ kind: 'Client', orgId: 'acme-org', mono: 'AC' });
    expect(pageStatus(page(db, 'acme-rebrand-overview'))).toBe('draft');
    // Brand engagement → the Brand template's pages, all drafts.
    expect(db.pages.filter((p) => p.projectId === projectId).map((p) => p.slug))
      .toEqual(['overview', 'reviews', 'timeline', 'audit', 'story', 'color', 'type', 'logo', 'files']);
    const blank = createProject(db0, { ...input, template: 'blank' }, 'th', NOW).db;
    expect(blank.pages.filter((p) => p.projectId === projectId).map((p) => p.slug)).toEqual(['overview']);
    expect(() => createProject(db0, { ...input, template: 'nope' }, 'th', NOW)).toThrow(/No such template/);
    expect(() => createProject(db0, input, 'js', NOW)).toThrow(AccessDenied); // editor
    expect(() => createProject(db0, input, 'ar', NOW)).toThrow(AccessDenied); // client
    expect(() => createProject(db0, { ...input, id: 'pcs' }, 'th', NOW)).toThrow(/already exists/);
  });
});

describe('Studio nav: arranging pages and renaming sections', () => {
  const order = (db: ReturnType<typeof seed>) => pagesOf(db, 'pcs').map((p) => `${p.group}/${p.slug}`);

  it('reorders pages, moves them between sections, and the client nav follows', () => {
    const ps = pagesOf(db0, 'pcs'), files = ps.find((p) => p.slug === 'files')!;
    const arrangement = [{ id: files.id, group: ps[0]!.group }, ...ps.filter((p) => p !== files).map((p) => ({ id: p.id, group: p.group }))];
    const db = arrangePages(db0, 'pcs', arrangement, 'th');
    expect(order(db)[0]).toBe(`${ps[0]!.group}/files`);
    expect(pagesOf(db, 'pcs').map((p) => p.order)).toEqual(ps.map((_, i) => i + 1));
    expect(clientPages(db, anna, 'pcs')[0]!.slug).toBe('files');
    expect(() => arrangePages(db0, 'pcs', arrangement.slice(1), 'th')).toThrow(/every page/);
    expect(() => arrangePages(db0, 'pcs', arrangement, 'ar')).toThrow(AccessDenied);
  });

  it('renames a section on all of its pages, never into an existing one', () => {
    const ps = pagesOf(db0, 'pcs'), [a, b] = [...new Set(ps.map((p) => p.group))] as [string, string];
    const db = renameGroup(db0, 'pcs', a, '  Getting started ', 'th');
    expect(pagesOf(db, 'pcs').filter((p) => p.group === 'Getting started').length).toBe(ps.filter((p) => p.group === a).length);
    expect(pagesOf(db, 'pcs').some((p) => p.group === a)).toBe(false);
    expect(renameGroup(db0, 'pcs', a, '  ', 'th')).toBe(db0);
    expect(() => renameGroup(db0, 'pcs', a, b, 'th')).toThrow(/already a section/);
    expect(() => renameGroup(db0, 'pcs', a, 'X', 'ar')).toThrow(AccessDenied);
  });
});

describe('brand elements (demo store)', () => {
  it('only confirmed elements reach clients; confirming needs approval and supersedes by key', () => {
    let d = db0;
    const propose = (name: string, hex: string) => {
      const r = proposeElement(d, { projectId: 'pcs', kind: 'color', name: 'PCS Navy', value: { hex, role: 'Primary' } }, 'th', NOW);
      d = r.db;
      return r.id;
    };
    const through = (id: string) => {
      d = attachElements(d, 'pcs-p2', [id], 'js');
      d = decideReview(d, 'pcs-p2', 'approved', 'mm', NOW);
      d = confirmElements(d, [id], 'th', NOW);
      d = decideReview(d, 'pcs-p2', 'open', 'mm', NOW);
    };
    const v1 = propose('PCS Navy', '#0F365C');
    expect(() => proposeElement(d, { projectId: 'pcs', kind: 'color', name: 'X', value: { hex: '#000' } }, 'th', NOW)).toThrow(/hex/);
    expect(() => proposeElement(d, { projectId: 'pcs', kind: 'color', name: 'X', value: { hex: '#000000' } }, 'ar', NOW)).toThrow(AccessDenied);
    expect(clientElements(d, anna, 'pcs')).toEqual([]);
    expect(() => confirmElements(d, [v1], 'th', NOW)).toThrow(/approved/);

    d = addElementBlock(d, 'pcs-type', [v1], 'th', NOW);
    through(v1);
    expect(clientElements(d, anna, 'pcs').map((e) => e.value.hex)).toEqual(['#0F365C']);
    const v2 = propose('PCS Navy', '#123E6A');
    through(v2);
    expect(d.elements.map((e) => [e.id, e.status])).toEqual([[v1, 'superseded'], [v2, 'confirmed']]);
    expect(clientElements(d, anna, 'pcs').map((e) => e.id)).toEqual([v2]);
    // The palette block follows what's confirmed for its key.
    const pal = page(d, 'pcs-type').draft.blocks.at(-1)!;
    expect((pal.props.elements as { id: string }[]).map((e) => e.id)).toEqual([v2]);
    expect(designTokens(d.elements, 'pcs')).toEqual({
      json: '{\n  "color": {\n    "pcs-navy": {\n      "$type": "color",\n      "$value": "#123E6A",\n      "$description": "Primary"\n    }\n  }\n}\n',
      css: ':root {\n  --color-pcs-navy: #123E6A;\n}\n',
    });
  });

  it('changes requested returns elements to proposed', () => {
    let { db: d, id } = proposeElement(db0, { projectId: 'pcs', kind: 'color', name: 'Gold', value: { hex: '#D4B038' } }, 'th', NOW);
    d = attachElements(d, 'pcs-p2', [id], 'th');
    expect(() => attachElements(d, 'pcs-p2', [id], 'th')).toThrow(/proposed/);
    d = decideReview(d, 'pcs-p2', 'changes', 'mm', NOW);
    expect(d.elements[0]).toMatchObject({ status: 'proposed', reviewId: undefined });
    expect(deleteElement(d, id, 'th').elements).toEqual([]);
  });
});

describe('page files (demo store)', () => {
  const file = { path: 'pcs/pcs-type/f1/PCS Proposal.pdf', name: 'PCS Proposal.pdf', type: 'application/pdf' as const, size: 449657 };
  it('the team puts a file in a File viewer block; clients get it once that draft is published', () => {
    let db = addBlock(db0, 'pcs-type', 'viewer', 'th', NOW);
    const b = page(db, 'pcs-type').draft.blocks.at(-1)!;
    expect(b.props).toEqual({ file: null });
    expect(() => setBlockFile(db, 'pcs-type', b.id, file, 'ar', NOW)).toThrow(AccessDenied);
    db = setBlockFile(db, 'pcs-type', b.id, file, 'th', NOW);
    const set = page(db, 'pcs-type').draft.blocks.at(-1)!;
    expect([set.title, set.sub, set.props.file]).toEqual(['PCS Proposal', 'PDF · 439 KB', file]);
    expect(clientPages(db, anna, 'pcs').some((p) => p.blocks.some((x) => x.type === 'viewer'))).toBe(false);
    db = publish(db, { projectId: 'pcs', pageIds: ['pcs-type'], note: '', notify: false, by: 'th', now: NOW });
    const shown = clientPages(db, anna, 'pcs').find((p) => p.id === 'pcs-type')!.blocks.find((x) => x.type === 'viewer')!;
    expect(shown.props.file).toEqual(file);
  });
});

describe('inline comment threads (demo store)', () => {
  const mike = user('mm');
  const anchor = { blockId: 'b1', kind: 'pin' as const, item: 'Primary lockup', x: 0.4, y: 0.6 };
  const start = () => {
    const d = addComment(db0, { projectId: 'pcs', pageId: 'pcs-color', authorId: 'ar', body: 'Can the gold go warmer?', visibility: 'client', now: NOW, anchor, version: 3 });
    return { d, root: d.comments.at(-1)! };
  };

  it('starts anchored threads, takes replies, and shows both to the client', () => {
    const { d, root } = start();
    expect(root).toMatchObject({ anchor, version: 3 });
    const d2 = addComment(d, { projectId: 'pcs', pageId: 'pcs-color', authorId: 'mm', body: 'Agreed', visibility: 'client', now: NOW, threadId: root.id, anchor });
    const reply = d2.comments.at(-1)!;
    expect(reply.threadId).toBe(root.id);
    expect(reply.anchor).toBeUndefined();
    expect(d2.activity.at(-1)!.text).toBe('Dr. McDonald replied on Color');
    expect(clientComments(d2, anna, 'pcs', 'pcs-color').map((c) => c.id)).toEqual(expect.arrayContaining([root.id, reply.id]));
    expect(() => addComment(d2, { projectId: 'pcs', pageId: 'pcs-color', authorId: 'ar', body: 'x', visibility: 'client', now: NOW, threadId: reply.id })).toThrow(/Reply to the thread/);
  });

  it('lets anyone in the thread resolve and reopen; only authors delete', () => {
    const { d, root } = start();
    const resolved = setThreadResolved(d, root.id, true, mike.id, NOW);
    expect(resolved.comments.find((c) => c.id === root.id)).toMatchObject({ resolvedAt: NOW, resolvedBy: 'mm' });
    expect(setThreadResolved(resolved, root.id, false, 'ar', NOW).comments.find((c) => c.id === root.id)!.resolvedAt).toBeUndefined();
    expect(() => setThreadResolved(d, root.id, true, dana.id, NOW)).toThrow();
    expect(() => deleteComment(d, root.id, 'mm')).toThrow(/your own/);
    expect(deleteComment(d, root.id, 'ar').comments.some((c) => c.id === root.id)).toBe(false);
  });
});
