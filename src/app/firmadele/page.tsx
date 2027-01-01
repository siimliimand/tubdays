/* Draft texts: the owner reviews them before production. Promise only what already works. */
import type { Metadata } from "next";
import Link from "next/link";
import { TextPage } from "@/components/layout/TextPage";
import { buttonClass } from "@/components/ui/Button";
import { contentMetadata } from "@/lib/content/metadata";
import { message } from "@/lib/directory/format";
import { CONTACT_EMAIL } from "@/lib/directory/site";
import { PATHS } from "@/lib/seo/url";

export const metadata: Metadata = contentMetadata({
  path: PATHS.forCompanies,
  title: "Tünnirendi firmadele",
  description: "Ettevõtte leht TubDaysis on tasuta. Vaata, kuidas firmasid järjestame ja kuidas lehte üle võtta või parandada.",
});

export default function ForCompaniesPage() {
  return (
    <TextPage title="Rendifirmadele">
      <p>
        TubDays koondab Eesti tünnirendi firmad ühte kohta. Kui rendid kümblustünne, mullivanne või saunu, võib sinu
        firmal siin juba leht olla.
      </p>
      <h2>Kirje on tasuta</h2>
      <p>
        Ettevõtte lehe eest me raha ei küsi. Lehel on asukoht, teeninduspiirkond, tooted, avaldatud „alates“ hind ja
        kontaktid. Huviline võtab sinuga ühendust otse. Andmed, mida sa pole ise esitanud, oleme kogunud avalikest
        allikatest.
      </p>
      <h2>Kuidas järjestame</h2>
      <p>
        Järjestus on kõigile firmadele sama ja paremat kohta ei saa osta. Loevad tarne valitud asukohta, kaugus,
        firma kinnitatud andmed ja andmete täielikkus. <Link href={PATHS.ranking}>Täpsed reeglid</Link>.
      </p>
      <h2>Ülevõtmine, parandamine ja eemaldamine</h2>
      <p>
        <strong>Lehe ülevõtmine:</strong> ava oma ettevõtte leht ja vali „{message("account.link.claim")}“.
        Kui leht on juba üle võetud, logi sisse.
      </p>
      <p>
        <Link
          href="/sisene"
          prefetch={false}
          className={buttonClass("secondary", "!no-underline")}
        >
          {message("account.link.manage")}
        </Link>
      </p>
      <p>Muuks kirjuta meile oma ettevõtte e-posti aadressilt ja lisa firma nimi.</p>
      <ul>
        <li>
          <strong>Parandamine:</strong> kirjelda, mis on valesti või puudu.
        </li>
        <li>
          <strong>Eemaldamine:</strong> sinu soovil võtame lehe avalikult maha.
        </li>
        <li>
          <strong>Uus firma:</strong> kui sind loendis pole, saada asukoht, teeninduspiirkond, tooted ja kontaktid.
        </li>
      </ul>
      <p>
        <a
          href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(message("content.companies.subject"))}`}
          className={buttonClass("secondary", "!no-underline")}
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
