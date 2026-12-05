import type { Metadata } from 'next';
import { LegalPage, Mail, Section } from '@/components/legal';

export const metadata: Metadata = { title: 'Privacy Policy · Nine Acre Design Co.' };

export default function Privacy() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Privacy Policy"
      intro={
        <p>
          This policy explains what personal information Nine Acre Design Co. (“Nine Acre”, “we”, “us”) collects through
          nineacredesign.com and our client portal, how we use it, and the choices you have. We collect only what we need to
          do our work with you.
        </p>
      }
    >
      <Section title="What we collect">
        <ul>
          <li><strong>When you contact us:</strong> your name, email address and whatever you choose to tell us.</li>
          <li>
            <strong>Client portal accounts:</strong> your name and email address, your organization, and your role on each
            project you’ve been invited to. If you sign in with Google or Microsoft, we receive the basic profile that
            service shares: your name, email address and profile picture.
          </li>
          <li><strong>What you add to the portal:</strong> comments, approvals, change requests and any files you upload.</li>
          <li>
            <strong>Technical information:</strong> a session cookie that keeps you signed in, and the standard server
            logs our hosting providers record (such as IP address, browser type and the pages requested), which we use for
            security and to keep the service running.
          </li>
        </ul>
        <p>We don’t use advertising or analytics cookies, and we don’t track you across other websites.</p>
      </Section>

      <Section title="Signing in with Google">
        <p>
          If you choose “Continue with Google”, we ask Google only for your name, email address and profile picture. We
          use them to create your portal account, recognize you when you return and show your name to the people on your
          project. We don’t request access to your Gmail, Google Drive, contacts or any other Google data.
        </p>
        <p>
          Nine Acre’s use and transfer of information received from Google APIs adheres to the{' '}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Google API Services User Data Policy</a>,
          including the Limited Use requirements. We don’t sell this information, use it for advertising, or use it to
          develop, improve or train generalized AI or machine-learning models.
        </p>
      </Section>

      <Section title="How we use it">
        <ul>
          <li>To sign you in and show you the projects you’ve been invited to.</li>
          <li>To share work with you and record your comments, approvals and change requests.</li>
          <li>To email you sign-in links and updates about your project, such as newly published work.</li>
          <li>To respond to your messages and run our business with you.</li>
          <li>To keep the portal secure and meet our legal obligations.</li>
        </ul>
      </Section>

      <Section title="Who can see it">
        <p>
          On a project, your name, comments and approvals are visible to the Nine Acre team and to the other people your
          organization has on that project. People on other projects can’t see them.
        </p>
        <p>We share personal information only with the service providers that run the portal for us:</p>
        <ul>
          <li><strong>Supabase:</strong> our database and sign-in service.</li>
          <li><strong>Vercel:</strong> hosts the website and portal.</li>
          <li><strong>Google or Microsoft:</strong> only if you choose to sign in with them.</li>
          <li><strong>Our email delivery provider:</strong> sends sign-in links and project notifications.</li>
        </ul>
        <p>
          They may use it only to provide their services to us. We don’t sell or rent personal information. We may
          disclose information if the law requires it, or to a successor if our business is transferred.
        </p>
      </Section>

      <Section title="How long we keep it">
        <p>
          We keep account and project information for as long as your engagement with us is active, and afterwards for as
          long as we need it for our records or our agreement with your organization. You can ask us to delete your
          account at any time. If your organization’s brand portal is handed over to it at the end of an engagement, the
          handover may include the approval history for that work.
        </p>
      </Section>

      <Section title="Your choices">
        <p>
          You can ask to see, correct, export or delete the personal information we hold about you by emailing <Mail />.
          Depending on where you live, you may have additional rights under local law, and we’ll honor them. You can sign
          out of the portal at any time.
        </p>
      </Section>

      <Section title="Security">
        <p>
          Information is encrypted in transit, and the portal limits each person to the projects they’ve been invited to.
          No system is perfectly secure, so please tell us right away if you think your account has been misused.
        </p>
      </Section>

      <Section title="Children">
        <p>Our website and portal are not intended for children under 13, and we don’t knowingly collect their information.</p>
      </Section>

      <Section title="Changes to this policy">
        <p>
          If we change this policy, we’ll update the effective date above. If a change is significant, we’ll let portal
          users know before it takes effect.
        </p>
      </Section>

      <Section title="Contact">
        <p>Questions about privacy? Email <Mail /> or write to us at the address below.</p>
      </Section>
    </LegalPage>
  );
}
