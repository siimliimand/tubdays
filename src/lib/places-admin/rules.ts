/** Rules for the text of a place page. */

export const MAX_TEXT_LENGTH = 3000;

/** The text as it is stored and shown. An empty string clears it. */
export function cleanText(input: string): string {
  return input.replace(/\r\n?/g, "\n").trim();
}

export interface PlaceText {
  name: string;
  text: string;
}

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const normalize = (value: string) => value.normalize("NFC").toLocaleLowerCase("et").replace(/\s+/g, " ");

/**
 * The text without case, spacing and the named places. A name is dropped with its case ending
 * ("Keilas", "Tallinnasse"), and a county's also in forms like "Harjumaal".
 */
function comparable(text: string, names: string[]): string {
  const stems = names.map((name) => escape(normalize(name).replace(/ maakond$/, "")));
  const named = new RegExp(`(?<!\\p{L})(?:${stems.join("|")})\\p{L}*`, "gu");
  return normalize(text).replace(named, "").replace(/\s/g, "");
}

/** The first other place with the same text, ignoring case, spacing and the two places' names. */
export function findDuplicate<Other extends PlaceText>(place: PlaceText, others: readonly Other[]): Other | undefined {
  return others.find((other) => {
    const names = [place.name, other.name];
    return comparable(place.text, names) === comparable(other.text, names);
  });
}
