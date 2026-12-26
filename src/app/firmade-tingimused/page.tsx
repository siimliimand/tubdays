/*
 * Draft: needs the owner's and a lawyer's review before production (docs/05 §5.2 and §5.4, P2B and DSA).
 * Change TERMS_VERSION in `src/lib/account/terms.ts` together with this text.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { TextPage } from "@/components/layout/TextPage";
import { TERMS_VERSION } from "@/lib/account/terms";
import { formatDate } from "@/lib/directory/format";
import { CONTACT_EMAIL, SITE, toMetadata } from "@/lib/directory/site";
import { pageMeta, PATHS } from "@/lib/seo";

const TITLE = "Rendifirmade tingimused";

export const metadata: Metadata = toMetadata(
  pageMeta(
    "legal",
    { path: "/firmade-tingimused", title: TITLE, description: "Tingimused rendifirmale, kes võtab oma lehe üle." },
    SITE,
  ),
);

export default function CompanyTermsPage() {
  const contact = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
  return (
    <TextPage title={TITLE} draft>
      <p>Kehtivad alates {formatDate(TERMS_VERSION)}.</p>
      <h2>Teenus</h2>
      <p>
        Portaalis on Eesti tünnirendi firmade kataloog. Lehe üle võtnud firma saab hallata oma kirjeldust, kontakte,
        tooteid, „alates“ hindu, teeninduspiirkonda ja tarneinfot ning näha oma lehe vaatamiste ja klõpsude arvu.
        Teenus on tasuta.
      </p>
      <h2>Kes tohib lehe üle võtta</h2>
      <p>
        Lehe tohib üle võtta firma ise või isik, kellel on õigus firma nimel tegutseda. Omandit kontrollime koodiga, mille
        saadame firma avalikule e-posti aadressile, või helistades firma avalikul numbril. Kui selgub, et lehe võttis üle
        vale isik, eemaldame tema ligipääsu.
      </p>
      <h2>Teie andmed</h2>
      <p>
        Vastutate, et sisestatud andmed on õiged ja ajakohased ning et teil on õigus neid avaldada. Teie sisestatud
        hinnad näitame märkega „Ettevõtte esitatud“ koos kuupäevaga. Kui hinda pole 180 päeva jooksul kinnitatud, peidame
        selle. Te lubate meil sisestatud andmeid portaalis ja selle otsingumootoritele mõeldud kujul tasuta näidata. Õigus
        oma sisule jääb teile.
      </p>
      <p>Keelatud on ebaõige, eksitav, õigusvastane või teiste õigusi rikkuv sisu.</p>
      <h2>Järjestus</h2>
      <p>
        Firmade järjekorra põhimõtted on kirjas lehel <Link href={PATHS.ranking}>kuidas järjestame</Link>. Järjekohta ei
        saa osta ja ükski firma ei saa eelist.
      </p>
      <h2>Lehe piiramine, peatamine ja eemaldamine</h2>
      <p>
        Võime sisu peita või ligipääsu peatada, kui sisu rikub neid tingimusi või seadust, kui kontot kasutab õigustamata
        isik või kui andmed on eksitavad. Saadame teile põhjenduse e-kirjaga. Kui lõpetame teenuse osutamise teie firmale
        täielikult, teatame sellest vähemalt 30 päeva ette, välja arvatud seadusest tuleneva kohustuse, kiireloomulise
        turvariski või korduva rikkumise korral.
      </p>
      <p>Võite igal ajal paluda oma lehe eemaldada, kas halduslehel või e-kirjaga.</p>
      <h2>Andmed, millele teil on ligipääs</h2>
      <p>
        Näete ainult oma firma vaatamiste, klõpsude ja päringute arvu. Külastajaid tuvastavaid andmeid me statistikasse
        ei kogu. Kuidas käsitleme teie isikuandmeid, on kirjas <Link href="/privaatsus">privaatsusteates</Link>.
      </p>
      <h2>Tingimuste muutmine</h2>
      <p>
        Muudatustest teatame e-kirjaga vähemalt 15 päeva ette. Kui te muudatustega ei nõustu, võite konto ja lehe
        eemaldamist paluda.
      </p>
      <h2>Kaebused ja vaidlused</h2>
      <p>
        Kaebused ja otsuste vaidlustamine: {contact}. Vastame põhjendatult mõistliku aja jooksul. Lahendamata vaidluse
        korral kohaldatakse Eesti õigust ja asja arutab Eesti kohus.
      </p>
      <h2>Teenuse osutaja</h2>
      <p>[Juriidilise isiku nimi, registrikood ja aadress]. Kontakt: {contact}.</p>
    </TextPage>
  );
}
