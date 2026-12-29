/* Draft texts: the owner reviews them before production. Promise only what already works. */
import type { Metadata } from "next";
import Link from "next/link";
import { TextPage } from "@/components/layout/TextPage";
import { contentMetadata } from "@/lib/content/metadata";
import { message } from "@/lib/directory/format";
import { CONTACT_EMAIL } from "@/lib/directory/site";
import { PATHS } from "@/lib/seo/url";

export const metadata: Metadata = contentMetadata({
  path: PATHS.forCompanies,
  title: "Tünnirendi firmadele",
  description: "Ettevõtte leht portaalis on tasuta. Vaadake, kuidas firmasid järjestame ja kuidas lehte üle võtta või parandada.",
});

export default function ForCompaniesPage() {
  return (
    <TextPage title="Rendifirmadele">
      <p>
        See portaal koondab Eesti tünnirendi firmad ühte kohta. Kui rendite kümblustünne, mullivanne või saunu, võib
        teie firmal siin juba leht olla.
      </p>
      <h2>Kirje on tasuta</h2>
      <p>
        Ettevõtte lehe eest me raha ei küsi. Lehel on asukoht, teeninduspiirkond, tooted, avaldatud „alates“ hind ja
        kontaktid. Huviline võtab teiega ühendust otse. Andmed, mida te pole ise esitanud, oleme kogunud avalikest
        allikatest.
      </p>
      <h2>Kuidas järjestame</h2>
      <p>
        Järjestus on kõigile firmadele sama ja paremat kohta ei saa osta. Loevad tarne valitud asukohta, kaugus,
        firma kinnitatud andmed ja andmete täielikkus. <Link href={PATHS.ranking}>Täpsed reeglid</Link>.
      </p>
      <h2>Ülevõtmine, parandamine ja eemaldamine</h2>
      <p>
        <strong>Lehe ülevõtmine:</strong> avage portaalis oma ettevõtte leht ja valige „{message("account.link.claim")}“.
        Kui leht on juba üle võetud, logige sisse.
      </p>
      <p>
        <Link
          href="/sisene"
          prefetch={false}
          className="inline-block rounded-lg border border-current px-4 py-2 font-semibold !no-underline"
        >
          {message("account.link.manage")}
        </Link>
      </p>
      <p>Muuks kirjutage meile oma ettevõtte e-posti aadressilt ja lisage firma nimi.</p>
      <ul>
        <li>
          <strong>Parandamine:</strong> kirjeldage, mis on valesti või puudu.
        </li>
        <li>
          <strong>Eemaldamine:</strong> teie soovil võtame lehe avalikult maha.
        </li>
        <li>
          <strong>Uus firma:</strong> kui teid loendis pole, saatke asukoht, teeninduspiirkond, tooted ja kontaktid.
        </li>
      </ul>
      <p>
        <a
          href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(message("content.companies.subject"))}`}
          className="inline-block rounded-lg border border-current px-4 py-2 font-semibold !no-underline"
        >
          {message("content.companies.contact")}
        </a>
      </p>
      <p>
        E-post: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </p>
    </TextPage>
  );
}
