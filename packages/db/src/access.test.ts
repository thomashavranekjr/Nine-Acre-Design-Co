// Tries to read what a client must never see, with a client "token" (the client user).
import { describe, expect, it } from 'vitest';
import {
  AccessDenied, addComment, addBlock, cleanDomains, clientComments, createProject, clientPages, clientReviews, decideReview,
  pageStatus, publish, republish, seed, setVisibility,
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
