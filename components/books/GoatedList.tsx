import Image from "next/image";
import Link from "next/link";
import type { GoatedEntry } from "@/lib/goated";
import { withoutSeries } from "@/lib/seriesTitle";

const linkClass = "text-accent hover:text-accent-hover transition-colors";

/** One link to the full review, or one per Book when the entry is a series. */
function EntryLinks({ entry }: { entry: GoatedEntry }) {
  if (entry.books.length === 1) {
    const [book] = entry.books;
    if (!book.hasReview) return null;
    return (
      <Link href={`/books/${book.slug}`} className={`mt-3 inline-block text-sm ${linkClass}`}>
        Read the full review →
      </Link>
    );
  }

  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label={`Books in ${entry.title}`}>
      {entry.books.map((book) => (
        <li key={book.slug}>
          <Link href={`/books/${book.slug}`} className={linkClass}>
            {withoutSeries(book.frontmatter.title)}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Entry({ entry }: { entry: GoatedEntry }) {
  const href = `/books/${entry.id}`;
  const cover = entry.books[0].frontmatter.coverImage;

  return (
    <li className="flex gap-5 py-8 first:pt-0 sm:gap-6">
      {/* The title links to the same page, so the cover stays out of the tab order. */}
      <Link href={href} tabIndex={-1} aria-hidden="true" className="w-24 shrink-0 sm:w-32">
        <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-card">
          {cover ? (
            <Image src={cover} alt="" fill className="object-cover" sizes="128px" unoptimized />
          ) : (
            <span className="absolute inset-0 flex items-end p-2 text-xs font-medium text-foreground/70">
              {entry.title}
            </span>
          )}
        </div>
      </Link>
      <div className="min-w-0">
        <h2 className="text-lg font-semibold leading-snug tracking-tight sm:text-xl">
          <Link href={href} className="hover:text-accent transition-colors">
            {entry.title}
          </Link>
        </h2>
        <p className="mt-1 text-sm text-muted">{entry.author}</p>
        <p className="mt-3 leading-7">{entry.miniReview}</p>
        <EntryLinks entry={entry} />
      </div>
    </li>
  );
}

/** The Goated tier on /books: a list with Mini Reviews in place of the cover grid. */
export function GoatedList({ entries }: { entries: GoatedEntry[] }) {
  if (entries.length === 0) {
    return <p className="py-12 text-center text-muted">No Goated books match those filters.</p>;
  }

  return (
    <ol className="max-w-3xl divide-y divide-border">
      {entries.map((entry) => (
        <Entry key={entry.id} entry={entry} />
      ))}
    </ol>
  );
}
