import { test } from "node:test";
import assert from "node:assert/strict";
import type { BookListItem } from "./books.ts";
import { getGoated, goatedEntryFor, parseGoated } from "./goated.ts";

function book(slug: string, title = slug): BookListItem {
  return {
    slug,
    hasReview: false,
    frontmatter: { title, author: "Frank Herbert", rating: 5, dateRead: "2020-01-01" },
  };
}

const books = [book("dune", "Dune (Dune Chronicles, #1)"), book("dune-messiah"), book("emma")];

function words(n: number): string {
  return Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
}

test("a single Book takes its own title, without the series suffix", () => {
  const [entry] = parseGoated([{ books: ["dune"], miniReview: "Sand." }], books);
  assert.equal(entry.title, "Dune");
  assert.equal(entry.author, "Frank Herbert");
  assert.equal(entry.id, "dune");
});

test("a series is one entry covering several Books, in the order given", () => {
  const entries = parseGoated(
    [{ title: "Dune", books: ["dune", "dune-messiah"], miniReview: "Sand." }],
    books,
  );
  assert.equal(entries.length, 1);
  assert.deepEqual(entries[0].books.map((b) => b.slug), ["dune", "dune-messiah"]);
});

test("a series without a title fails", () => {
  assert.throws(
    () => parseGoated([{ books: ["dune", "dune-messiah"], miniReview: "Sand." }], books),
    /covers 2 Books, so it needs a title/,
  );
});

test("the list keeps Joe's order and has no cap", () => {
  const many = Array.from({ length: 60 }, (_, i) => book(`book-${59 - i}`));
  const raw = many.map(({ slug }) => ({ books: [slug], miniReview: "Good." }));
  assert.deepEqual(parseGoated(raw, many).map((e) => e.id), many.map((b) => b.slug));
});

test("an entry for a Book that is not on the site fails", () => {
  assert.throws(
    () => parseGoated([{ books: ["ulysses"], miniReview: "Long." }], books),
    /"ulysses", which is not a Book on the site/,
  );
});

test("a Book listed twice fails", () => {
  const entry = { books: ["emma"], miniReview: "Witty." };
  assert.throws(() => parseGoated([entry, entry], books), /"emma" more than once/);
});

test("an empty mini review fails, as does one of 81 words, and 80 passes", () => {
  const withReview = (miniReview: string) => parseGoated([{ books: ["emma"], miniReview }], books);
  assert.throws(() => withReview("  "));
  assert.throws(() => withReview(words(81)), /81 words; the limit is 80/);
  assert.equal(withReview(words(80)).length, 1);
});

test("a Book finds the entry that covers it", () => {
  const entries = parseGoated(
    [{ title: "Dune", books: ["dune", "dune-messiah"], miniReview: "Sand." }],
    books,
  );
  assert.equal(goatedEntryFor("dune-messiah", entries)?.title, "Dune");
  assert.equal(goatedEntryFor("emma", entries), undefined);
});

test("content/goated.json is valid", () => {
  assert.ok(getGoated().length > 0);
});
