"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { useAuth } from "@/components/AuthProvider";
import { SelectField, TextArea, TextField } from "@/components/fields";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import { BASE_PATH } from "@/lib/site";
import type { MilitaryBranch, Profile } from "@/lib/supabase/types";

export function ProfileEditor() {
  return <RequireAuth>{(me) => <Editor me={me} />}</RequireAuth>;
}

function Editor({ me }: { me: Profile }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href="/dashboard/" className="text-sm text-gold hover:underline">
        ← Back to my dashboard
      </Link>
      <h1 className="mt-3 text-2xl font-semibold text-text sm:text-3xl">My profile</h1>
      <p className="mt-1 text-muted">Only you and James can see this.</p>
      <ContactForm me={me} />
      <ServiceBackgroundForm userId={me.id} />
      {!me.is_admin && <DeleteAccount />}
    </div>
  );
}

/* ---------------- contact ---------------- */

function ContactForm({ me }: { me: Profile }) {
  const { refreshProfile } = useAuth();
  const [name, setName] = useState(me.full_name ?? "");
  const [phone, setPhone] = useState(me.phone ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setMsg({ ok: false, text: "Please enter your name." });
    setSaving(true);
    const { error } = await supabase()
      .from("profiles")
      .update({ full_name: name.trim(), phone: phone.trim() || null })
      .eq("id", me.id);
    setSaving(false);
    if (error) return setMsg({ ok: false, text: "Couldn't save. Please try again." });
    setMsg({ ok: true, text: "Saved." });
    refreshProfile();
  }

  return (
    <form onSubmit={save} className="mt-6 space-y-4 rounded-xl border border-line bg-panel p-5">
      <h2 className="font-semibold text-text">Contact details</h2>
      <TextField label="Full name" value={name} onChange={setName} required max={120} />
      <TextField
        label="Phone (for your consultation call)"
        value={phone}
        onChange={setPhone}
        type="tel"
        inputMode="tel"
        max={30}
      />
      <p className="text-sm text-muted">Email: {me.email}</p>
      <SaveRow saving={saving} msg={msg} label="Save contact details" />
    </form>
  );
}

/* ---------------- service background ---------------- */

const BRANCHES: { value: MilitaryBranch | ""; label: string }[] = [
  { value: "", label: "Select…" },
  { value: "army", label: "Army" },
  { value: "navy", label: "Navy" },
  { value: "air_force", label: "Air Force" },
  { value: "marine_corps", label: "Marine Corps" },
  { value: "coast_guard", label: "Coast Guard" },
  { value: "space_force", label: "Space Force" },
  { value: "national_guard", label: "National Guard" },
  { value: "reserve", label: "Reserve" },
  { value: "other", label: "Other" },
];

const CLEARANCES = ["", "None", "Confidential", "Secret", "Top Secret", "TS/SCI", "Other"].map((v) => ({
  value: v,
  label: v || "Select…",
}));

