import type { ComponentProps } from "react";

const BASE =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-5 py-2 font-semibold no-underline disabled:opacity-50";
const VARIANT = {
  primary: "bg-primary text-white",
  secondary: "border border-control bg-white text-ink hover:bg-tint",
};
export type ButtonVariant = keyof typeof VARIANT;

/** For a link that looks like a button: `<Link className={buttonClass()}>`. */
export const buttonClass = (variant: ButtonVariant = "primary", extra = "") => `${BASE} ${VARIANT[variant]} ${extra}`.trim();

export function Button({
  variant,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}
