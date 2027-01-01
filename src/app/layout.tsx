import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { PortalChrome } from "@/components/layout/PortalChrome";
import { t } from "@/lib/i18n";
import { Analytics } from "./_components/analytics";

const inter = Inter({
  variable: "--font-inter",
  // `latin-ext` has š and ž.
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: t("site.name"),
  description: t("site.description"),
};

/**
 * React sends the parts of a page that depend on the request last, hidden, and a script moves them into place.
 * Without scripts they are shown where they are, above the footer. The layer is there to win over Tailwind's
 * own `[hidden]` rule: among important rules the earliest layer wins.
 */
const WITHOUT_SCRIPTS = `
@layer theme { [hidden][id^="S:"] { display: block !important } }
body > [id^="S:"] { padding: 0 1rem }
[data-loading] { display: none }
main { flex: none !important }
footer { order: 1 }`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="et" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <noscript>
          <style>{WITHOUT_SCRIPTS}</style>
        </noscript>
        <PortalChrome>
          <Header />
        </PortalChrome>
        {children}
        <PortalChrome>
          <Footer />
        </PortalChrome>
        {/* The path of a booking's page holds its secret token, which analytics must not see. */}
        <PortalChrome hiddenOn={["/broneering/"]}>
          <Analytics />
        </PortalChrome>
      </body>
    </html>
  );
}
