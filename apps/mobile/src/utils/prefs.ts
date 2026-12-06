import * as FileSystem from 'expo-file-system';

/**
 * Tiny key/value persistence for interface preferences (locale, currency).
 * Separate from the financial data file so a corrupted preference can never
 * touch transactions, budgets or goals.
 */
export type PrefName = 'locale' | 'currency';

function prefUri(name: PrefName): string | null {
  return FileSystem.documentDirectory ? `${FileSystem.documentDirectory}moneyflow-${name}.txt` : null;
}

export async function loadPref(name: PrefName): Promise<string | null> {
  const uri = prefUri(name);
  if (!uri) return null;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) return null;
    const value = (await FileSystem.readAsStringAsync(uri)).trim();
    return value || null;
  } catch {
    return null;
  }
}

/** Serialized per key so rapid toggles cannot interleave writes. */
const queues = new Map<PrefName, Promise<void>>();

export function savePref(name: PrefName, value: string): void {
  const uri = prefUri(name);
  if (!uri) return;
  const previous = queues.get(name) ?? Promise.resolve();
  queues.set(
    name,
    previous.then(() => FileSystem.writeAsStringAsync(uri, value)).catch(() => undefined),
  );
}
