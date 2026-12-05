// Shared layout for the Privacy Policy and Terms of Service pages (server-rendered, no client JS).
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

export const LEGAL = {
  company: 'Nine Acre Design Co.',
  email: 'hello@nineacredesign.com',
  address: ['325 Mount Union Rd.', 'Portersville, PA 16051'],
  effective: 'December 4, 2026',
};

export function LegalPage({ eyebrow, title, intro, children }: { eyebrow: string; title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-surface px-5 py-10 sm:py-16">
      <article className="mx-auto flex w-[min(720px,100%)] flex-col gap-8 rounded-xl bg-white p-7 shadow-card sm:p-12">
        <Link href="/" className="self-start">
          <Image src="/logo-nineacre-blue.svg" alt="Nine Acre Design Co." width={140} height={34} className="h-8 w-auto" priority />
        </Link>
        <header className="flex flex-col gap-3">
          <span className="label text-[10px] tracking-[.24em] text-primary">{eyebrow}</span>
          <h1 className="font-display-72 text-[40px] leading-[1.05] tracking-[-.02em] text-ink">{title}</h1>
          <p className="text-[13px] text-fg-muted">Effective {LEGAL.effective}</p>
          <div className="text-[15px] leading-relaxed text-ink">{intro}</div>
        </header>
        <div className="flex flex-col gap-8 text-[15px] leading-relaxed text-ink [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_li]:pl-1 [&_strong]:font-semibold [&_p+p]:mt-3 [&_ul+p]:mt-3 [&_ul]:mt-3 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:pl-5">
          {children}
        </div>
        <footer className="flex flex-col gap-1 border-t border-line pt-6 text-[13px] text-fg-muted">
          <span className="font-medium text-ink">{LEGAL.company}</span>
          {LEGAL.address.map((l) => <span key={l}>{l}</span>)}
          <a href={`mailto:${LEGAL.email}`} className="text-primary">{LEGAL.email}</a>
          <span className="mt-3 flex gap-4"><Link href="/privacy" className="hover:text-ink">Privacy Policy</Link><Link href="/terms" className="hover:text-ink">Terms of Service</Link></span>
        </footer>
      </article>
    </main>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h2 className="font-display-72 text-[24px] leading-tight tracking-[-.01em]">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}

export const Mail = () => <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>;
