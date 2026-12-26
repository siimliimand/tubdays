/* Draft. Fill or delete every `gap`, then set `published: true`. */
import type { Guide } from "@/lib/content/guides";

export const capacity: Guide = {
  slug: "mitu-inimest-mahub-tynni",
  title: "Mitu inimest mahub tünni",
  description: "Kuidas valida õige suurusega kümblustünn: istekohad, läbimõõt ja mida firmalt küsida.",
  published: false,
  updated: "2026-12-26",
  body: [
    {
      text: "Tünnid on eri suuruses. Kui firma on mahutavuse teatanud, näed seda ettevõtte lehel toote juures; muul juhul küsi otse.",
    },
    { gap: "tavaline mahutavus tünni suuruse järgi (läbimõõt ja inimeste arv), koos allikaga" },
    { heading: "Kuidas valida" },
    {
      list: [
        "Loe kokku, mitu inimest tahab korraga tünnis istuda, mitte mitu on peol.",
        "Küsi, kas mahutavus on arvestatud mugavalt istudes või maksimumina.",
        "Arvesta, et suurem tünn vajab rohkem vett ja selle soojendamine võtab kauem aega.",
        "Kontrolli, kas suurem tünn mahub sinu valitud kohta ja sinna pääseb.",
      ],
    },
  ],
};
