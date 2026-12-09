"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";

type Msg = { id: string; sender_id: string; body: string; created_at: string; read_at: string | null };

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/**
 * Per-order conversation between the client and James.
 * Refreshes every 30 seconds while the page is visible, and marks the other
 * person's messages as read when they're shown.
 */
export function MessageThread({
  orderId,
  meId,
  otherName,
  disabled = false,
}: {
  orderId: string;
  meId: string;
  otherName: string;
  disabled?: boolean;
}) {
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const fetchMsgs = useCallback(async () => {
    const sb = supabase();
    const { data } = await sb
      .from("messages")
      .select("id, sender_id, body, created_at, read_at")
      .eq("order_id", orderId)
      .order("created_at", { ascending: true });
    const list = data ?? [];
    if (list.some((m) => m.sender_id !== meId && !m.read_at)) {
      await sb
        .from("messages")
        .update({ read_at: new Date().toISOString() })
        .eq("order_id", orderId)
        .neq("sender_id", meId)
        .is("read_at", null);
    }
    return list;
  }, [orderId, meId]);

  useEffect(() => {
    let active = true;
    const tick = () => {
      if (document.visibilityState === "visible")
        fetchMsgs().then((l) => {
          if (active) setMsgs(l);
        });
    };
    tick();
    const t = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      active = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [fetchMsgs]);

  const count = msgs?.length ?? 0;
  useEffect(() => {
    if (count) endRef.current?.scrollIntoView({ block: "nearest" });
  }, [count]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    setError(null);
    const { error } = await supabase().from("messages").insert({ order_id: orderId, sender_id: meId, body });
    setSending(false);
    if (error) return setError("Your message didn't send. Please try again.");
    setDraft("");
    setMsgs(await fetchMsgs());
  }

  return (
    <div>
      <div className="max-h-[28rem] space-y-3 overflow-y-auto pr-1" aria-live="polite">
        {msgs === null ? (
          <p className="text-sm text-muted">Loading messages…</p>
        ) : !msgs.length ? (
          <p className="text-sm text-muted">No messages yet. Questions or changes? Send a note to {otherName}.</p>
        ) : (
          msgs.map((m) => {
            const mine = m.sender_id === meId;
            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
                    mine ? "rounded-br-sm bg-navy-900 text-cream" : "rounded-bl-sm border border-line bg-cream text-ink"
                  }`}
                >
                  <p className="sr-only">{mine ? "You" : otherName} wrote:</p>
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  <p className={`mt-1 text-[11px] ${mine ? "text-cream/70" : "text-muted"}`}>
                    {mine ? "You" : otherName} · {when(m.created_at)}
                    {mine && m.read_at && " · Seen"}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {!disabled && (
        <form onSubmit={send} className="mt-4">
          <label htmlFor={`msg-${orderId}`} className="sr-only">
            Message to {otherName}
          </label>
          <textarea
            id={`msg-${orderId}`}
            rows={3}
            maxLength={5000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Write to ${otherName}…`}
            className="block w-full rounded-md border border-line bg-paper px-3 py-2 shadow-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/30"
          />
          {error && (
            <p role="alert" className="mt-2 text-sm text-danger">
              {error}
            </p>
          )}
          <button
            disabled={sending || !draft.trim()}
            className="mt-2 rounded-md bg-navy-900 px-4 py-2.5 font-medium text-cream hover:bg-navy-700 disabled:opacity-50"
          >
            {sending ? "Sending…" : "Send message"}
          </button>
        </form>
      )}
    </div>
  );
}
