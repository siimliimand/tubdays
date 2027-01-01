import { useId, type ReactNode } from "react";

/** The look of a text field, list or date. */
export const CONTROL =
  "w-full min-h-12 rounded-lg border border-control bg-white px-3 py-2 text-base font-normal aria-invalid:border-danger";

interface ControlProps {
  className: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

/** A labelled control with its hint and error. `children` gets the props that tie them together. */
export function Field({
  label,
  hint,
  error,
  className = "",
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: (props: ControlProps) => ReactNode;
}) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {label}
        {children({
          className: CONTROL,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": described || undefined,
        })}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
