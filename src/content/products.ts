/* Draft texts: the owner reviews them before production. State only what holds for every company. */
import type { ProductPageKey } from "@/lib/content/products";
import type { SeoFaq } from "@/lib/seo/types";

export interface ProductText {
  heading: string;
  /** Meta description, at most 160 characters. */
  description: string;
  intro: string;
  faqs: SeoFaq[];
}

const FROM_PRICE: SeoFaq = {
  question: "Mida tähendab „alates“ hind?",
  answer:
    "See on firma avaldatud madalaim hind. Transport, lisapäevad ja lisavarustus võivad sellele lisanduda, seega küsi täpne pakkumine ettevõttelt.",
};

export const PRODUCT_TEXTS: Record<ProductPageKey, ProductText> = {
  woodTub: {
    heading: "Puuküttega kümblustünni rent",
    description: "Puuküttega kümblustünne rentivad firmad Eestis: võrdle „alates“ hindu, teeninduspiirkondi ja kontakte.",
    intro:
      "Puuküttega tünni vett soojendab puudega köetav ahi, nii et kütmiseks pole elektrit vaja. Arvesta, et vee soojendamine võtab aega ja ahi vajab kütmise ajal tähelepanu.",
    faqs: [
      {
        question: "Mida küsida firmalt enne rentimist?",
        answer:
          "Küsi, kas küttepuud on hinna sees, kui palju maksab transport, kust saab vee ja kes tünni pärast tühjendab.",
      },
      {
        question: "Kas rendikohas peab olema vesi?",
        answer:
          "Tünn tuleb täita veega, seega mõtle enne läbi, kust selle saab. Küsi firmalt tünni mahtu ja kas nad saavad vee ise kaasa tuua.",
      },
      FROM_PRICE,
    ],
  },
  electricTub: {
    heading: "Elektriküttega tünni ja mullivanni rent",
    description: "Elektriküttega kümblustünne ja mullivanne rentivad firmad Eestis: võrdle hindu, piirkondi ja kontakte.",
    intro:
      "Elektriküttega tünni ja mullivanni soojendab elekter, nii et puid pole vaja ega ahju valvata. Rendikohas peab olema sobiv elektriühendus.",
    faqs: [
      {
        question: "Millist elektriühendust on vaja?",
        answer:
          "See sõltub seadmest. Küsi firmalt enne tellimist, millist pistikut ja kaitset on vaja, ning kontrolli, kas sinu rendikohas on see olemas.",
      },
      {
        question: "Kas tünnis on mullid?",
        answer:
          "Varustus on firmadel erinev ja nimetusi kasutatakse eri moodi. Küsi üle, kas mullid ja massaažidüüsid on olemas.",
      },
      FROM_PRICE,
    ],
  },
  mobileSauna: {
    heading: "Haagissauna rent",
    description: "Haagissaunu ja sauna-tünni komplekte rentivad firmad Eestis: võrdle hindu, piirkondi ja kontakte.",
    intro:
      "Haagissaun on haagisel saun, mille saab viia sinu valitud kohta. Siin on firmad, kes rendivad sauna või sauna koos tünniga.",
    faqs: [
      {
        question: "Kas saan saunale ise järele minna?",
        answer:
          "See sõltub firmast: loendis on märgitud, kelle juurde saab ise järele tulla. Kontrolli enne, kas sinu auto ja juhiluba lubavad seda haagist vedada.",
      },
      {
        question: "Millist kohta on vaja?",
        answer:
          "Haagis peab kohale pääsema ja seisma tasasel kandval pinnal. Küsi firmalt täpsed nõuded, ka selle kohta, kas on vaja elektrit või vett.",
      },
      FROM_PRICE,
    ],
  },
};
