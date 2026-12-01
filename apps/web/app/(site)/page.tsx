import Image from 'next/image';

// Placeholder until build step 2 rebuilds "Nine Acre Design Site v7" section by section.
export default function Home() {
  return (
    <main className="min-h-dvh px-[clamp(20px,3.4vw,48px)] py-6">
      <header className="flex items-center justify-between">
        <Image src="/logo-nineacre-blue.svg" alt="Nine Acre Design Co." width={160} height={40} className="h-10 w-auto" priority />
        <a
          href="/prototype"
          className="rounded-pill bg-primary px-[22px] py-3 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ink"
        >
          View v7 prototype
        </a>
      </header>
      <h1 className="font-display-72 mt-[18vh] text-[clamp(52px,9vw,160px)] leading-[0.95] tracking-[-0.03em]">
        Elegant solutions
        <br />
        for meaningful
        <br />
        problems.
      </h1>
      <p className="label mt-10 text-xs text-primary">Scaffold · build step 1</p>
    </main>
  );
}
