import type { ComponentProps, ReactNode } from "react";

/** One choice of a group, as a card that is tapped anywhere. The input keeps it usable by keyboard. */
export function OptionCard({
  type = "radio",
  title,
  detail,
  price,
  picture,
  ...input
}: Omit<ComponentProps<"input">, "title" | "className"> & {
  type?: "radio" | "checkbox";
  title: ReactNode;
  detail?: ReactNode;
  price?: ReactNode;
  picture?: ReactNode;
}) {
  return (
    <label className="flex min-h-11 items-center gap-3 rounded-lg border border-line bg-white p-3 has-checked:border-primary has-checked:bg-tint has-checked:ring-1 has-checked:ring-primary has-disabled:opacity-60 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary">
      <input type={type} className="size-5 shrink-0 focus-visible:outline-none" {...input} />
      {picture}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {detail && <span className="block text-sm text-muted">{detail}</span>}
      </span>
      {price && <span className="font-semibold whitespace-nowrap">{price}</span>}
    </label>
  );
}
