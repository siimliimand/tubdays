import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getEnv } from "@/lib/env";
import { getTilesUrl } from "@/lib/tiles/url";
import { MapDemo } from "./demo";

export const metadata: Metadata = { title: "Map (dev)", robots: { index: false, follow: false } };

/** Manual test page for the map component. Not available in production. */
export default function DevMapPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-8">
      <Suspense>
        <DevMap />
      </Suspense>
    </main>
  );
}

async function DevMap() {
  await connection(); // read the environment per request, not at build time
  if (String(getEnv().ENVIRONMENT) === "production") notFound();
  return <MapDemo tilesUrl={getTilesUrl()} />;
}
