import Link from "next/link";
import type { Metadata } from "next";
import { Page, Prose } from "@/components/Page";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <Page eyebrow="Legal" title="Terms of Service" intro={`Effective ${LEGAL.effective}`}>
      <Prose>
        <p>
          These terms are an agreement between you and {LEGAL.business}, a {LEGAL.state} limited liability company
          (&quot;Jumpymouse&quot;, &quot;we&quot;), for use of this website and our resume and LinkedIn profile writing
          services. By creating an account or placing an order, you agree to these terms.
        </p>

        <h2>Services</h2>
        <ul>
          <li><strong>Create/Update Resume</strong> — $99</li>
          <li><strong>Create/Update LinkedIn Profile</strong> — $50</li>
          <li><strong>Resume + LinkedIn Bundle</strong> — $125</li>
        </ul>
        <p>
          Every package includes one 30-minute phone or video consultation. LinkedIn packages require your current resume
          and existing LinkedIn profile URL. We deliver written content; you are responsible for posting it to LinkedIn
          and for how you use your documents.
        </p>

        <h2>Eligibility and accounts</h2>
        <p>
          You must be at least 18 years old. Keep your login details secure; you&apos;re responsible for activity on your
          account. Provide accurate information.
        </p>

        <h2>Payment</h2>
        <p>
          Prices are in US dollars and are charged in full at checkout through Stripe. US veterans and transitioning
          service members may select a 10% discount at checkout. The discount is on the honor system, and by selecting it
          you confirm you are eligible.
        </p>

        <h2>No refunds</h2>
        <p>
          <strong>All sales are final and non-refundable.</strong> You acknowledge this at checkout before paying. If
          you&apos;re not satisfied with a draft, message James through your order page — reasonable revisions are part
          of the service.
        </p>

        <h2>Your content</h2>
        <ul>
          <li>You confirm the information you provide is accurate and that you have the right to share it.</li>
          <li>
            Do not upload Social Security numbers, financial account numbers, medical information, or any classified or
            controlled information.
          </li>
          <li>You keep ownership of what you upload. You let us use it only to provide your services.</li>
        </ul>

        <h2>Your finished documents</h2>
        <p>
          Once your order is paid, the resume and LinkedIn content we write for you are yours to use, edit and share for
          your job search and career.
        </p>

        <h2>Consultation</h2>
        <p>
          You can book, reschedule or cancel your consultation through the scheduling link on your order page. If you
          miss it, contact us to arrange another time.
        </p>

        <h2>No guarantee of results</h2>
        <p>
          We work hard to present your experience well, but we can&apos;t guarantee interviews, job offers, or any
          particular outcome.
        </p>

        <h2>Limitation of liability</h2>
        <p>
          To the fullest extent allowed by law, our total liability for any claim relating to the services is limited to
          the amount you paid for the order involved, and we are not liable for indirect or consequential losses.
        </p>

        <h2>Ending your account</h2>
        <p>
          You can delete your account from <Link href="/profile/">My profile</Link> when no work is in progress. We may
          suspend accounts that misuse the site.
        </p>

        <h2>Governing law</h2>
        <p>These terms are governed by the laws of the State of {LEGAL.state}.</p>

        <h2>Changes</h2>
        <p>We may update these terms; the effective date above will change. Orders are governed by the terms in place when you paid.</p>

        <h2>Contact</h2>
        <p>
          Questions about these terms? Use the <Link href="/contact/">contact page</Link>. See also our{" "}
          <Link href="/privacy/">Privacy Policy</Link>.
        </p>
      </Prose>
    </Page>
  );
}
