"use client";

import { useState } from "react";
import type { EchoExample } from "@/lib/echo/examples";

function Answer({ text, cutOff }: { text: string; cutOff: boolean }) {
  return (
    <p className="whitespace-pre-wrap text-sm leading-6">
      {text === "" ? <span className="italic text-muted">(nothing)</span> : text}
      {cutOff && <span className="ml-1 text-xs text-muted">[cut off at the token limit]</span>}
    </p>
  );
}

/**
 * Saved answers from the Echo Gallery, shown as they were given. Choosing one
 * makes no request and spends none of the daily messages.
 */
export function EchoExamples({ examples }: { examples: EchoExample[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const example = examples.find((ex) => ex.id === selected) ?? null;

  if (examples.length === 0) return null;

  return (
    <section aria-labelledby="echo-examples" className="mt-12 border-t border-border pt-8">
      <h2 id="echo-examples" className="text-lg font-semibold tracking-tight">
        Example conversations
      </h2>
      <p className="mt-1 text-sm text-muted">
        Her real answers, saved as she gave them and never edited. Reading one costs nothing and
        doesn&apos;t use your daily messages.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {examples.map((ex) => (
          <button
            key={ex.id}
            type="button"
            onClick={() => setSelected(ex.id === selected ? null : ex.id)}
            aria-pressed={ex.id === selected}
            className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
              ex.id === selected
                ? "border-accent bg-accent/10 text-foreground"
                : "border-border bg-card text-muted hover:border-accent/50 hover:text-foreground"
            }`}
          >
            {ex.prompt}
          </button>
        ))}
      </div>

      {example && (
        <div className="mt-6 space-y-4">
          <div className="flex justify-end">
            <p className="max-w-[85%] rounded-lg bg-accent/10 px-4 py-3 text-sm leading-6">{example.prompt}</p>
          </div>
          <div className="max-w-[85%] rounded-lg border border-border bg-card px-4 py-3">
            <Answer text={example.answer} cutOff={example.cutOff} />
          </div>
          <p className="text-xs text-muted">
            {example.model}, {example.date}. Saved with up to 256 tokens and without the
            anti-repeat guard the live chat uses, so loops show as she wrote them.
          </p>
          {example.before && (
            <details className="text-sm">
              <summary className="cursor-pointer text-muted hover:text-foreground">
                Her answer before post-training
              </summary>
              <div className="mt-2 max-w-[85%] rounded-lg border border-dashed border-border px-4 py-3 text-muted">
                <Answer text={example.before.answer} cutOff={example.before.cutOff} />
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
