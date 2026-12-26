/* Draft. Fill or delete every `gap`, then set `published: true`. */
import type { Guide } from "@/lib/content/guides";

export const summerCottage: Guide = {
  slug: "tynni-rent-suvilasse",
  title: "Tünni rent suvilasse",
  description: "Mida kontrollida enne, kui tellid kümblustünni suvilasse: ligipääs, vesi, elekter ja äravool.",
  published: false,
  updated: "2026-12-26",
  body: [
    { text: "Suvilasse tellides tasub enne üle vaadata, kas tünni saab kohale tuua ja seal kasutada." },
    { heading: "Ligipääs" },
    {
      text: "Tünn tuuakse tavaliselt haagisega. Kui tee on kitsas, pehme või väravaga, räägi sellest firmale enne tellimist.",
    },
    { heading: "Vesi" },
    {
      text: "Tünni täitmiseks kulub palju vett. Kui vesi tuleb kaevust, kontrolli, kas kaevus jätkub vett, või küsi firmalt, kas nad saavad selle kaasa tuua.",
    },
    { gap: "kui palju liitreid vett tünni mahub ja kui kaua täitmine aega võtab" },
    { heading: "Elekter ja kütmine" },
    {
      text: "Puuküttega tünn ei vaja kütmiseks elektrit. Elektriküttega tünni või mullivanni jaoks küsi firmalt, millist ühendust on vaja.",
    },
    { heading: "Äravool" },
    {
      text: "Küsi, kes tünni tühjendab ja kuhu vesi lastakse. Kui vees on kasutatud keemiat, ei tohiks seda lasta veekogusse ega kaevu lähedale.",
    },
  ],
};
