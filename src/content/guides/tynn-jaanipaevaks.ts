/* Draft. Fill or delete every `gap`, then set `published: true`. */
import type { Guide } from "@/lib/content/guides";

export const jaanipaev: Guide = {
  slug: "tynn-jaanipaevaks",
  title: "Tünn jaanipäevaks",
  description: "Kuidas rentida kümblustünni jaanipäevaks: millal küsida, mida firmalt uurida ja kuidas koht ette valmistada.",
  published: false,
  updated: "2026-12-26",
  body: [
    { text: "Jaanipäevaks soovivad tünni paljud korraga, seega küsi pakkumist aegsasti: kuupäevad võivad ette täis saada." },
    { gap: "kui kaua ette tasub jaanipäevaks broneerida (küsi rendifirmadelt)" },
    { heading: "Mida firmalt küsida" },
    {
      list: [
        "Kas soovitud kuupäev on vaba?",
        "Mitmeks päevaks tünn antakse ja kas pühade ajal on hind teine?",
        "Kui palju maksab transport sinu asukohta?",
        "Kas küttepuud on hinna sees?",
        "Kes tünni täidab, tühjendab ja puhastab?",
      ],
    },
    { heading: "Koha ettevalmistamine" },
    {
      list: [
        "Vali tasane ja kandev pind: veega täidetud tünn on väga raske.",
        "Veendu, et auto koos haagisega pääseb kohale.",
        "Mõtle läbi, kust saab vee ja kuhu selle pärast lasta.",
        "Puuküttega tünni puhul hoia ahi eemal hoonetest ja kergesti süttivatest asjadest.",
      ],
    },
    { gap: "kui kaugel hoonetest peab puuküttega ahi olema (allikas: Päästeamet)" },
  ],
};
