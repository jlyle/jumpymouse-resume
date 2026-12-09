"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RequireAuth } from "@/components/RequireAuth";
import { StatusBadge } from "@/components/StatusBadge";
import { TextArea, TextField } from "@/components/fields";
import { FilePicker } from "@/components/FilePicker";
import { FileList } from "@/components/FileList";
import { supabase } from "@/lib/supabase/client";
import { uploadOrderFile, type OrderFile } from "@/lib/files";
import { normalizeLinkedIn } from "@/lib/linkedin";
import { TIER_NAMES, TIER_NEEDS, isOpenForInput } from "@/lib/tiers";
import { shortDate, usd } from "@/lib/format";
import type { Order, Profile } from "@/lib/supabase/types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function OrderWorkspace() {
  return <RequireAuth>{(me) => <Workspace me={me} />}</RequireAuth>;
}

type Loaded = {
  order: Order;
  files: OrderFile[];
  client: Pick<Profile, "full_name" | "email"> | null;
} | null;

async function fetchOrder(id: string, myId: string): Promise<Loaded> {
  const sb = supabase();
  // Row-level security returns nothing if this order isn't yours (unless you're the admin).
  const [{ data: order }, { data: files }] = await Promise.all([
    sb.from("orders").select("*").eq("id", id).maybeSingle(),
    sb.from("order_files").select("*").eq("order_id", id).order("created_at", { ascending: false }),
  ]);
  if (!order) return null;
  let client = null;
  if (order.user_id !== myId) {
    const { data } = await sb.from("profiles").select("full_name, email").eq("id", order.user_id).maybeSingle();
    client = data;
  }
  return { order, files: (files as OrderFile[]) ?? [], client };
}

function Workspace({ me }: { me: Profile }) {
  const id = useSearchParams().get("id") ?? "";
  const [order, setOrder] = useState<Order | null>(null);
  const [files, setFiles] = useState<OrderFile[]>([]);
  const [client, setClient] = useState<Pick<Profile, "full_name" | "email"> | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");

  const apply = useCallback((r: Loaded) => {
    if (!r) return setState("missing");
    setOrder(r.order);
    setFiles(r.files);
    setClient(r.client);
    setState("ready");
  }, []);

  // Used after uploads/saves to refresh the page's data.
  const load = useCallback(async () => apply(await fetchOrder(id, me.id)), [apply, id, me.id]);

  const validId = UUID_RE.test(id);
  useEffect(() => {
    if (!validId) return;
    let active = true;
    fetchOrder(id, me.id).then((r) => {
      if (active) apply(r);
    });
    return () => {
      active = false;
    };
  }, [validId, id, me.id, apply]);

  if (validId && state === "loading") return <p className="py-16 text-center text-muted">Loading…</p>;
  if (!validId || state === "missing" || !order)
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold text-navy-900">Order not found</h1>
        <p className="mt-2 text-muted">It may have been removed, or the link is incomplete.</p>
        <Link href="/dashboard/" className="mt-6 inline-block text-navy-700 hover:underline">
          ← Back to my dashboard
        </Link>
      </div>
    );

  const needs = TIER_NEEDS[order.tier];
  const resumes = files.filter((f) => f.kind === "resume");
  const supporting = files.filter((f) => f.kind === "supporting");
  const deliverables = files.filter((f) => f.kind === "deliverable");
  const open = isOpenForInput(order.status);
  const canRemove = order.status === "awaiting_upload";
  const haveResume = resumes.length > 0;
  const haveLinkedIn = !!order.linkedin_url;
  const complete = (!needs.resume || haveResume) && (!needs.linkedin || haveLinkedIn);

  async function upload(kind: "resume" | "supporting", list: File[]) {
    const errors: string[] = [];
    for (const file of list) {
      const r = await uploadOrderFile({ file, orderId: order!.id, ownerId: order!.user_id, uploaderId: me.id, kind });
      if (r.error) errors.push(r.error);
    }
    await load();
    if (errors.length) alert(errors.join("\n"));
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href={me.is_admin && client ? "/admin/" : "/dashboard/"} className="text-sm text-navy-700 hover:underline">
        ← Back to {me.is_admin && client ? "admin" : "my dashboard"}
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          {client && (
            <p className="text-xs font-semibold uppercase tracking-wider text-gold-600">
              Client: {client.full_name || client.email}
            </p>
          )}
          <h1 className="text-2xl font-semibold text-navy-900 sm:text-3xl">{TIER_NAMES[order.tier]}</h1>
          <p className="mt-1 text-sm text-muted">
            Ordered {shortDate(order.created_at)} · {usd(order.amount_cents)}
            {order.veteran_discount_applied && " · Veteran 10% off"}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      {order.status === "pending_payment" && (
        <Notice tone="warn">Payment for this order hasn&apos;t completed yet, so uploads aren&apos;t open.</Notice>
      )}

      {/* Checklist */}
      <section aria-labelledby="checklist-h" className="mt-6 rounded-xl border border-line bg-paper p-5">
        <h2 id="checklist-h" className="font-semibold text-navy-900">
          What James needs from you
        </h2>
        <ul className="mt-3 space-y-2">
          {needs.resume && <Check done={haveResume}>Your current resume</Check>}
          {needs.linkedin && <Check done={haveLinkedIn}>Your LinkedIn profile URL</Check>}
          <Check done optional>
            Supporting documents (optional): job postings, evaluations/FITREPs, award write-ups
          </Check>
        </ul>
        {complete && open && (
          <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm text-success">
            You&apos;re all set. Next step is your 30-minute consultation — scheduling opens soon, and James
            will reach out.
          </p>
        )}
      </section>

      <Notice tone="info">
        <strong>Before uploading:</strong> please remove your Social Security number and any other sensitive
        personal details (date of birth, home address if you prefer) from your documents.
      </Notice>

      {/* Resume */}
      <Section title="Your current resume" id="resume">
        <FilePicker
          label={haveResume ? "Upload a newer version" : "Choose your resume"}
          disabled={!open}
          onFiles={(f) => upload("resume", f)}
        />
        <div className="mt-4">
          <FileList
            files={resumes}
            canRemove={canRemove}
            onChanged={load}
            emptyText="No resume uploaded yet."
          />
        </div>
      </Section>

      {/* LinkedIn */}
      {needs.linkedin && <LinkedInForm order={order} editable={open} onSaved={load} />}

      {/* Supporting */}
      <Section title="Supporting documents (optional)" id="supporting">
        <FilePicker label="Add documents" multiple disabled={!open} onFiles={(f) => upload("supporting", f)} />
        <div className="mt-4">
          <FileList files={supporting} canRemove={canRemove} onChanged={load} emptyText="None added." showVersion={false} />
        </div>
      </Section>

      {/* Deliverables */}
      <Section title="Your finished files" id="deliverables">
        <FileList
          files={deliverables}
          canRemove={false}
          onChanged={load}
          emptyText="James will place your finished resume and LinkedIn content here."
        />
      </Section>

      {!canRemove && open && (
        <p className="mt-4 text-xs text-muted">
          Work has started, so earlier uploads are locked. You can still add newer versions.
        </p>
      )}
    </div>
  );
}

