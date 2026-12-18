import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { HashRoutes } from '@/components/site/HashRoutes';
import { Sections } from '@/components/site/Sections';
import { siteContent, sitePage } from '@/lib/site';

type Params = { params: Promise<{ slug?: string[] }> };

// Pages published after the build render on first visit, then stay cached like the rest.
export const dynamicParams = true;
// Backstop refresh; publishing refreshes right away (lib/site.ts). Keep equal to REVALIDATE there.
export const revalidate = 300;

export async function generateStaticParams() {
  const { pages } = await siteContent();
  return pages.map((p) => ({ slug: p.slug ? p.slug.split('/') : [] }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug = [] } = await params;
  const { settings, page } = await sitePage(slug.join('/'));
  return { title: page?.title || settings.name, description: page?.description || settings.description };
}

export default async function SitePage({ params }: Params) {
  const { slug = [] } = await params;
  const { page } = await sitePage(slug.join('/'));
  if (!page) notFound();
  return (
    <>
      {page.slug === '' && <HashRoutes />}
      <Sections sections={page.sections} />
    </>
  );
}
