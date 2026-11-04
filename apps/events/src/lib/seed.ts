/** Dev seed events are hidden from the public site when HIDE_SEED_EVENTS is set. */
export function hideSeedEvents(): boolean {
  const v = process.env.HIDE_SEED_EVENTS?.trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}
