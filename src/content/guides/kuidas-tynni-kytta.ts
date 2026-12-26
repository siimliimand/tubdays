/* Draft. Fill or delete every `gap`, then set `published: true`. */
import type { Guide } from "@/lib/content/guides";

export const heating: Guide = {
  slug: "kuidas-tynni-kytta",
  title: "Kuidas tünni kütta",
  description: "Puuküttega kümblustünni kütmine samm-sammult ja mida ohutuse jaoks silmas pidada.",
  published: false,
  updated: "2026-12-26",
  body: [
    { text: "Iga ahi on veidi erinev, seega järgi kõigepealt rendifirma juhiseid. Üldine järjekord on allpool." },
    { heading: "Kütmine" },
    {
      list: [
        "Täida tünn veega. Ära süüta ahju enne, kui vett on juhises nõutud tasemeni.",
        "Kasuta kuiva küttepuud.",
        "Lisa puid vähehaaval ja ära jäta tuld pikalt järelevalveta.",
        "Sega vett aeg-ajalt: soe vesi koguneb ülemisse kihti.",
        "Kata tünn kaanega, et soojus ei lahkuks.",
        "Enne sisseminekut sega vesi läbi ja kontrolli temperatuuri.",
      ],
    },
    { gap: "kui kaua vee soojendamine aega võtab, suvel ja talvel" },
    { gap: "kui palju puid ühe kütmise jaoks kulub" },
    { gap: "soovitatav vee temperatuur ja kõrgeim ohutu temperatuur, koos allikaga" },
    { heading: "Ohutus" },
    {
      list: [
        "Ära jäta lapsi tünni ega selle lähedale järelevalveta.",
        "Ära mine kuuma vette purjuspäi.",
        "Ahi ja korsten on kuumad ka pärast tule kustumist.",
        "Kui sul on terviseprobleeme, küsi enne kuumas vees istumist arstilt nõu.",
      ],
    },
  ],
};
