import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import {
  issueTitle,
  validateIssue,
  validateFeed,
  mergeIssue,
  sourceURL,
  issueMarkdown,
} from "../js/news-model.js";
const feed = JSON.parse(
  await readFile(new URL("../news/editions.json", import.meta.url), "utf8"),
);
const current = feed.editions[0];
test("published issue has a date-matched title and sources for every story", () => {
  assert.equal(validateFeed(feed), feed);
  assert.equal(current.title, issueTitle(current.date));
  assert.ok(current.items.every((item) => item.sources.length));
});
test("reject invalid calendar dates, mismatched headlines and unsafe source URLs", () => {
  assert.throws(() => issueTitle("2026-02-30"));
  assert.throws(() => validateIssue({ ...current, title: "wrong date" }));
  for (const value of [
    "javascript:alert(1)",
    "data:text/html,hello",
    "http://example.com",
    "https://user:secret@example.com",
  ])
    assert.throws(() => sourceURL(value));
});
test("publishing or correcting a date preserves all other editions without duplication", () => {
  const old = {
    ...structuredClone(current),
    date: "2026-11-28",
    title: issueTitle("2026-11-28"),
  };
  const merged = mergeIssue({ version: 1, editions: [old] }, current);
  assert.equal(merged.editions.length, 2);
  assert.deepEqual(merged.editions[1], old);
  const corrected = { ...structuredClone(current), intro: "修订后的导语" };
  const revision = mergeIssue(merged, corrected);
  assert.equal(revision.editions.length, 2);
  assert.equal(revision.editions[0].intro, corrected.intro);
  assert.deepEqual(revision.editions[1], old);
});
test("chat rendering contains the same stories, title and original links as the website", () => {
  const markdown = issueMarkdown(current);
  assert.equal(markdown.split("\n")[0], current.title);
  for (const story of current.items) {
    assert.ok(markdown.includes(story.summary));
    assert.ok(markdown.includes(story.why));
    for (const source of story.sources)
      assert.ok(markdown.includes(source.url));
  }
});
let sequence = 0;
async function render(data, search = "") {
  const dom = new JSDOM(
    await readFile(new URL("../news/index.html", import.meta.url), "utf8"),
    { url: "https://tangxiuzhi.com/news/index.html" + search },
  );
  globalThis.document = dom.window.document;
  globalThis.location = dom.window.location;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => structuredClone(data),
  });
  await import("../js/news.js?test=" + sequence++);
  return dom.window.document;
}
test("latest news renders in full with text-safe content and secure source links", async () => {
  const issue = structuredClone(current);
  issue.items[0].summary = "<img src=x onerror=alert(1)> 正文";
  const doc = await render({ version: 1, editions: [issue] });
  assert.equal(doc.querySelector("#news-title").textContent, issue.title);
  assert.equal(doc.querySelectorAll(".news-story").length, issue.items.length);
  assert.equal(doc.querySelector("#news-stories img"), null);
  assert.match(doc.querySelector("#news-stories").textContent, /<img/);
  for (const link of doc.querySelectorAll(".news-sources a")) {
    assert.equal(link.target, "_blank");
    assert.match(link.rel, /noopener/);
  }
  assert.equal(doc.querySelector("#news-status").hidden, true);
});
test("archive URL displays the requested prior edition and retains newest links", async () => {
  const old = {
    ...structuredClone(current),
    date: "2026-11-28",
    title: issueTitle("2026-11-28"),
  };
  const doc = await render(
    { version: 1, editions: [current, old] },
    "?date=2026-11-28",
  );
  assert.equal(doc.querySelector("#news-title").textContent, old.title);
  assert.equal(doc.querySelectorAll("#news-archive a").length, 2);
  assert.equal(doc.querySelector("#news-history").hidden, false);
});
test("an unknown date never silently displays a different edition", async () => {
  const doc = await render(feed, "?date=2026-01-01");
  assert.equal(doc.querySelector("#news-edition").hidden, true);
  assert.match(doc.querySelector("#news-status").textContent, /找不到/);
});
