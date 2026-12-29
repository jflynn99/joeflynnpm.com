// The rules for the One-liner, an optional piece of Book data (defined in
// GLOSSARY.md). `npm test` runs them over content/books.

export const MAX_ONE_LINER_WORDS = 40;

export interface BookExtrasRef {
  slug: string;
  frontmatter: { oneLiner?: unknown };
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Every problem with the Books' One-liners, as plain messages. */
export function bookExtrasErrors(books: BookExtrasRef[]): string[] {
  const errors: string[] = [];

  for (const { slug, frontmatter } of books) {
    const { oneLiner } = frontmatter;

    if (oneLiner !== undefined) {
      if (typeof oneLiner !== "string") {
        errors.push(`${slug}: oneLiner must be a string`);
      } else if (oneLiner.trim() === "") {
        errors.push(`${slug}: oneLiner is empty`);
      } else {
        const words = countWords(oneLiner);
        if (words > MAX_ONE_LINER_WORDS) {
          errors.push(
            `${slug}: oneLiner is ${words} words; the limit is ${MAX_ONE_LINER_WORDS}`,
          );
        }
      }
    }
  }

  return errors;
}