function LinkedInForm({ order, editable, onSaved }: { order: Order; editable: boolean; onSaved: () => void }) {
  const [url, setUrl] = useState(order.linkedin_url ?? "");
  const [roles, setRoles] = useState(order.linkedin_target_roles ?? "");
  const [industries, setIndustries] = useState(order.linkedin_industries ?? "");
  const [wins, setWins] = useState(order.linkedin_accomplishments ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const clean = normalizeLinkedIn(url);
    if (!clean) {
      setMsg({ ok: false, text: "Enter your LinkedIn profile link — it looks like linkedin.com/in/your-name" });
      return;
    }
    setSaving(true);
    const { error } = await supabase()
      .from("orders")
      .update({
        linkedin_url: clean,
        linkedin_target_roles: roles.trim() || null,
        linkedin_industries: industries.trim() || null,
        linkedin_accomplishments: wins.trim() || null,
      })
      .eq("id", order.id);
    setSaving(false);
    if (error) return setMsg({ ok: false, text: "Couldn't save. Please try again." });
    setUrl(clean);
    setMsg({ ok: true, text: "Saved." });
    onSaved();
  }

  return (
    <Section title="Your LinkedIn profile" id="linkedin">
      <form onSubmit={save} className="space-y-4">
        <TextField
          label="LinkedIn profile URL"
          value={url}
          onChange={setUrl}
          disabled={!editable}
          placeholder="linkedin.com/in/your-name"
          inputMode="url"
          hint="Open your profile in the LinkedIn app → Share → Copy link, and paste it here."
          required
        />
        <TextArea label="Roles you're targeting" value={roles} onChange={setRoles} disabled={!editable} rows={2} max={2000} />
        <TextArea label="Industries you're interested in" value={industries} onChange={setIndustries} disabled={!editable} rows={2} max={2000} />
        <TextArea
          label="Key accomplishments to highlight"
          value={wins}
          onChange={setWins}
          disabled={!editable}
          rows={5}
          max={6000}
        />
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>
            {msg.text}
          </p>
        )}
        {editable && (
          <button
            disabled={saving}
            className="rounded-md bg-navy-900 px-4 py-2.5 font-medium text-cream hover:bg-navy-700 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save LinkedIn details"}
          </button>
        )}
      </form>
    </Section>
  );
}

/* ---------- small building blocks ---------- */

function Section({ title, id, children }: { title: string; id: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-h`} className="mt-6 rounded-xl border border-line bg-paper p-5">
      <h2 id={`${id}-h`} className="mb-4 font-semibold text-navy-900">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Check({ done, optional, children }: { done: boolean; optional?: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-sm">
      <span
        aria-hidden
        className={`mt-0.5 inline-flex h-5 w-5 flex-none items-center justify-center rounded-full text-xs font-bold ${
          optional ? "bg-slate-100 text-muted" : done ? "bg-success text-white" : "border-2 border-gold-500"
        }`}
      >
        {optional ? "–" : done ? "✓" : ""}
      </span>
      <span>
        {children}
        {!optional && <span className="sr-only">{done ? " — done" : " — still needed"}</span>}
      </span>
    </li>
  );
}

function Notice({ tone, children }: { tone: "info" | "warn"; children: React.ReactNode }) {
  return (
    <p
      className={`mt-6 rounded-lg px-4 py-3 text-sm ${
        tone === "warn" ? "border border-gold-500 bg-gold-100 text-navy-900" : "bg-navy-100 text-navy-900"
      }`}
    >
      {children}
    </p>
  );
}
