// Goated: Joe's all-time favourite books, the tier above five stars (see
// GLOSSARY.md). The list lives in content/goated.json, in the order Joe gives.
// It is one file rather than a flag on each Book because an entry can be a
// whole series, and because the order is part of the list.

import fs from "fs";
import path from "path";
import { z } from "zod";
import { getBookListItems, type BookListItem } from "./books.ts";
import { countWords } from "./bookExtras.ts";
import { withoutSeries } from "./seriesTitle.ts";

export const MAX_MINI_REVIEW_WORDS = 80;

const goatedEntrySchema = z.strictObject({
  /** The series name. Needed when the entry covers more than one Book. */
  title: z.string().min(1).optional(),
  /** Slugs of the Books the entry covers, in reading order. */
  books: z.array(z.string().min(1)).min(1),
  /** Joe's own words, never written for him. */
  miniReview: z.string().trim().min(1),
});

export interface GoatedEntry {
  /** The first Book's slug. */
  id: string;
  title: string;
  author: string;
  miniReview: string;
  books: BookListItem[];
}

/** Validate the raw list against the Books on the site. Throws on anything wrong. */
export function parseGoated(raw: unknown, books: BookListItem[]): GoatedEntry[] {
  const bySlug = new Map(books.map((book) => [book.slug, book]));
  const seen = new Set<string>();

  return z
    .array(goatedEntrySchema)
    .parse(raw)
    .map((entry) => {
      const name = entry.title ?? entry.books[0];

      const entryBooks = entry.books.map((slug) => {
        const book = bySlug.get(slug);
        if (!book) throw new Error(`Goated "${name}" has "${slug}", which is not a Book on the site`);
        if (seen.has(slug)) throw new Error(`Goated has "${slug}" more than once`);
        seen.add(slug);
        return book;
      });

      if (entryBooks.length > 1 && !entry.title) {
        throw new Error(`Goated "${name}" covers ${entryBooks.length} Books, so it needs a title`);
      }

      const words = countWords(entry.miniReview);
      if (words > MAX_MINI_REVIEW_WORDS) {
        throw new Error(
          `Goated "${name}" has a mini review of ${words} words; the limit is ${MAX_MINI_REVIEW_WORDS}`,
        );
      }

      const [first] = entryBooks;
      return {
        id: first.slug,
        title: entry.title ?? withoutSeries(first.frontmatter.title),
        author: first.frontmatter.author,
        miniReview: entry.miniReview,
        books: entryBooks,
      };
    });
}

/** The Goated tier on /books, with its filter already on. */
export const GOATED_HREF = "/books?rating=goated";

const goatedFile = path.join(process.cwd(), "content/goated.json");

export function getGoated(): GoatedEntry[] {
  return parseGoated(JSON.parse(fs.readFileSync(goatedFile, "utf8")), getBookListItems());
}

/** The Goated entry that covers a Book, if there is one. */
export function goatedEntryFor(slug: string, entries: GoatedEntry[]): GoatedEntry | undefined {
  return entries.find((entry) => entry.books.some((book) => book.slug === slug));
}
