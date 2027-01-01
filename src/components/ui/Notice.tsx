import type { ComponentProps } from "react";

const TONE = {
  info: "border-line bg-tint",
  warn: "border-warn bg-warn-tint",
  error: "border-danger bg-white text-danger",
};

/** A boxed message. Give it `role="alert"` or `role="status"` when it appears after an action. */
export function Notice({ tone = "info", className = "", ...props }: ComponentProps<"div"> & { tone?: keyof typeof TONE }) {
  return <div className={`rounded-lg border p-3 text-sm ${TONE[tone]} ${className}`.trim()} {...props} />;
}