const RELOCATE = [
  { value: "", label: "Not sure yet" },
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

type BG = {
  branch: string;
  rank_paygrade: string;
  rating_mos_afsc: string;
  years_of_service: string;
  separation_date: string;
  clearance_level: string;
  deployments_commands: string;
  target_roles: string;
  target_industries: string;
  preferred_location: string;
  willing_to_relocate: string;
};

const EMPTY: BG = {
  branch: "",
  rank_paygrade: "",
  rating_mos_afsc: "",
  years_of_service: "",
  separation_date: "",
  clearance_level: "",
  deployments_commands: "",
  target_roles: "",
  target_industries: "",
  preferred_location: "",
  willing_to_relocate: "",
};

function ServiceBackgroundForm({ userId }: { userId: string }) {
  const [bg, setBg] = useState<BG>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase()
      .from("service_backgrounds")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (data)
          setBg({
            branch: data.branch ?? "",
            rank_paygrade: data.rank_paygrade ?? "",
            rating_mos_afsc: data.rating_mos_afsc ?? "",
            years_of_service: data.years_of_service?.toString() ?? "",
            separation_date: data.separation_date ?? "",
            clearance_level: data.clearance_level ?? "",
            deployments_commands: data.deployments_commands ?? "",
            target_roles: data.target_roles ?? "",
            target_industries: data.target_industries ?? "",
            preferred_location: data.preferred_location ?? "",
            willing_to_relocate:
              data.willing_to_relocate === null ? "" : data.willing_to_relocate ? "yes" : "no",
          });
        setLoaded(true);
      });
  }, [userId]);

  const set = (k: keyof BG) => (v: string) => setBg((b) => ({ ...b, [k]: v }));
  const t = (s: string) => s.trim() || null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const years = bg.years_of_service.trim() === "" ? null : Number(bg.years_of_service);
    if (years !== null && (!Number.isFinite(years) || years < 0 || years > 60))
      return setMsg({ ok: false, text: "Years of service should be a number between 0 and 60." });

    setSaving(true);
    const { error } = await supabase()
      .from("service_backgrounds")
      .upsert({
        user_id: userId,
        branch: (bg.branch || null) as MilitaryBranch | null,
        rank_paygrade: t(bg.rank_paygrade),
        rating_mos_afsc: t(bg.rating_mos_afsc),
        years_of_service: years === null ? null : Math.round(years * 10) / 10,
        separation_date: bg.separation_date || null,
        clearance_level: t(bg.clearance_level),
        deployments_commands: t(bg.deployments_commands),
        target_roles: t(bg.target_roles),
        target_industries: t(bg.target_industries),
        preferred_location: t(bg.preferred_location),
        willing_to_relocate: bg.willing_to_relocate === "" ? null : bg.willing_to_relocate === "yes",
      });
    setSaving(false);
    if (error) return setMsg({ ok: false, text: "Couldn't save. Please try again." });
    setMsg({ ok: true, text: "Saved. Thank you — this helps James prepare for your call." });
  }

  if (!loaded) return <p className="mt-6 text-muted">Loading…</p>;

  return (
    <form onSubmit={save} className="mt-6 space-y-4 rounded-xl border border-line bg-panel p-5">
      <div>
        <h2 className="font-semibold text-text">Service background</h2>
        <p className="mt-1 text-sm text-muted">
          Optional, but it helps James translate your experience before your consultation. Share only what
          you&apos;re comfortable with — nothing classified.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Branch" value={bg.branch} onChange={set("branch")} options={BRANCHES} />
        <TextField label="Rank / paygrade at separation" value={bg.rank_paygrade} onChange={set("rank_paygrade")} placeholder="e.g. E-6, O-3" max={60} />
        <TextField label="Rating / MOS / AFSC" value={bg.rating_mos_afsc} onChange={set("rating_mos_afsc")} placeholder="e.g. IT1, 25B, 3D0X2" max={120} />
        <TextField label="Years of service" value={bg.years_of_service} onChange={set("years_of_service")} type="number" inputMode="decimal" />
        <TextField label="Separation or retirement date" value={bg.separation_date} onChange={set("separation_date")} type="date" hint="Past or upcoming." />
        <SelectField label="Security clearance" value={bg.clearance_level} onChange={set("clearance_level")} options={CLEARANCES} />
      </div>
      <TextArea label="Notable deployments or commands" value={bg.deployments_commands} onChange={set("deployments_commands")} rows={3} max={4000} />
      <TextArea label="Civilian roles you're targeting" value={bg.target_roles} onChange={set("target_roles")} rows={2} max={2000} />
      <TextArea label="Industries you're interested in" value={bg.target_industries} onChange={set("target_industries")} rows={2} max={2000} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Preferred location" value={bg.preferred_location} onChange={set("preferred_location")} placeholder="e.g. Tampa Bay, FL or remote" max={200} />
        <SelectField label="Willing to relocate?" value={bg.willing_to_relocate} onChange={set("willing_to_relocate")} options={RELOCATE} />
      </div>
      <SaveRow saving={saving} msg={msg} label="Save service background" />
    </form>
  );
}

function SaveRow({ saving, msg, label }: { saving: boolean; msg: { ok: boolean; text: string } | null; label: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        disabled={saving}
        className="rounded-md bg-gold px-4 py-2.5 font-medium text-gold-ink hover:bg-gold-hover disabled:opacity-60"
      >
        {saving ? "Saving…" : label}
      </button>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-good" : "text-bad"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}

/* ---------------- delete account ---------------- */

function DeleteAccount() {
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove(e: React.FormEvent) {
    e.preventDefault();
    if (confirm !== "DELETE") return;
    setBusy(true);
    setError(null);
    const { error } = await supabase().functions.invoke("delete-account", { body: { confirm: "DELETE" } });
    if (error) {
      let text = "Your account couldn't be deleted right now. Please try again or contact James.";
      if (error instanceof FunctionsHttpError) {
        try {
          text = (await error.context.json()).error ?? text;
        } catch {
          /* keep default */
        }
      }
      setBusy(false);
      return setError(text);
    }
    await supabase().auth.signOut();
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`${BASE_PATH}/?account=deleted`);
  }

  return (
    <details className="mt-6 rounded-xl border border-bad/40 bg-panel p-5">
      <summary className="cursor-pointer font-semibold text-bad">Delete my account</summary>
      <form onSubmit={remove} className="mt-4 space-y-3">
        <p className="text-sm text-muted">
          This permanently deletes your account, your uploaded documents, your finished files, and your messages. It
          can&apos;t be undone. Download anything you want to keep first. You can&apos;t delete your account while an
          order is in progress.
        </p>
        <TextField label='Type DELETE to confirm' value={confirm} onChange={setConfirm} />
        {error && (
          <p role="alert" className="text-sm text-bad">
            {error}
          </p>
        )}
        <button
          disabled={busy || confirm !== "DELETE"}
          className="min-h-11 rounded-lg border border-bad px-4 font-semibold text-bad hover:bg-bad/10 disabled:opacity-40"
        >
          {busy ? "Deleting…" : "Permanently delete my account"}
        </button>
      </form>
    </details>
  );
}
