import '@/components/site/site.css';
import { Contact, Footer } from '@/components/site/Footer';
import { Header } from '@/components/site/Header';
import { siteContent } from '@/lib/site';

/** The marketing site: header, the page, then the contact band and footer every page shares. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { settings } = await siteContent();
  return (
    <div className="na-site">
      <Header settings={settings} />
      <main>{children}</main>
      <Contact contact={settings.contact} />
      <Footer footer={settings.footer} />
    </div>
  );
}
