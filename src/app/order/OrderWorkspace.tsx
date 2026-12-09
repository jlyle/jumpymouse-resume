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
import { MessageThread } from "@/components/MessageThread";
import { ConsultationCard } from "@/components/ConsultationCard";
import { ClientPanel, StatusControl, StatusHistory } from "./AdminTools";
import { normalizeLinkedIn } from "@/lib/linkedin";
import { TIER_NAMES, TIER_NEEDS, isOpenForInput } from "@/lib/tiers";
import { shortDate, usd } from "@/lib/format";
import type { FileKind, Order, Profile } from "@/lib/supabase/types";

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

  const adminView = me.is_admin && order.user_id !== me.id;
  const clientName = client?.full_name || client?.email || "the client";
  const version = `${order.status}|${order.updated_at}`;

  async function upload(kind: FileKind, list: File[]) {
    const errors: string[] = [];
    for (const file of list) {
      const r = await uploadOrderFile({ file, orderId: order!.id, ownerId: order!.user_id, uploaderId: me.id, kind });
      if (r.error) errors.push(r.error);
    }
    await load();
    if (errors.length) alert(errors.join("\n"));
  }

  const header = (
    <>
      <Link href={adminView ? "/admin/" : "/dashboard/"} className="text-sm text-navy-700 hover:underline">
        ← Back to {adminView ? "admin" : "my dashboard"}
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          {adminView && (
            <p className="text-xs font-semibold uppercase tracking-wider text-gold-600">Client: {clientName}</p>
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
    </>
  );

  const checklist = (
    <section aria-labelledby="checklist-h" className="mt-6 rounded-xl border border-line bg-paper p-5">
      <h2 id="checklist-h" className="font-semibold text-navy-900">
        {adminView ? "Client inputs" : "What James needs from you"}
      </h2>
      <ul className="mt-3 space-y-2">
        {needs.resume && <Check done={haveResume}>{adminView ? "Resume" : "Your current resume"}</Check>}
        {needs.linkedin && <Check done={haveLinkedIn}>{adminView ? "LinkedIn profile URL" : "Your LinkedIn profile URL"}</Check>}
        <Check done optional>
          Supporting documents (optional): job postings, evaluations/FITREPs, award write-ups
        </Check>
      </ul>
      {complete && open && !adminView && order.status === "awaiting_upload" && (
        <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm text-success">
          You&apos;re all set.{" "}
          {order.consultation_at ? "James will see you at your consultation." : "Next step: schedule your consultation below."}
        </p>
      )}
    </section>
  );

  const resumeSection = (
    <Section title={adminView ? "Client's resume" : "Your current resume"} id="resume">
      {!adminView && (
        <FilePicker
          label={haveResume ? "Upload a newer version" : "Choose your resume"}
          disabled={!open}
          onFiles={(f) => upload("resume", f)}
        />
      )}
      <div className={adminView ? "" : "mt-4"}>
        <FileList
          files={resumes}
          canRemove={canRemove && !adminView}
          onChanged={load}
          emptyText="No resume uploaded yet."
        />
      </div>
    </Section>
  );

  const supportingSection = (
    <Section title="Supporting documents (optional)" id="supporting">
      {!adminView && (
        <FilePicker label="Add documents" multiple disabled={!open} onFiles={(f) => upload("supporting", f)} />
      )}
      <div className={adminView ? "" : "mt-4"}>
        <FileList
          files={supporting}
          canRemove={canRemove && !adminView}
          onChanged={load}
          emptyText="None added."
          showVersion={false}
        />
      </div>
    </Section>
  );

  const deliverablesSection = (
    <Section title={adminView ? "Finished files for the client" : "Your finished files"} id="deliverables">
      {adminView && (
        <div className="mb-4">
          <FilePicker
            label={deliverables.length ? "Upload a revised version" : "Upload finished files"}
            multiple
            onFiles={(f) => upload("deliverable", f)}
          />
          <p className="mt-2 text-xs text-muted">
            Tip: when the files are ready, set the status to <strong>Ready for Review</strong> so the client knows.
          </p>
        </div>
      )}
      <FileList
        files={deliverables}
        canRemove={adminView}
        onChanged={load}
        emptyText={adminView ? "Nothing delivered yet." : "James will place your finished resume and LinkedIn content here."}
      />
    </Section>
  );

  const messages = (
    <Section title={adminView ? `Messages with ${clientName}` : "Messages with James"} id="messages">
      <MessageThread
        orderId={order.id}
        meId={me.id}
        otherName={adminView ? clientName : "James"}
        disabled={order.status === "pending_payment"}
      />
    </Section>
  );

  const consultation = (
    <ConsultationCard
      order={order}
      adminView={adminView}
      clientName={adminView ? clientName : me.full_name || ""}
      clientEmail={adminView ? (client?.email ?? "") : me.email}
      onBooked={load}
    />
  );

  const progress = (
    <Section title="Progress" id="progress">
      <StatusHistory orderId={order.id} version={version} />
    </Section>
  );

  if (adminView) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        {header}
        <ClientPanel userId={order.user_id} />
        <StatusControl key={version} order={order} onChanged={load} />
        {consultation}
        {deliverablesSection}
        {messages}
        {checklist}
        {resumeSection}
        {needs.linkedin && <LinkedInForm order={order} editable={false} onSaved={load} />}
        {supportingSection}
        {progress}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      {header}

      {order.status === "ready_for_review" && (
        <Notice tone="good">
          <strong>Your finished files are ready.</strong> Download them below, review, and message James with any
          changes you&apos;d like.
        </Notice>
      )}
      {order.status === "complete" && (
        <Notice tone="good">
          <strong>This order is complete.</strong> Your finished files stay available here. Thank you for your
          service, and best of luck in your next mission.
        </Notice>
      )}
      {order.status === "cancelled" && <Notice tone="warn">This order was cancelled. Message James with any questions.</Notice>}

      {deliverables.length > 0 && deliverablesSection}
      {open && checklist}
      {order.status !== "complete" && order.status !== "cancelled" && consultation}
      {messages}

      {open && (
        <Notice tone="info">
          <strong>Before uploading:</strong> please remove your Social Security number and any other sensitive
          personal details (date of birth, home address if you prefer) from your documents.
        </Notice>
      )}
      {resumeSection}
      {needs.linkedin && <LinkedInForm order={order} editable={open} onSaved={load} />}
      {supportingSection}
      {deliverables.length === 0 && deliverablesSection}

      {!canRemove && open && (
        <p className="mt-4 text-xs text-muted">
          Work has started, so earlier uploads are locked. You can still add newer versions.
        </p>
      )}
      {progress}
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
        {!editable && order.linkedin_url && (
          <a
            href={order.linkedin_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block text-sm font-medium text-navy-700 underline"
          >
            Open LinkedIn profile ↗
          </a>
        )}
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

function Notice({ tone, children }: { tone: "info" | "warn" | "good"; children: React.ReactNode }) {
  const styles = {
    info: "bg-navy-100 text-navy-900",
    warn: "border border-gold-500 bg-gold-100 text-navy-900",
    good: "border border-success/40 bg-green-50 text-success",
  };
  return (
    <p role={tone === "good" ? "status" : undefined} className={`mt-6 rounded-lg px-4 py-3 text-sm ${styles[tone]}`}>
      {children}
    </p>
  );
}
