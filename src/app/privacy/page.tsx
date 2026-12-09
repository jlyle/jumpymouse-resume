import Link from "next/link";
import type { Metadata } from "next";
import { Page, Prose } from "@/components/Page";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <Page eyebrow="Legal" title="Privacy Policy" intro={`Effective ${LEGAL.effective}`}>
      <Prose>
        <p>
          {LEGAL.business} (&quot;Jumpymouse&quot;, &quot;we&quot;) provides resume and LinkedIn profile writing
          services. This policy explains what information we collect, how we use it, and the choices you have.
        </p>

        <h2>What we collect</h2>
        <ul>
          <li><strong>Account details:</strong> your name, email address and, if you add it, your phone number.</li>
          <li>
            <strong>Documents you upload:</strong> your resume and any supporting documents (for example job postings,
            evaluations or award write-ups), and your LinkedIn profile URL and related details.
          </li>
          <li>
            <strong>Service background (optional):</strong> details such as branch, rank, rating/MOS/AFSC, years of
            service, separation date, clearance level, and career goals — only what you choose to share.
          </li>
          <li><strong>Messages</strong> you exchange with James through the site.</li>
          <li>
            <strong>Order details:</strong> the package you bought, the amount paid, whether you selected the veteran
            discount, and your acknowledgment that sales are final.
          </li>
          <li><strong>Consultation details:</strong> the time and type (phone or video) of your booked call.</li>
        </ul>
        <p>
          <strong>Please don&apos;t upload</strong> your Social Security number, financial account numbers, medical
          information, or any classified information. Remove them from documents before uploading.
        </p>

        <h2>How we use it</h2>
        <ul>
          <li>To write, revise and deliver your resume and LinkedIn content.</li>
          <li>To run your consultation and communicate with you about your order.</li>
          <li>To process payment and keep business and tax records.</li>
          <li>To send emails about your order (confirmation, status updates, new messages).</li>
        </ul>
        <p>We do not sell or rent your information, and we don&apos;t use it for advertising.</p>

        <h2>Who can see it</h2>
        <p>
          Your documents, messages and details are visible only to you and to James. That restriction is enforced in our
          database, not just on the website. We use these service providers to run the site, each of which handles data
          only to provide its service to us:
        </p>
        <ul>
          <li><strong>Supabase</strong> — accounts, database and private file storage.</li>
          <li><strong>Stripe</strong> — card payments. We never see or store your full card details.</li>
          <li><strong>Resend</strong> — sending emails.</li>
          <li><strong>Cal.com</strong> — scheduling your consultation.</li>
          <li><strong>GitHub Pages</strong> — hosting the website itself.</li>
        </ul>
        <p>We may disclose information if required by law.</p>

        <h2>How long we keep it</h2>
        <p>
          We keep your account and documents while your account is open so you can come back to your finished files. You
          can delete your account at any time when no work is in progress (see below). Stripe keeps payment records as
          required for tax and legal purposes.
        </p>

        <h2>Your choices</h2>
        <ul>
          <li>Update your name, phone and service background any time from <Link href="/profile/">My profile</Link>.</li>
          <li>
            Delete your account from <Link href="/profile/">My profile</Link>. This permanently removes your account,
            uploaded documents, finished files, and messages.
          </li>
          <li>Ask us what we hold about you, or ask for a correction, through the <Link href="/contact/">contact page</Link>.</li>
        </ul>

        <h2>Security</h2>
        <p>
          Connections are encrypted (HTTPS). Files are kept in private storage and downloaded through links that expire
          after 60 seconds. No system is perfectly secure, but we work to protect your information.
        </p>

        <h2>Children</h2>
        <p>Our services are for adults 18 and older. We don&apos;t knowingly collect information from children.</p>

        <h2>Changes</h2>
        <p>If we change this policy, we&apos;ll update the date above. Significant changes will be shown on the site.</p>

        <h2>Contact</h2>
        <p>
          Questions about privacy? Use the <Link href="/contact/">contact page</Link>.
        </p>
      </Prose>
    </Page>
  );
}
