/* Draft: needs the owner's and a lawyer's review before production (docs/05 §5.4). */
import type { Metadata } from "next";
import { AccountPrivacy } from "@/components/account/AccountPrivacy";
import { BookingPrivacy } from "@/components/booking/BookingPrivacy";
import { CalendarPrivacy } from "@/components/calendar/CalendarPrivacy";
import { InquiryPrivacy } from "@/components/inquiry/InquiryPrivacy";
import { MetricsPrivacy } from "@/components/metrics/MetricsPrivacy";
import { OutreachPrivacy } from "@/components/outreach/OutreachPrivacy";
import { TextPage } from "@/components/layout/TextPage";
import { CONTACT_EMAIL, SITE, toMetadata } from "@/lib/directory/site";
import { pageMeta } from "@/lib/seo";

const TITLE = "Privaatsus";

export const metadata: Metadata = toMetadata(
  pageMeta("legal", { path: "/privaatsus", title: TITLE, description: "Milliseid andmeid portaal töötleb ja miks." }, SITE),
);

export default function PrivacyPage() {
  const contact = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
  return (
    <TextPage title={TITLE} draft>
      <h2>Vastutav töötleja</h2>
      <p>[Juriidilise isiku nimi, registrikood ja aadress]. Kontakt: {contact}.</p>
      <h2>Külastajad</h2>
      <p>
        Portaali kasutamiseks ei ole vaja kontot. Loeme rendifirma lehe vaatamisi ja kontaktide avamisi (koduleht,
        telefoninumber, e-post, sotsiaalmeedia). Salvestame ainult firma, sündmuse liigi, lehe, kanali ja aja. Me ei
        salvesta IP-aadressi, brauseri andmeid ega muid külastajat tuvastavaid andmeid.
      </p>
      <h2>Aadressiotsing</h2>
      <p>
        Kui otsite aadressi järgi, saadab meie server teie sisestatud teksti Maa- ja Ruumiameti aadressiteenusele
        (In-ADS). Päringu vastust hoiame kuni 7 päeva vahemälus. IP-aadressi kasutame ainult päringute arvu
        piiramiseks ega salvesta seda. Seadme asukohta küsime ainult siis, kui vajutate vastavat nuppu.
      </p>
      <InquiryPrivacy />
      <BookingPrivacy />
      <AccountPrivacy />
      <CalendarPrivacy />
      <OutreachPrivacy />
      <MetricsPrivacy />
      <h2>Küpsised ja statistika</h2>
      <p>
        Külastatavust mõõdame Cloudflare Web Analyticsiga, mis ei kasuta küpsiseid. Reklaami- ega jälgimisküpsiseid me
        ei kasuta.
      </p>
      <h2>Volitatud töötleja</h2>
      <p>
        Portaal töötab Cloudflare, Inc. teenustel (majutus, andmebaas, failid, e-post). Andmebaas ja failid asuvad
        Euroopa Liidus. Päringute töötlemisel ja tehnilistes logides võivad andmed liikuda väljapoole ELi Cloudflare’i
        andmetöötluslepingu ja lepingu tüüptingimuste alusel.
      </p>
      <h2>Rendifirmade andmed</h2>
      <p>
        Avaldame firmade avalikest allikatest kogutud ärikontakte, asukohta, tooteid ja hindu õigustatud huvi alusel.
        Füüsilisest isikust ettevõtja andmed on isikuandmed. Teil on õigus andmetega tutvuda, neid parandada, töötlemisele
        vastu väita ja lasta need eemaldada: kirjutage aadressil {contact}.
      </p>
      <h2>Kaebused</h2>
      <p>
        Teil on õigus pöörduda <a href="https://www.aki.ee">Andmekaitse Inspektsiooni</a> poole.
      </p>
    </TextPage>
  );
}
