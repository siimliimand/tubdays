import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClaimLink } from "@/components/account/ClaimLink";
import { AvailabilitySection } from "@/components/calendar/AvailabilitySection";
import { CompanyPicture } from "@/components/company/CompanyPicture";
import { DataBadge } from "@/components/company/DataBadge";
import { PriceEstimator } from "@/components/estimate/PriceEstimator";
import { priceSource, PriceText } from "@/components/company/PriceText";
import { MainAction, RentalScope } from "@/components/company/Rental";
import { ContactActions, TrackView } from "@/components/contact";
import { InquiryForm } from "@/components/inquiry/InquiryForm";
import { JsonLd } from "@/components/layout/JsonLd";
import EstoniaMap from "@/components/map/Map";
import type { MapOverlay } from "@/components/map/types";
import { PhotoGallery } from "@/components/photos/PhotoGallery";
import { isBookingOpen } from "@/lib/booking/open";
import { getDirectoryCompany, priceFor, type DirectoryCompany } from "@/lib/directory";
import { formatEuro, message, priceLabel } from "@/lib/directory/format";
import { SITE, toMetadata, toSeoCompany } from "@/lib/directory/site";
import { estonianDate } from "@/lib/directory/today";
import { freshRates } from "@/lib/estimate/calculate";
import type { Extra, LocalDate } from "@/lib/pricing";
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
  const booking = await isBookingOpen(company.slug);
  const priced = freshRates(company, now).length > 0;
  const action = {
    slug: company.slug,
    booking,
    price:
      price.kind === "from"
        ? message("directory.price.from", { price: formatEuro(price.amount) })
        : message("directory.price.ask"),
  };

  return (
    <RentalScope>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pt-6 lg:px-8 lg:py-10">
        <JsonLd data={companyJsonLd(toSeoCompany(company, now), SITE.baseUrl, now)} />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-12">
          <div className="flex min-w-0 flex-col gap-8">
            <header className="flex items-center gap-4">
              {/* With photos the gallery below is the picture. */}
              {!company.photo && <CompanyPicture company={company} className="size-22 shrink-0 lg:size-28" />}
              <div className="min-w-0">
                <h1 className="text-2xl font-bold tracking-tight text-balance lg:text-4xl">{company.name}</h1>
                <p className="text-muted">{location}</p>
                <DataBadge verified={company.verified} lastCheckedAt={company.lastCheckedAt} />
              </div>
            </header>

            <PhotoGallery slug={company.slug} />

            <AvailabilitySection slug={company.slug} />

            <Section id="price" title={message(priced ? "estimate.calculator.heading" : "directory.company.price")}>
              {priced ? <PriceEstimator slug={company.slug} /> : <PriceText price={price} />}
            </Section>

            <Section id="products" title={message("directory.company.products")}>
              <Products company={company} now={now} extras={priced ? company.pricing!.extras : []} />
              {priced && <p className="text-sm text-muted">{priceSource(price)}</p>}
            </Section>

            <Section id="contact" title={message("directory.company.contact")}>
              <ContactActions slug={company.slug} from={path} contacts={company.contacts} />
              <TrackView slug={company.slug} from={path} />
            </Section>

            <InquiryForm slug={company.slug} />

            {company.description && (
              <Section id="about" title={message("directory.company.about")}>
                <p className="whitespace-pre-line">{company.description}</p>
              </Section>
            )}

            <Section id="area" title={message("directory.company.area")}>
              <AreaText areas={company.serviceAreas} />
              {company.selfPickup && <p>{message("directory.card.selfPickup")}</p>}
              <EstoniaMap
                className="h-80 w-full overflow-hidden rounded-xl"
                tilesUrl={getTilesUrl()}
                markers={[{ id: company.slug, name: company.name, ...company.base, label: priceLabel(price) }]}
                overlay={overlay(company)}
              />
            </Section>

            <ClaimLink slug={company.slug} />
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-6">
              <MainAction {...action} place="card" />
            </div>
          </aside>
        </div>
        <div className="h-8 lg:hidden" />
        <MainAction {...action} place="bar" />
      </main>
    </RentalScope>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex scroll-mt-4 flex-col gap-3">
      <h2 id={id} className="text-xl font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Products({ company, now, extras }: { company: DirectoryCompany; now: LocalDate; extras: readonly Extra[] }) {
  if (company.products.length === 0) return <p>{message("directory.company.noProducts")}</p>;
  const rows = [
    ...company.products.map((product) => {
      const price = priceFor(company, now, product.type);
      // Imported names already say the capacity.
      const capacity = product.capacityPersons && !product.name.includes("inimest");
      return {
        name: capacity
          ? `${product.name}, ${message("directory.company.capacity", { count: product.capacityPersons! })}`
          : product.name,
        price: price.kind === "from" ? message("directory.price.from", { price: formatEuro(price.amount) }) : "",
      };
    }),
    ...extras.map((extra) => ({
      name: extra.name,
      price: `${formatEuro(extra.price)} ${message(`estimate.extras.${extra.priceType}`)}`,
    })),
  ];
  return (
    <ul>
      {rows.map(({ name, price }, index) => (
        <li key={index} className="flex justify-between gap-4 border-b border-line py-2.5 last:border-b-0">
          <span>{name}</span>
          <span className="text-right font-semibold whitespace-nowrap">{price}</span>
        </li>
      ))}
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
