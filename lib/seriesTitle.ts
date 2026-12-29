// On its own, away from the loaders that read files, so client components can use it.

/** "Days Without End (Days Without End, #1)" → "Days Without End". Goodreads-style series suffix. */
export function withoutSeries(title: string): string {
  return title.replace(/\s*\([^()]*#\d+[^()]*\)$/, "");
}
