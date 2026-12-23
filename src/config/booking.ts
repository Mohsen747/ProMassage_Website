/**
 * Online booking on our own site (Pointe-Claire / Hymus location).
 *
 * THE single switch. While `false`:
 *   - every Book Now button links straight to the Kirkland JaneApp page
 *     (`siteConfig.ctas.bookingUrl`), with no location chooser;
 *   - `/book` redirects to that same JaneApp page;
 *   - the public booking actions (directory, slots, submit) refuse requests.
 *
 * Existing appointments keep working: confirmation and cancellation pages,
 * cancellation, and every admin page are not affected. Nothing is deleted, so
 * setting this back to `true` restores on-site booking as it was.
 */
export const POINTE_CLAIRE_ONLINE_BOOKING_ENABLED = false;

/** Read through a function so tests can switch it per case. */
export function isPointeClaireBookingEnabled(): boolean {
  return POINTE_CLAIRE_ONLINE_BOOKING_ENABLED;
}
