const unsavedPreferences = new Map<string, string>();

export function readPreference(key: string): string | null {
  const pending = unsavedPreferences.get(key);
  if (pending !== undefined) return pending;

  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writePreference(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
    unsavedPreferences.delete(key);
  } catch {
    unsavedPreferences.set(key, value);
  }
}

export function readBestScore(): number {
  const score = Number(readPreference("game-best-score"));
  return Number.isSafeInteger(score) && score >= 0 ? score : 0;
}
