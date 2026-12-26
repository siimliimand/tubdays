/** Estonian dictionary. Source of truth for message keys; other locales must match its shape. */
export const et = {
  "site.name": "Kümblustünnide rendi portaal",
  "site.description": "Leia ja broneeri kümblustünn Eestis. Rendifirmade kataloog ühes kohas.",
  "home.heading": "Kümblustünnide rendi portaal",
  "home.comingSoon": "Tulekul",
  "home.intro": "Töötame selle nimel, et kümblustünni rentimine Eestis oleks lihtne. Tule varsti tagasi.",
  "admin.heading": "Haldus",
  "admin.signedInAs": "Sisse logitud",
  "admin.localDevelopment": "kohalik arendus",
  "admin.services": "Teenused",
  "map.screenReaderNote": "Kaart on illustratiivne. Sama info on loetelus.",
} as const;

export type MessageKey = keyof typeof et;
export type Messages = Record<MessageKey, string>;
