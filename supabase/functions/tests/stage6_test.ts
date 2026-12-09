import assert from "node:assert/strict";
import { checkContact } from "../contact/validate.ts";
import { deletionBlocked } from "../delete-account/rules.ts";

const good = { name: "Pat Smith", email: "pat@example.com", message: "Do you work with Coast Guard ratings?", website: "", elapsedMs: 20000 };

Deno.test("contact: a normal message passes", () => {
  const r = checkContact(good);
  assert.equal(r.ok && !r.spam, true);
});

Deno.test("contact: missing/invalid fields are explained", () => {
  assert.deepEqual(checkContact({ ...good, name: "" }), { ok: false, error: "Please enter your name." });
  assert.equal((checkContact({ ...good, email: "nope" }) as { error: string }).error, "Please enter a valid email address.");
  assert.equal(checkContact({ ...good, message: "hi" }).ok, false);
  assert.equal(checkContact({ ...good, message: "x".repeat(5001) }).ok, false);
});

Deno.test("contact: bots are quietly ignored (honeypot or too fast)", () => {
  const a = checkContact({ ...good, website: "http://spam.example" });
  const b = checkContact({ ...good, elapsedMs: 800 });
  assert.equal(a.ok && a.spam, true);
  assert.equal(b.ok && b.spam, true);
});

Deno.test("contact: line breaks can't be smuggled into email headers", () => {
  const r = checkContact({ ...good, name: "Pat\r\nBcc: victim@example.com", email: "pat@example.com" });
  assert.equal(r.ok && r.data.name.includes("\n"), false);
});

Deno.test("delete account: blocked for the admin and while work is in progress", () => {
  assert.match(deletionBlocked({ isAdmin: true, orderStatuses: [] })!, /Admin/);
  assert.match(deletionBlocked({ isAdmin: false, orderStatuses: ["complete", "in_progress"] })!, /in progress/);
  assert.equal(deletionBlocked({ isAdmin: false, orderStatuses: [] }), null);
  assert.equal(deletionBlocked({ isAdmin: false, orderStatuses: ["complete", "cancelled", "pending_payment"] }), null);
});
