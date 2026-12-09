// Checks a contact-form submission. Pure, so it can be tested.
export type ContactInput = { name: string; email: string; message: string };
export type Checked = { ok: true; spam: boolean; data: ContactInput } | { ok: false; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, " ").trim();

export function checkContact(body: unknown): Checked {
  const b = (body ?? {}) as Record<string, unknown>;
  const name = oneLine(String(b.name ?? ""));
  const email = oneLine(String(b.email ?? ""));
  const message = String(b.message ?? "").trim();

  if (!name || name.length > 120) return { ok: false, error: "Please enter your name." };
  if (!EMAIL_RE.test(email) || email.length > 200) return { ok: false, error: "Please enter a valid email address." };
  if (message.length < 10) return { ok: false, error: "Please write a little more (at least 10 characters)." };
  if (message.length > 5000) return { ok: false, error: "Please keep your message under 5,000 characters." };

  // Bot signals: the hidden "website" field was filled, or the form was sent
  // faster than a person could type it. Pretend success; send nothing.
  const elapsed = Number(b.elapsedMs);
  const spam = String(b.website ?? "").trim() !== "" || (Number.isFinite(elapsed) && elapsed < 3000);
  return { ok: true, spam, data: { name, email, message } };
}
