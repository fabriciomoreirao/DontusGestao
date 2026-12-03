// Preserve Array.find's first-match order when several identifiers match.
export function orderedLookup<T>(values: T[], keys: (value: T) => string[]) {
  const entries = new Map<string, { value: T; index: number }>();
  values.forEach((value, index) => {
    for (const key of keys(value))
      if (!entries.has(key)) entries.set(key, { value, index });
  });
  return (keys: string[]) => {
    let first: { value: T; index: number } | undefined;
    for (const key of keys) {
      const entry = entries.get(key);
      if (entry && (!first || entry.index < first.index)) first = entry;
    }
    return first?.value;
  };
}
