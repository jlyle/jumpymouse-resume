"use client";
import { useFormStatus } from "react-dom";

export type FormState =
  | {
      error?: string;
      success?: string;
      goto?: string;
      /** Values to put back in the form after a failed submit (React clears forms on submit). */
      fields?: Record<string, string>;
    }
  | undefined;

export function Field({
  label,
  name,
  type = "text",
  autoComplete,
  required,
  minLength,
  hint,
  defaultValue,
}: {
  label: string;
  name: string;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
  hint?: string;
  defaultValue?: string;
}) {
  const hintId = hint ? `${name}-hint` : undefined;
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        required={required}
        minLength={minLength}
        defaultValue={defaultValue}
        aria-describedby={hintId}
        className="mt-1 block w-full rounded-md border border-line bg-paper px-3 py-2 text-ink shadow-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/30"
      />
      {hint && (
        <p id={hintId} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({ children, pendingText }: { children: React.ReactNode; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-md bg-navy-900 px-4 py-2.5 font-medium text-cream hover:bg-navy-700 disabled:opacity-60"
    >
      {pending ? (pendingText ?? "Please wait…") : children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state?.error && !state?.success) return null;
  const isError = !!state.error;
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`rounded-md px-3 py-2 text-sm ${
        isError ? "bg-red-50 text-danger" : "bg-green-50 text-success"
      }`}
    >
      {state.error ?? state.success}
    </p>
  );
}
