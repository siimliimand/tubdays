"use client";

/** The days and the total the visitor has on a company page, shared by its calculator and its main button. */
import Link from "next/link";
import { createContext, useContext, useState, type ReactNode } from "react";
import { BottomBar } from "@/components/ui/BottomBar";
import { buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatDays, formatEuro, message } from "@/lib/directory/format";
import { visibleById } from "@/lib/dom";
import { PATHS } from "@/lib/seo/url";

export interface Rental {
  /** The first and the last rental day. */
  from: string;
  to: string;
  mode: "delivery" | "pickup";
  /** Cents. Only from confirmed prices. */
  total?: number;
}

const Shown = createContext<Rental | undefined>(undefined);
const Show = createContext<(rental?: Rental) => void>(() => {});

export const useShowRental = () => useContext(Show);

export function RentalScope({ children }: { children: ReactNode }) {
  const [rental, setRental] = useState<Rental>();
  return (
    <Show value={setRental}>
      <Shown value={rental}>{children}</Shown>
    </Show>
  );
}

/**
 * The price and the main action of a company page: a bar that stays in view on a phone, a card beside the
 * text on a wide screen. Without a total it shows `price`, and contact when the company takes no bookings.
 */
export function MainAction({
  slug,
  price,
  booking,
  place,
}: {
  slug: string;
  /** The public price in words. */
  price: string;
  booking: boolean;
  place: "bar" | "card";
}) {
  const rental = useContext(Shown);
  const total = rental?.total;
  const title = total === undefined ? price : formatEuro(total);
  const detail = rental && total !== undefined ? message(`estimate.card.${rental.mode}`) : undefined;

  const className = buttonClass("primary", place === "bar" ? "min-h-13 shrink-0" : "min-h-13");
  const action = booking ? (
    <Link href={bookingUrl(slug, rental)} prefetch={false} className={className}>
      {rental
        ? message("directory.company.bookDays", { days: formatDays(rental.from, rental.to) })
        : message("booking.button")}
    </Link>
  ) : (
    <a
      href="#contact"
      className={className}
      onClick={(event) => {
        const contact = visibleById("contact");
        if (!contact) return;
        event.preventDefault();
        contact.scrollIntoView();
      }}
    >
      {message("directory.company.contactAction")}
    </a>
  );

  if (place === "bar") {
    return (
      <div className="contents lg:hidden">
        <BottomBar title={title} detail={detail}>
          {action}
        </BottomBar>
      </div>
    );
  }
  return (
    <Card className="flex flex-col gap-3">
      <div>
        <p className="text-2xl font-bold">{title}</p>
        {detail && <p className="text-sm text-muted">{detail}</p>}
      </div>
      {action}
    </Card>
  );
}

function bookingUrl(slug: string, rental?: Rental): string {
  const path = `${PATHS.company(slug)}/broneeri`;
  if (!rental) return path;
  const params = new URLSearchParams({ kuupaev: rental.from, ...(rental.to > rental.from && { kuni: rental.to }) });
  return `${path}?${params}`;
}
