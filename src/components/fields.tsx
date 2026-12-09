"use client";

export function TextField(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  placeholder?: string;
  hint?: string;
  required?: boolean;
  type?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  max?: number;
}) {
  const id = props.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {props.label}
        {props.required && <span className="text-danger"> *</span>}
      </label>
      <input
        id={id}
        type={props.type ?? "text"}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        disabled={props.disabled}
        placeholder={props.placeholder}
        inputMode={props.inputMode}
        maxLength={props.max}
        aria-describedby={props.hint ? `${id}-hint` : undefined}
        className="mt-1 block w-full rounded-md border border-line bg-paper px-3 py-2 shadow-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/30 disabled:bg-cream"
      />
      {props.hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
          {props.hint}
        </p>
      )}
    </div>
  );
}

export function TextArea(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  rows?: number;
  max: number;
}) {
  const id = props.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {props.label}
      </label>
      <textarea
        id={id}
        rows={props.rows ?? 3}
        value={props.value}
        maxLength={props.max}
        onChange={(e) => props.onChange(e.target.value)}
        disabled={props.disabled}
        className="mt-1 block w-full rounded-md border border-line bg-paper px-3 py-2 shadow-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/30 disabled:bg-cream"
      />
    </div>
  );
}

export function SelectField(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) {
  const id = props.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {props.label}
      </label>
      <select
        id={id}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        disabled={props.disabled}
        className="mt-1 block w-full rounded-md border border-line bg-paper px-3 py-2 shadow-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/30"
      >
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
