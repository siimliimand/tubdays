import type { ReactNode } from "react";

/**
 * A price and the main action, kept in view while the page scrolls. It is sticky, not fixed: at the end
 * of the page it stands below the content instead of covering it. Put it last in the page's column.
 *
 * `framed`: in the widget the frame is as tall as its content, so there is nothing to stick to.
 */
export function BottomBar({
  title,
  detail,
  framed = false,
  children,
}: {
  title: ReactNode;
  detail?: ReactNode;
  framed?: boolean;
  children: ReactNode;
}) {
  const place = framed ? "" : "sticky bottom-0 z-10 -mx-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]";
  return (
    <div className={`flex items-center justify-between gap-3 border-t border-line bg-white py-3 ${place}`.trim()}>
      <div className="min-w-0">
        <p className="text-xl font-bold">{title}</p>
        {detail && <p className="text-sm text-muted">{detail}</p>}
      </div>
      {children}
    </div>
  );
}
