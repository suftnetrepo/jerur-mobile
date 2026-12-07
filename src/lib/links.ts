/**
 * The web address inside what an administrator typed. Some links hold a whole
 * pasted invitation message, which can't be opened as it stands.
 */
export function webLink(value?: string | null): string | null {
  const text = value?.trim();
  if (!text) return null;
  const found = text.match(/https?:\/\/[^\s<>"'*]+/i)?.[0];
  if (found) return found.replace(/[).,;]+$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(text) ? `https://${text}` : null;
}

/**
 * A Google Maps search for a place. The postal address comes first: saved
 * coordinates are in either order, depending on how the record was entered.
 */
export function mapLink(place: {
  completeAddress?: string;
  addressLine1?: string;
  town?: string;
  postcode?: string;
  coordinates?: number[];
}): string | null {
  const address = place.completeAddress?.trim()
    || [place.addressLine1, place.town, place.postcode].map((part) => part?.trim()).filter(Boolean).join(", ");
  const [lng, lat] = place.coordinates ?? [];
  const query = address ? encodeURIComponent(address) : lng !== undefined && lat !== undefined ? `${lat},${lng}` : "";
  return query ? `https://maps.google.com/?q=${query}` : null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

/**
 * The first of the church's addresses that could receive mail. There is no
 * built-in fallback: it would send one church's prayer requests to another.
 */
export function churchRecipient(addresses: (string | null | undefined)[]): string | undefined {
  return addresses.map((address) => address?.trim()).find((address): address is string => Boolean(address && EMAIL.test(address)));
}
