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
        Katseprogrammi lubatud firma saab lisaks broneeringusoove vastu võtta portaalis, oma kodulehel ja
        broneerimislingil. Teenus on tasuta.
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
      <h2>Broneerimine</h2>
      <p>
        Rendileping sõlmitakse kliendi ja teie firma vahel. Portaal on vahendaja, ei võta vastu makseid ega ole lepingu
        pool. Broneerimist sisse lülitades kohustute:
      </p>
      <ul>
        <li>vastama broneeringusoovile 24 tunni jooksul; vastamata soov aegub ja aeg vabaneb;</li>
        <li>hoidma tünnid, hinnad, ajad, kalendri ja tingimused õigena;</li>
        <li>täitma kinnitatud broneeringu kliendile näidatud hinna ja tingimustega;</li>
        <li>tühistama kinnitatud broneeringu ainult mõjuval põhjusel ja kirja panema põhjuse, mida klient näeb;</li>
        <li>täitma tarbija ees kehtivaid seadusest tulenevaid kohustusi ja lahendama kliendi kaebused.</li>
      </ul>
      <p>
        Teie kodulehel, broneerimislingil ja teie sisestatud broneeringute kirjades me teisi firmasid ei näita. Portaalist
        tulnud kliendile võime tagasi lükatud, aegunud või teie tühistatud soovi järel pakkuda teisi vabu pakkumisi.
      </p>
      <h2>Andmetöötlusleping</h2>
      <p>
        See osa on isikuandmete kaitse üldmääruse artikli 28 kohane leping. Kodulehel, broneerimislingil ja teie enda
        sisestatud broneeringute puhul olete teie kliendi andmete vastutav töötleja ja meie volitatud töötleja. Portaali
        kaudu saadetud soovi andmete eest vastutame meie kuni nende edastamiseni; teile jõudnud andmete edasise kasutamise
        eest vastutate teie.
      </p>
      <ul>
        <li>
          <strong>Sisu ja kestus:</strong> broneeringute vastuvõtmine ja haldamine nii kaua, kui teenust kasutate.
        </li>
        <li>
          <strong>Andmed ja isikud:</strong> teie klientide nimi, e-posti aadress, telefoninumber, tarneaadress,
          märkused ja broneeringu andmed.
        </li>
        <li>
          <strong>Juhised:</strong> töötleme andmeid ainult teie juhiste ja nende tingimuste järgi ega kasuta neid oma
          turunduseks. Teatame, kui juhis on meie hinnangul seadusega vastuolus.
        </li>
        <li>
          <strong>Turvalisus:</strong> andmetele pääsevad ligi ainult konfidentsiaalsuskohustusega isikud; kasutame
          asjakohaseid tehnilisi ja korralduslikke meetmeid.
        </li>
        <li>
          <strong>Alltöötlejad:</strong> Cloudflare, Inc. (majutus, andmebaas, e-post). Uuest alltöötlejast teatame 15
          päeva ette ja teil on õigus vastu väita.
        </li>
        <li>
          <strong>Abi:</strong> aitame vastata andmesubjekti taotlustele ning teatame isikuandmetega seotud rikkumisest
          põhjendamatu viivituseta, hiljemalt 48 tunni jooksul pärast teada saamist.
        </li>
        <li>
          <strong>Kustutamine:</strong> kustutame isikuandmed <Link href="/privaatsus">privaatsusteates</Link> kirjas
          tähtaegadel, teenuse lõppemisel teie soovil varem, pärast seda kui olete saanud neist koopia.
        </li>
        <li>
          <strong>Kontroll:</strong> anname teile teabe, mis on vajalik kohustuste täitmise kontrollimiseks, ja
          võimaldame mõistlikul viisil auditit.
        </li>
      </ul>
      <p>
        Teie kohustus on, et teil oleks andmete töötlemiseks õiguslik alus ja et kliente oleks sellest teavitatud.
      </p>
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
