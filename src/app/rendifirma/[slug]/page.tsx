import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClaimLink } from "@/components/account/ClaimLink";
import { BookButton } from "@/components/booking/BookButton";
import { AvailabilitySection } from "@/components/calendar/AvailabilitySection";
import { DataBadge } from "@/components/company/DataBadge";
import { PriceEstimator } from "@/components/estimate/PriceEstimator";
import { PriceText } from "@/components/company/PriceText";
import { ContactActions, TrackView } from "@/components/contact";
import { InquiryForm } from "@/components/inquiry/InquiryForm";
import { JsonLd } from "@/components/layout/JsonLd";
import EstoniaMap from "@/components/map/Map";
import type { MapOverlay } from "@/components/map/types";
import { PhotoGallery } from "@/components/photos/PhotoGallery";
import { getDirectoryCompany, priceFor, type DirectoryCompany } from "@/lib/directory";
import { formatEuro, message } from "@/lib/directory/format";
import { SITE, toMetadata, toSeoCompany } from "@/lib/directory/site";
import { estonianDate } from "@/lib/directory/today";
import { nearestPlace, PLACES, type ServiceArea } from "@/lib/geo";
import { companyJsonLd, pageMeta, PATHS } from "@/lib/seo";
import { getTilesUrl } from "@/lib/tiles/url";

// No Suspense above the lookup, so that an unknown company answers 404 and not 200.
export const instant = false;

interface Props {
  params: Promise<{ slug: string }>;
}

async function load({ params }: Props): Promise<DirectoryCompany> {
  return (await getDirectoryCompany((await params).slug)) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const company = await load(props);
  return toMetadata(pageMeta("company", { company: toSeoCompany(company) }, SITE));
}

export default async function CompanyPage(props: Props) {
  const company = await load(props);
  const now = estonianDate();
  const price = priceFor(company, now);
  const path = PATHS.company(company.slug);
  const location =
    company.address ??
    message("directory.company.near", { place: nearestPlace(company.base, "town")!.name });

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <JsonLd data={companyJsonLd(toSeoCompany(company, now), SITE.baseUrl, now)} />
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{company.name}</h1>
        <DataBadge verified={company.verified} lastCheckedAt={company.lastCheckedAt} />
      </header>

      <PhotoGallery slug={company.slug} />

      <BookButton slug={company.slug} />

      <section aria-labelledby="contact" className="flex flex-col gap-2">
        <h2 id="contact" className="text-xl font-semibold">
          {message("directory.company.contact")}
        </h2>
        <ContactActions slug={company.slug} from={path} contacts={company.contacts} />
        <TrackView slug={company.slug} from={path} />
      </section>

      {company.description && (
        <Section id="about" title={message("directory.company.about")}>
          <p className="whitespace-pre-line">{company.description}</p>
        </Section>
      )}

      <Section id="price" title={message("directory.company.price")}>
        <PriceText price={price} />
        <PriceEstimator slug={company.slug} />
      </Section>

      <Section id="products" title={message("directory.company.products")}>
        <Products company={company} now={now} />
      </Section>

      <AvailabilitySection slug={company.slug} />

      <Section id="location" title={message("directory.company.location")}>
        <p>{location}</p>
      </Section>

      <Section id="area" title={message("directory.company.area")}>
        <AreaText areas={company.serviceAreas} />
        {company.selfPickup && <p>{message("directory.card.selfPickup")}</p>}
        <EstoniaMap
          className="h-80 w-full"
          tilesUrl={getTilesUrl()}
          markers={[{ id: company.slug, name: company.name, ...company.base }]}
          overlay={overlay(company)}
        />
      </Section>

      <InquiryForm slug={company.slug} />

      <ClaimLink slug={company.slug} />
    </main>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="text-xl font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Products({ company, now }: { company: DirectoryCompany; now: ReturnType<typeof estonianDate> }) {
  if (company.products.length === 0) return <p>{message("directory.company.noProducts")}</p>;
  return (
    <ul className="list-disc pl-5">
      {company.products.map((product) => {
        const price = priceFor(company, now, product.type);
        return (
          <li key={product.name}>
            {product.name}
            {/* Imported names already say the capacity. */}
            {product.capacityPersons && !product.name.includes("inimest")
              ? `, ${message("directory.company.capacity", { count: product.capacityPersons })}`
              : ""}
            {price.kind === "from" && ` – ${message("directory.price.from", { price: formatEuro(price.amount) })}`}
          </li>
        );
      })}
    </ul>
  );
}

function AreaText({ areas }: { areas: ServiceArea[] }) {
  if (areas.length === 0) return <p>{message("directory.company.areaUnknown")}</p>;
  return areas.map((area, index) => (
    <p key={index}>
      {area.type === "radius" && message("directory.company.radius", { km: area.radiusKm })}
      {area.type === "county" &&
        message("directory.company.counties", {
          counties: area.countyCodes
            .map((code) => PLACES.find((place) => place.type === "county" && place.countyCode === code)?.name ?? code)
            .join(", "),
        })}
      {area.type === "polygon" && message("directory.company.polygon")}
    </p>
  ));
}

/** The map shows one shape: a drawn area if there is one, otherwise the widest radius. */
function overlay({ base, serviceAreas }: DirectoryCompany): MapOverlay | undefined {
  const polygon = serviceAreas.find((area) => area.type === "polygon");
  if (polygon) return { type: "geojson", data: polygon.polygon as Extract<MapOverlay, { type: "geojson" }>["data"] };
  const radiusKm = Math.max(0, ...serviceAreas.map((area) => (area.type === "radius" ? area.radiusKm : 0)));
  return radiusKm > 0 ? { type: "circle", center: base, radiusKm } : undefined;
}
