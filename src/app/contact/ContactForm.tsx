"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { TextArea, TextField } from "@/components/fields";

/** Sends a note to James by email (through the `contact` server function). */
export function ContactForm() {
  const { user, profile } = useAuth();
  // null = not edited yet, so a signed-in client's name and email show by default.
  const [nameEdit, setName] = useState<string | null>(null);
  const [emailEdit, setEmail] = useState<string | null>(null);
  const name = nameEdit ?? profile?.full_name ?? "";
  const email = emailEdit ?? profile?.email ?? "";
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot: real people never see or fill this
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const opened = useRef(0);

  useEffect(() => {
    opened.current = Date.now();
  }, []);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState(null);
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || message.trim().length < 10)
      return setState({ ok: false, text: "Please add your name, a valid email, and a message of at least 10 characters." });
    setBusy(true);
    const { error } = await supabase().functions.invoke("contact", {
      body: { name: name.trim(), email: email.trim(), message: message.trim(), website, elapsedMs: Date.now() - opened.current },
    });
    setBusy(false);
    if (error) {
      let text = "Your message didn't send. Please try again in a moment.";
      if (error instanceof FunctionsHttpError) {
        try {
          text = (await error.context.json()).error ?? text;
        } catch {
          /* keep default */
        }
      }
      return setState({ ok: false, text });
    }
    setMessage("");
    setState({ ok: true, text: "Thanks — your message is on its way. James will reply by email." });
  }

  return (
    <>
      {user && (
        <p className="mb-6 rounded-lg border border-line bg-panel-2 px-4 py-3 text-sm text-muted">
          Already a client? The fastest way to reach James about an order is the message thread on your{" "}
          <Link href="/dashboard/" className="font-semibold text-gold underline">
            order page
          </Link>
          .
        </p>
      )}
      {!supabaseConfigured ? (
        <p className="text-muted">The contact form isn&apos;t available yet.</p>
      ) : (
        <form onSubmit={send} className="space-y-4 rounded-xl border border-line bg-panel p-5">
          <TextField label="Your name" value={name} onChange={setName} required max={120} />
          <TextField label="Your email" value={email} onChange={setEmail} type="email" inputMode="email" required max={200} />
          <TextArea label="Message" value={message} onChange={setMessage} rows={6} max={5000} />
          {/* Hidden from people; bots tend to fill it in. */}
          <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
            <label>
              Website
              <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </label>
          </div>
          {state && (
            <p role={state.ok ? "status" : "alert"} className={`text-sm ${state.ok ? "text-good" : "text-bad"}`}>
              {state.text}
            </p>
          )}
          <button
            disabled={busy}
            className="min-h-11 rounded-lg bg-gold px-5 font-semibold text-gold-ink hover:bg-gold-hover disabled:opacity-50"
          >
            {busy ? "Sending…" : "Send message"}
          </button>
        </form>
      )}
    </>
  );
}
