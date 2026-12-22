/**
 * Readable flag ("1") that this device has saved something. The saved-ids request only runs when it is
 * there, so a first visit makes no API call. Set by POST /api/v1/saved; the proxy sets it once for a
 * device that saved before the flag existed. Holds no id. Its own module so client code can import it.
 */
export const SAVED_FLAG_COOKIE = "midar_saved";
export const SAVED_FLAG_MAX_AGE = 60 * 60 * 24 * 365 * 2;
