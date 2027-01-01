import type { ComponentProps } from "react";

export const CARD = "rounded-xl border border-line bg-white p-4";

export function Card({ className = "", ...props }: ComponentProps<"div">) {
  return <div className={`${CARD} ${className}`.trim()} {...props} />;
}
