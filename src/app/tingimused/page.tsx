/* Draft: needs the owner's and a lawyer's review before production (docs/05 §5.9). */
import type { Metadata } from "next";
import { TextPage } from "@/components/layout/TextPage";
import { CONTACT_EMAIL, SITE, toMetadata } from "@/lib/directory/site";
import { pageMeta } from "@/lib/seo";

const TITLE = "Kasutustingimused";

export const metadata: Metadata = toMetadata(
  pageMeta("legal", { path: "/tingimused", title: TITLE, description: "Tünnirendi portaali kasutamise tingimused." }, SITE),
);

export default function TermsPage() {
  const contact = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
  return (
    <TextPage title={TITLE} draft>
      <h2>Portaali pidaja</h2>
      <p>[Juriidilise isiku nimi, registrikood ja aadress]. Kontakt: {contact}.</p>
      <h2>Mida portaal teeb</h2>
      <p>
        Portaal on Eesti kümblustünni rendifirmade kataloog. Portaal ise midagi ei rendi. Rendileping sõlmitakse teie ja
        rendifirma vahel ning firma vastutab teenuse, hinna ja tingimuste eest. Kasutamine on tasuta.
      </p>
      <h2>Andmed ja hinnad</h2>
      <p>
        Andmed pärinevad avalikest allikatest või firmalt endalt; iga firma juures on näidatud, kummast. „Alates“ hind on
        firma avaldatud madalaim hind kontrollimise kuupäeval, mitte pakkumine. Enne tellimist küsige hind ja tingimused
        firmalt üle.
      </p>
      <h2>Firmadele</h2>
      <p>
        Firma võib igal ajal paluda oma andmeid parandada, lehe üle võtta või eemaldada. Võime lehe peita või eemaldada,
        kui firma seda palub, tegevus on lõppenud, andmed on eksitavad või sisu rikub seadust. Põhjuse saadame firmale.
      </p>
      <p>
        Järjestamise alused on kirjas lehel <a href="/kuidas-jarjestame">Kuidas järjestame</a>.
      </p>
      <h2>Vigadest ja ebaseaduslikust sisust teatamine</h2>
      <p>
        Teatage aadressil {contact}, lisades lehe aadressi ja põhjenduse. Vastame ja anname oma otsusest teada. Sama
        aadressi kaudu saab esitada kaebusi.
      </p>
      <h2>Vastutus</h2>
      <p>
        Hoiame andmeid ajakohasena, kuid ei saa tagada, et need on alati täielikud ja õiged. Kohaldatakse Eesti õigust;
        tarbija seadusest tulenevad õigused jäävad kehtima.
      </p>
    </TextPage>
  );
}
