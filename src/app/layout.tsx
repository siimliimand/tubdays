import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { PortalChrome } from "@/components/layout/PortalChrome";
import { t } from "@/lib/i18n";
import { Analytics } from "./_components/analytics";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: t("site.name"),
  description: t("site.description"),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="et"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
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
