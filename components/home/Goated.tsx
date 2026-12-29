import Image from "next/image";
import Link from "next/link";
import { GOATED_HREF, type GoatedEntry } from "@/lib/goated";

interface GoatedProps {
  entries: GoatedEntry[];
}

/** A row of covers from the Goated list, each linking to its Book. */
export function Goated({ entries }: GoatedProps) {
  if (entries.length === 0) return null;

  return (
    <section aria-labelledby="goated" className="py-4">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 id="goated" className="text-xs font-semibold uppercase tracking-widest text-muted">
          Goated · All-time favourite books
        </h2>
        <Link
          href={GOATED_HREF}
          className="shrink-0 text-sm text-accent hover:text-accent-hover transition-colors"
        >
          See them all →
        </Link>
      </div>

      <ul className="grid grid-cols-3 gap-4 sm:grid-cols-6">
        {entries.slice(0, 6).map((entry) => {
          const cover = entry.books[0].frontmatter.coverImage;
          return (
            <li key={entry.id}>
              <Link
                href={`/books/${entry.id}`}
                className="group relative block aspect-[2/3] overflow-hidden rounded-md bg-card"
              >
                {cover ? (
                  <Image
                    src={cover}
                    alt={entry.title}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                    sizes="(max-width: 640px) 30vw, 140px"
                    unoptimized
                  />
                ) : (
                  <span className="absolute inset-0 flex items-end p-2 text-xs font-medium">
                    {entry.title}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
