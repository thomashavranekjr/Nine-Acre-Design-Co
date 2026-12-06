'use client';
import Link from 'next/link';
import { Suspense, use } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { addPage, arrangePages, pagesOf, renameGroup, renamePage } from '@nineacre/db';
import { RequireUser } from '@/components/auth';
import { useWidth } from '@/lib/hooks';
import { ProjectEditor, type Mode } from '@/components/studio/ProjectEditor';
import { StudioShell } from '@/components/studio/Shell';
import { Toast } from '@/components/ui';
import { act, now, signOut, useDB } from '@/lib/store';
import * as ops from '@/lib/ops';

export default function StudioProject({ params }: { params: Promise<{ project: string }> }) {
  const { project } = use(params);
  return <Suspense><Editor projectId={project} /></Suspense>;
}

function Editor({ projectId }: { projectId: string }) {
  const db = useDB();
  const router = useRouter();
  const q = useSearchParams();
  const vw = useWidth();
  const wide = vw >= 980, xl = vw >= 1240;
  const project = db.projects.find((p) => p.id === projectId);
  const pages = pagesOf(db, projectId);
  const page = pages.find((p) => p.slug === q.get('page')) ?? pages[0];
  const mode = (['edit', 'preview', 'time'].includes(q.get('mode') ?? '') ? q.get('mode') : 'edit') as Mode;
  const go = (slug: string, m: Mode = mode === 'time' ? 'edit' : mode) =>
    router.replace(`/studio/${projectId}?page=${slug}${m === 'edit' ? '' : `&mode=${m}`}`, { scroll: false });

  return (
    <RequireUser kind="studio">
      {(user) =>
        !project || !page ? (
          <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-surface"><h1 className="font-display-72 text-3xl">Project not found.</h1><Link href="/studio">All projects</Link></main>
        ) : (
          <>
            <StudioShell
              db={db} user={user} project={project} currentPageId={mode === 'time' ? undefined : page.id} wide={wide}
              onPage={(slug) => go(slug)}
              onAddPage={(group) => {
                let id = '';
                act((d) => { const r = addPage(d, projectId, group, user.id, now()); id = r.pageId; return r.db; }, `Draft page added to ${group}`, (sb, next, prev) => ops.addPage(id)(sb, next, prev));
                if (id) go(id, 'edit');
              }}
              onArrange={(a) => act((d) => arrangePages(d, projectId, a, user.id), undefined, ops.savePageOrder(projectId))}
              onRenamePage={(id, label) => act((d) => renamePage(d, id, label, user.id, now()), 'Page renamed', ops.savePage(id))}
              onRenameGroup={(from, to) => act((d) => renameGroup(d, projectId, from, to, user.id), 'Section renamed', ops.savePageOrder(projectId))}
              onSignOut={() => { signOut(); router.push('/login'); }}
            >
              <ProjectEditor db={db} user={user} project={project} page={page} mode={mode} setMode={(m) => go(page.slug, m)} goPage={(s) => go(s)} wide={wide} xl={xl} thread={q.get('thread') ?? undefined}
                openThread={(id) => router.replace(`/studio/${projectId}?page=${page.slug}&mode=preview&thread=${encodeURIComponent(id)}`, { scroll: false })} />
            </StudioShell>
            <Toast />
          </>
        )
      }
    </RequireUser>
  );
}
