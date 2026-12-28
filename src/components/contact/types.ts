export interface ContactFlags {
  website: boolean;
  phone: boolean;
  email: boolean;
  facebook: boolean;
  instagram: boolean;
}

export interface TrackViewProps {
  slug: string;
  /** Path of the page the visitor is on. */
  from: string;
}

export interface ContactActionsProps extends TrackViewProps {
  contacts: ContactFlags;
  /** For a page in a frame: the sites behind the links refuse to be framed. */
  newTab?: boolean;
}
