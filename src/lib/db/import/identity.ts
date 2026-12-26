/** Deciding whether two descriptions (CSV rows or database rows) are the same company. */

export interface Identity {
  name: string;
  registryCode?: string | null;
  website?: string | null;
  email?: string | null;
  phone?: string | null;
  facebook?: string | null;
  instagram?: string | null;
  lat: number;
  lng: number;
}

export function normalizeName(name: string): string {
  return name.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
}

const urlKey = (url: string) =>
  url
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, "")
    .replace(/\/+$/, "");

/** Contacts in a comparable form. */
function contactKeys(company: Identity): string[] {
  const { website, email, phone, facebook, instagram } = company;
  return [
    website && `web:${urlKey(website)}`,
    email && `email:${email.toLowerCase()}`,
    phone && `phone:${phone.replace(/\D/g, "").replace(/^(00)?372/, "")}`,
    facebook && `fb:${urlKey(facebook)}`,
    instagram && `ig:${urlKey(instagram)}`,
  ].filter((key): key is string => Boolean(key));
}

export function sharedContacts(a: Identity, b: Identity): number {
  const keys = new Set(contactKeys(b));
  return contactKeys(a).filter((key) => keys.has(key)).length;
}

export function hasContacts(company: Identity): boolean {
  return contactKeys(company).length > 0;
}

/** Within about 10 m. */
export function sameLocation(a: Identity, b: Identity): boolean {
  return Math.abs(a.lat - b.lat) < 0.0001 && Math.abs(a.lng - b.lng) < 0.0001;
}

export function registryConflict(a: Identity, b: Identity): boolean {
  return Boolean(a.registryCode && b.registryCode && a.registryCode !== b.registryCode);
}

/**
 * Confident match. A shared name alone is not enough: two companies may both be called "Tünnirent".
 * Location only counts when one side has no contacts to compare.
 */
export function isSameCompany(a: Identity, b: Identity): boolean {
  if (registryConflict(a, b)) return false;
  const sameName = normalizeName(a.name) === normalizeName(b.name);
  const contacts = sharedContacts(a, b) > 0;
  if (a.registryCode && a.registryCode === b.registryCode) return sameName || contacts;
  return sameName && (contacts || ((!hasContacts(a) || !hasContacts(b)) && sameLocation(a, b)));
}
