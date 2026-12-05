import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage, Mail, Section } from '@/components/legal';

export const metadata: Metadata = { title: 'Terms of Service · Nine Acre Design Co.' };

export default function Terms() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Terms of Service"
      intro={
        <p>
          These terms apply to nineacredesign.com and the Nine Acre client portal, both run by Nine Acre Design Co. (“Nine
          Acre”, “we”, “us”). By using them you agree to these terms. If you use the portal on behalf of an organization,
          you confirm you’re authorized to do so.
        </p>
      }
    >
      <Section title="Your agreement with us comes first">
        <p>
          Most of our work is done under a separate agreement with your organization, such as a proposal, statement of
          work or contract. That agreement governs the work itself, fees, ownership of deliverables and confidentiality. If
          it conflicts with these terms, it takes precedence.
        </p>
      </Section>

      <Section title="Portal accounts">
        <ul>
          <li>Access to the portal is by invitation, and only to the projects you’ve been invited to.</li>
          <li>Keep your sign-in secure, and don’t share your account. You’re responsible for activity under it.</li>
          <li>Tell us right away at <Mail /> if you think someone else has used your account.</li>
          <li>We may suspend or remove access to protect the portal, other clients or our work.</li>
        </ul>
      </Section>

      <Section title="Using the portal responsibly">
        <p>Please don’t:</p>
        <ul>
          <li>try to reach projects, pages or information you haven’t been given access to;</li>
          <li>probe, scan or test the portal’s security, or disrupt it;</li>
          <li>upload anything unlawful, harmful or that you don’t have the right to share;</li>
          <li>copy the portal in bulk with automated tools, or resell access to it.</li>
        </ul>
      </Section>

      <Section title="What you share with us">
        <p>
          You keep ownership of the files, comments and other material you add to the portal. You give us permission to
          store and display it to the people on your project, and to use it to deliver our work. You confirm you have the
          right to share it.
        </p>
      </Section>

      <Section title="Our work and the portal">
        <p>
          The website, the portal and the work we share in it belong to Nine Acre until ownership passes to your
          organization under your agreement with us. Work in progress shared in the portal is confidential: please don’t
          share it outside your organization without our permission.
        </p>
        <p>
          Approvals and change requests you make in the portal are recorded with your name and the date, and we rely on
          them to move the work forward.
        </p>
      </Section>

      <Section title="Availability">
        <p>
          We work to keep the portal available and secure, but we can’t promise it will always be uninterrupted or error
          free. We may change or retire features as the service develops.
        </p>
      </Section>

      <Section title="Disclaimers and limits">
        <p>
          Except as stated in your agreement with us, the website and portal are provided “as is”, without warranties of
          any kind. To the extent the law allows, Nine Acre isn’t liable for indirect, incidental or consequential damages,
          or for lost profits or data, arising from your use of the website or portal. Where your agreement with us sets
          different limits, those apply instead.
        </p>
      </Section>

      <Section title="Ending access">
        <p>
          Your portal access may end when your engagement ends, or when you or your organization ask us to remove it. The
          sections on what you share with us, our work, disclaimers and governing law continue to apply afterwards.
        </p>
      </Section>

      <Section title="Governing law">
        <p>These terms are governed by the laws of the Commonwealth of Pennsylvania, and disputes will be handled in courts located in Pennsylvania.</p>
      </Section>

      <Section title="Changes and contact">
        <p>
          We may update these terms and will change the effective date when we do. If a change is significant, we’ll let
          portal users know before it takes effect. How we handle personal information is described in our{' '}
          <Link href="/privacy">Privacy Policy</Link>. Questions? Email <Mail />.
        </p>
      </Section>
    </LegalPage>
  );
}
