import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * What per-church data on this device is filed under. The server encrypts
 * `externalId` afresh for every search result, so choosing the same church
 * again gave a new one and orphaned whatever had been saved.
 */
export function churchStorageId(church?: { _id?: string; externalId?: string } | null): string {
  return church?._id || church?.externalId || "";
}

/** Reads a church's item, moving one filed under its earlier externalId. */
export async function readChurchItem(key: (id: string) => string, id: string, externalId?: string): Promise<string | null> {
  const value = await AsyncStorage.getItem(key(id));
  if (value !== null || !externalId || externalId === id) return value;
  const earlier = await AsyncStorage.getItem(key(externalId));
  if (earlier !== null) await AsyncStorage.setItem(key(id), earlier);
  return earlier;
}
