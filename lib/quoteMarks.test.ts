import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { hasTypedQuoteMarks } from "./quoteMarks.ts";

test("finds straight and curly marks", () => {
  assert.equal(hasTypedQuoteMarks(h("p", null, '"We need not be intimidated."')), true);
  assert.equal(hasTypedQuoteMarks(h("p", null, "“So much change”")), true);
});

test("finds marks inside emphasis and in later paragraphs", () => {
  assert.equal(hasTypedQuoteMarks(h("p", null, h("em", null, '"I know this much"'))), true);
  assert.equal(
    hasTypedQuoteMarks(["\n", h("p", { key: 1 }, "Echo:"), h("p", { key: 2 }, '"4 letters"')]),
    true
  );
});

test("a quote with no typed marks keeps the automatic pair", () => {
  assert.equal(hasTypedQuoteMarks(h("p", null, h("em", null, "It's a wonder"))), false);
  assert.equal(hasTypedQuoteMarks(h("p", null, "2 'r's")), false);
  assert.equal(hasTypedQuoteMarks(null), false);
});
