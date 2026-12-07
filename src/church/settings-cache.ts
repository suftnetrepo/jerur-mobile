import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Keeps the last church settings the server returned. They decide which tabs
 * and screens exist, so without a copy an offline launch hid the bundled
 * Bible and hymns.
 */
const key = (churchKey: string) => `church-settings:${churchKey}`;

export async function withSavedSettings<T>(churchKey: string, fetchSettings: () => Promise<T>): Promise<T> {
  try {
    const settings = await fetchSettings();
    if (settings) await AsyncStorage.setItem(key(churchKey), JSON.stringify(settings)).catch(() => {});
    return settings;
  } catch (error) {
    // The server refusing the request (4xx) is an answer, not an outage.
    const status = (error as { response?: { status?: number } }).response?.status;
    if (status && status < 500) throw error;
    const saved = await AsyncStorage.getItem(key(churchKey)).catch(() => null);
    if (!saved) throw error;
    return JSON.parse(saved) as T;
  }
}
