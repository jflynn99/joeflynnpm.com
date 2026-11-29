import { test } from "node:test";
import assert from "node:assert/strict";
import { answerOf, deltaOf, parseSse } from "./client.ts";
import { ECHO_EXAMPLE_IDS, echoExamples, getEchoExamples } from "./examples.ts";
import { ECHO_REFUSALS, parseVerdict, pickRefusal, screenMessage, transcriptForScreen } from "./screen.ts";
import { parseEchoGallery } from "../echoGallery.ts";

// --- screen ---

test("only a clear ALLOW lets a message through", () => {
  assert.equal(parseVerdict("ALLOW"), "allow");
  assert.equal(parseVerdict(" allow.\n"), "allow");
  assert.equal(parseVerdict("BLOCK"), "block");
  assert.equal(parseVerdict(""), "block");
  assert.equal(parseVerdict("I think ALLOW"), "block");
  assert.equal(parseVerdict("ALLOWED? no, BLOCK"), "block");
});

test("refusals are picked from the fixed list", () => {
  assert.equal(pickRefusal(0), ECHO_REFUSALS[0]);
  assert.equal(pickRefusal(0.999), ECHO_REFUSALS[ECHO_REFUSALS.length - 1]);
  assert.ok(ECHO_REFUSALS.includes(pickRefusal() as (typeof ECHO_REFUSALS)[number]));
});

test("the screen sees the whole conversation and which message is latest", () => {
  const text = transcriptForScreen(
    [
      { role: "user", content: "hi" },
      { role: "assistant", content: "hello" },
    ],
    "and now?",
  );
  assert.match(text, /Visitor: hi\n\nEcho: hello\n\nVisitor \(LATEST\): and now\?/);
});

// --- client ---

test("parseSse splits complete events and keeps the unfinished tail", () => {
  const { events, rest } = parseSse(
    'event: generating\ndata: ["He"]\n\nevent: heartbeat\ndata: null\n\nevent: complete\ndata: ["Hello"]\n\nevent: gen',
  );
  assert.deepEqual(events, [
    { event: "generating", data: '["He"]' },
    { event: "heartbeat", data: "null" },
    { event: "complete", data: '["Hello"]' },
  ]);
  assert.equal(rest, "event: gen");
});

test("parseSse copes with CRLF line endings", () => {
  const { events } = parseSse('event: complete\r\ndata: ["ok"]\r\n\r\n');
  assert.deepEqual(events, [{ event: "complete", data: '["ok"]' }]);
});

test("answerOf reads the first output, and nothing else", () => {
  assert.equal(answerOf('["I was made by Joe.", null]'), "I was made by Joe.");
  assert.equal(answerOf("null"), null);
  assert.equal(answerOf("not json"), null);
});

test("deltaOf returns only the new text", () => {
  assert.equal(deltaOf("", "Hi"), "Hi");
  assert.equal(deltaOf("Hi", "Hi there"), " there");
  assert.equal(deltaOf("Hi there", "Hi there"), "");
  assert.equal(deltaOf("Hello", "Help"), "");
});

// --- examples ---

test("the chosen examples exist in the committed gallery", () => {
  const examples = getEchoExamples();
  assert.deepEqual(
    examples.map((e) => e.id),
    [...ECHO_EXAMPLE_IDS],
  );
  for (const e of examples) assert.ok(e.prompt.length > 0);
});

test("examples come from the latest Answer Set, with the before answer alongside", () => {
  const set = (label: string, answer: string) => ({
    label,
    date: "2026-11-15",
    model: "m",
    settings: { temperature: 0.6, topK: 50, maxTokens: 256, seed: 42, device: "d" },
    answers: ECHO_EXAMPLE_IDS.map((id) => ({ id, prompt: `p ${id}`, answer: `${answer} ${id}`, cutOff: false })),
  });
  const gallery = parseEchoGallery({ sets: [set("before", "old"), set("after", "new")] });
  const [first] = echoExamples(gallery);
  assert.equal(first.answer, `new ${ECHO_EXAMPLE_IDS[0]}`);
  assert.equal(first.before?.answer, `old ${ECHO_EXAMPLE_IDS[0]}`);
  assert.deepEqual(echoExamples(null), []);
});

test("screenMessage passes on a real verdict", async () => {
  assert.equal(await screenMessage([], "hi", async () => "ALLOW"), "allow");
  assert.equal(await screenMessage([], "hi", async () => "BLOCK"), "block");
  assert.equal(await screenMessage([], "hi", async () => "maybe?"), "block");
});

test("screenMessage reports unavailable when the screen can't run", async () => {
  const original = console.error;
  console.error = () => {};
  try {
    const verdict = await screenMessage([], "hi", async () => {
      throw new Error("Your credit balance is too low");
    });
    assert.equal(verdict, "unavailable");
  } finally {
    console.error = original;
  }
});
