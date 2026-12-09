import type { Metadata } from "next";
import { Page } from "@/components/Page";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = { title: "Contact", description: "Questions before you order? Send James a note." };

export default function ContactPage() {
  return (
    <Page eyebrow="Contact" title="Get in touch" intro="Questions before you order? Send a note and James will reply by email.">
      <ContactForm />
    </Page>
  );
}
