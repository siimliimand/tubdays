/* Draft: needs the owner's and a lawyer's review before production (docs/05 §5.2). */
import type { Metadata } from "next";
import { TextPage } from "@/components/layout/TextPage";
import { CONTACT_EMAIL, SITE, toMetadata } from "@/lib/directory/site";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = toMetadata(pageMeta("ranking", {}, SITE));

export default function RankingPage() {
  return (
    <TextPage title="Kuidas järjestame rendifirmasid" draft>
      <p>
        Vaikimisi järjestus („parim vaste“) on kõigile firmadele sama. Võrdleme järgmisi näitajaid just selles
        järjekorras: järgmine näitaja loeb ainult siis, kui eelmised on võrdsed.
      </p>
      {/* Must say what src/lib/directory/rank.ts does, in the same order. */}
      <ol>
        <li>
          <strong>Tarne:</strong> kas firma toob tünni valitud asukohta.
        </li>
        <li>
          <strong>Kaugus:</strong> linnulennuline kaugus firma asukohast, lähemad eespool.
        </li>
        <li>
          <strong>Kinnitatud andmed:</strong> firma, kes on oma andmed ise esitanud või lehe üle võtnud, on eespool.
        </li>
        <li>
          <strong>Andmete täielikkus:</strong> kirjeldus, kontakt, koduleht, hind, teeninduspiirkond ja tooted.
        </li>
        <li>
          <strong>Saadavus on teada:</strong> firma on ühendanud kalendri, mida portaal on viimase ööpäeva jooksul
          tervikuna lugenud. Loeb ainult see, kas saadavus on teada, mitte see, kas firma on vaba või hõivatud.
        </li>
      </ol>
      <p>
        Kui kõik viis on võrdsed, järjestame lehe aadressi tähestiku järgi. Kui asukohta pole valitud, jäävad tarne ja
        kaugus arvestamata.
      </p>
      <h2>Kohta ei saa osta</h2>
      <p>
        Paremat järjekohta ei saa raha eest ega kokkuleppega. Tasulisi paigutusi portaalis ei ole. Portaali ei halda
        ükski rendifirma ja ühtegi firmat ei kohelda teistest erinevalt.
      </p>
      <p>
        Kui te ise valite hinna või kauguse järgi sorteerimise, kehtib teie valik vaikimisi järjestuse asemel.
      </p>
      <p>
        Hinna järgi sorteerimine võrdleb kõigi firmade „alates“ hinda. Hinnangulist kogusummat, milles on ka tarne ja
        kohustuslikud lisad, näitame ainult neil firmadel, kes on oma hinnad kinnitanud, ja see järjekorda ei muuda.
      </p>
      <h2>Küsimused ja kaebused</h2>
      <p>
        Kirjutage aadressil <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </TextPage>
  );
}
