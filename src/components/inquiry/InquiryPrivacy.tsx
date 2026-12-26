/*
 * The section of /privaatsus about inquiries and backups. Draft: needs the owner's and a lawyer's
 * review before production (docs/05 §5.4). The 12 months is `RETENTION_MONTHS` in
 * `@/lib/inquiry/retention`; the 90 days is the backup job's.
 */
export function InquiryPrivacy() {
  return (
    <>
      <h2>Päringud rendifirmadele</h2>
      <p>
        Kui saadate rendifirma lehelt päringu, töötleme teie nime, e-posti aadressi, telefoninumbrit (kui lisate),
        soovitud kuupäevi, kohta, toodet, inimeste arvu ja sõnumit. Kasutame neid teie nõusoleku alusel päringu
        edastamiseks, teile koopia saatmiseks ja saatmisprobleemide lahendamiseks. Nõusoleku saate igal ajal tagasi
        võtta.
      </p>
      <p>
        Andmed saab rendifirma, kellele päringu saadate, ja ta vastutab nende edasise töötlemise eest ise. E-kirjad
        saadame ja päringuid hoiame Cloudflare’i teenustel. Robotite ja korduva saatmise tõkestamiseks kontrollib
        Cloudflare Turnstile teie brauserit; selleks töödeldakse muu hulgas IP-aadressi, mida meie ei salvesta.
      </p>
      <p>
        Päringu kustutame 12 kuu möödudes, teie soovil ka varem. Loendame, mitu päringut iga firma sai, ilma teie
        andmeteta.
      </p>
      <h2>Varukoopiad</h2>
      <p>
        Andmebaasist teeme iga päev varukoopia ja hoiame neid kuni 90 päeva. Kustutatud andmed võivad seega varukoopiates
        alles olla veel kuni 90 päeva.
      </p>
    </>
  );
}
