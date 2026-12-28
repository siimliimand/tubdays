/** UIDs of events the portal exports end in `@` and this. The import skips them (no echo). */
export const PORTAL_UID_DOMAIN = "tubdays.com";

export const isPortalUid = (uid: string) => uid.toLowerCase().endsWith(`@${PORTAL_UID_DOMAIN}`);
