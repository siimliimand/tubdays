/*
 * The section of /privaatsus about booking requests. Draft: needs the owner's and a lawyer's review
 * before production (docs/05 §5.4). The times are those of `@/lib/booking/retention` and the block
 * purge of `@/lib/booking-setup/purge`.
 */
export function BookingPrivacy() {
  return (
    <>
      <h2>Broneeringud</h2>
      <p>
        Broneeringusoovi saatmisel töötleme teie nime, e-posti aadressi, telefoninumbrit, tarneaadressi (kui valite
        tarne), märkusi, kuupäevi, toodet, lisasid ja hinda. Kasutame neid lepingu sõlmimise ettevalmistamiseks: soovi
        edastamiseks rendifirmale, e-kirjade saatmiseks ja meeldetuletusteks. Tarneaadressi otsime Maa- ja Ruumiameti
        aadressiteenusest (In-ADS).
      </p>
      <p>
        Andmed saab rendifirma, kellelt rendite. Portaali kaudu tehtud broneeringute puhul vastutame andmete eest meie,
        kuni need jõuavad firmale; firma kodulehelt, broneerimislingilt või firma enda sisestatud broneeringute puhul on
        vastutav töötleja rendifirma ja meie töötleme andmeid tema nimel. Selliseid andmeid me oma turunduseks ei
        kasuta.
      </p>
      <p>
        Kinnitamata soovi isikuandmed kustutame 24 tunni möödudes. Tagasi lükatud, aegunud ja tühistatud broneeringute
        isikuandmed kustutame 90 päeva pärast, teiste omad 12 kuud pärast rendi lõppu. Kuupäevad, hind ja broneeringu
        seis jäävad alles ilma teie andmeteta. Varukoopiates võivad kustutatud andmed säilida kuni 90 päeva.
      </p>
      <p>
        Rendifirma saab märkida kalendrisse aegu, mil ta ei rendi. Sellele lisatud vabatahtlikus märkuses võib olla
        inimese nimi; märkust ei näidata avalikult ja see kustutatakse 12 kuud pärast märgitud aja lõppu.
      </p>
    </>
  );
}
