// Example conversations on /echo: a few of Echo's saved answers from the Echo
// Gallery (content/echo-gallery.json), so a visitor can see what she is like
// without waiting a minute or spending a daily message. They are her real,
// unedited answers; this file only chooses which prompts to show.

import { formatSetDate, getEchoGallery, type EchoGallery } from "../echoGallery.ts";

/** Gallery prompt ids to show, in order. Each shows a different side of her. */
export const ECHO_EXAMPLE_IDS = [
  "g-04", // Who are you? (her trained identity)
  "g-01", // strawberry (she admits she doesn't know)
  "g-03", // capital of Australia (right answer, invented details)
  "g-11", // feathers or steel (confidently wrong)
  "g-18", // what to read after Dune (pure invention)
  "g-12", // banana backwards (short and strange)
] as const;

export interface EchoExample {
  id: string;
  prompt: string;
  answer: string;
  cutOff: boolean;
  /** Her answer to the same prompt before post-training, for contrast. */
  before: { answer: string; cutOff: boolean } | null;
  /** "17 November 2026" */
  date: string;
  model: string;
}

/** The chosen examples from the latest Answer Set. Missing ids fail loudly. */
export function echoExamples(gallery: EchoGallery | null): EchoExample[] {
  if (!gallery) return [];
  const latest = gallery.sets[gallery.sets.length - 1];
  const before = gallery.sets.length > 1 ? gallery.sets[0] : null;
  return ECHO_EXAMPLE_IDS.map((id) => {
    const answer = latest.answers.find((a) => a.id === id);
    if (!answer) throw new Error(`Echo example "${id}" is not in the ${latest.label} Answer Set`);
    const earlier = before?.answers.find((a) => a.id === id) ?? null;
    return {
      id,
      prompt: answer.prompt,
      answer: answer.answer,
      cutOff: answer.cutOff,
      before: earlier ? { answer: earlier.answer, cutOff: earlier.cutOff } : null,
      date: formatSetDate(latest.date),
      model: latest.model,
    };
  });
}

export function getEchoExamples(): EchoExample[] {
  return echoExamples(getEchoGallery());
}
