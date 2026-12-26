/** The section of /privaatsus about linked calendars. */
export function CalendarPrivacy() {
  return (
    <>
      <h2>Rendifirmade kalendrid</h2>
      <p>
        Firma võib lisada lingi oma kalendrile, et portaal saaks näidata, millal ta on vaba. Loeme linki iga 15 minuti
        järel ja salvestame ainult hõivatud ajad. Sündmuste pealkirju, kirjeldusi, osalejaid ega muid andmeid me ei
        salvesta; pealkirju vaatame lugemise hetkel ainult siis, kui firma on märksõnadega filtri seadnud. Linki hoiame
        krüpteeritult. Kui firma lingi eemaldab, kustutame nii lingi kui ka hõivatud ajad; varukoopiates võib
        krüpteeritud link säilida kuni 90 päeva.
      </p>
    </>
  );
}
