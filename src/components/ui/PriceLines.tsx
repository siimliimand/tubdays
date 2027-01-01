import type { ReactNode } from "react";
import { formatEuro } from "@/lib/directory/format";

/** What a price is made of, and its total. Amounts are in cents. */
export function PriceLines({
  caption,
  lines,
  totalLabel,
  total,
}: {
  caption?: ReactNode;
  lines: readonly { label: string; total: number }[];
  totalLabel: string;
  total: number;
}) {
  return (
    <table className="w-full tabular-nums">
      {caption && <caption className="pb-1 text-left font-semibold">{caption}</caption>}
      <tbody>
        {lines.map((line, i) => (
          <tr key={i}>
            <th scope="row" className="py-1 pr-3 text-left font-normal">
              {line.label}
            </th>
            <td className="py-1 text-right whitespace-nowrap">{formatEuro(line.total)}</td>
          </tr>
        ))}
        <tr className="border-t border-line font-bold">
          <th scope="row" className="pt-2 pr-3 text-left">
            {totalLabel}
          </th>
          <td className="pt-2 text-right whitespace-nowrap">{formatEuro(total)}</td>
        </tr>
      </tbody>
    </table>
  );
}
