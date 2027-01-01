/** Towns and areas by name, matched in the browser: they work while the address service does not. */
import { PLACES } from "@/data/places-ee";
import type { CustomerPoint } from "@/lib/geo/types";
import { roundCoordinate } from "./params";

/** A place to search around. `label` is absent for the position of the device. */
export interface Place {
  label?: string;
  point: CustomerPoint;
}

/** The largest towns come first in the list, as in `PLACES`. */
const SEARCHABLE = PLACES.filter((place) => place.type !== "county");

const fold = (text: string) => text.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** Names that begin with the text, whatever the case and accents: "parnu" finds Pärnu. All of them for no text. */
export function matchPlaces(text: string, limit: number): Place[] {
  const wanted = fold(text);
  return SEARCHABLE.filter((place) => fold(place.name).startsWith(wanted))
    .slice(0, limit)
    .map(({ name, lat, lng, countyCode }) => ({
      label: name,
      point: { lat: roundCoordinate(lat), lng: roundCoordinate(lng), countyCode },
    }));
}

/** The place whose whole name was typed. */
export function exactPlace(text: string): Place | undefined {
  return matchPlaces(text, SEARCHABLE.length).find((place) => fold(place.label!) === fold(text));
}
