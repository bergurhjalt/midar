import type { EventStatus } from "@midar/db";

/** Staður eins og heimild lýsir honum. Án externalId er bara parað á slug (nafn). */
export type IngestVenue = {
  externalId?: string;
  name: string;
  address?: string;
  postalCode?: string;
  city?: string;
  lat?: number;
  lng?: number;
  url?: string;
};

export type IngestOrganizer = {
  externalId?: string;
  name: string;
  url?: string;
  email?: string;
};

export type IngestOccurrence = {
  startsAt: Date;
  endsAt?: Date;
  status?: EventStatus;
  /** Ef sýning er á öðrum stað en viðburðurinn almennt. */
  venue?: IngestVenue;
};

/** Normaliserað form sem hver scraper/adapter skilar. */
export type IngestEvent = {
  /** Heimild, t.d. "tix.is". */
  source: string;
  /** Stöðugt auðkenni viðburðar hjá heimildinni. */
  externalId: string;
  url?: string;
  title: string;
  description?: string;
  imageUrl?: string;
  status?: EventStatus;
  priceMin?: number;
  priceMax?: number;
  isFree?: boolean;
  venue?: IngestVenue;
  organizer?: IngestOrganizer;
  /** Category slugs; búnir til ef þeir eru ekki til. Nafn = slug ef ekki gefið. */
  categories?: { slug: string; name?: string }[];
  occurrences: IngestOccurrence[];
  /** Hrá gögn frá heimild, geymd í sources.raw. */
  raw?: unknown;
};

export type IngestResult = {
  eventId: string;
  created: boolean;
  unchanged: boolean;
  occurrences: number;
};
