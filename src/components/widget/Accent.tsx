/** The company's colour on the main button of the framed booking. Anything but `#rrggbb` is ignored. */
export function Accent({ color, children }: { color: unknown; children: React.ReactNode }) {
  if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) return children;
  const rgb = parseInt(color.slice(1), 16);
  // Black text on a light colour, white on a dark one. The same rule as in `public/widget/v1.js`.
  const light = 299 * (rgb >> 16) + 587 * ((rgb >> 8) & 255) + 114 * (rgb & 255) > 150_000;
  return (
    <div className="booking-accent contents">
      <style>{`.booking-accent button[type=submit]{background:${color};color:${light ? "#000" : "#fff"}}`}</style>
      {children}
    </div>
  );
}
