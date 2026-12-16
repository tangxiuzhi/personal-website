import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { CONTENT_SERVICE } from "../js/model.js";
let counter = 0;
async function render(path, catalog, search = "", fail = false) {
  const dom = new JSDOM(
    await readFile(new URL("../" + path, import.meta.url), "utf8"),
    { url: "https://tangxiuzhi.com/" + path + search },
  );
  globalThis.document = dom.window.document;
  globalThis.window = dom.window;
  globalThis.location = dom.window.location;
  globalThis.fetch = async (url) => {
    assert.equal(url, CONTENT_SERVICE + "/api/content");
    return { ok: !fail, json: async () => catalog };
  };
  await import("../js/content.js?test=" + counter++);
  return dom.window.document;
}
test("article reader fetches hosted content and renders markup as text", async () => {
  const catalog = {
    version: 1,
    articles: [
      {
        id: "article-new",
        title: "新文章",
        summary: "介绍",
        body: "<img src=x onerror=alert(1)>\n\n第二段",
      },
    ],
    games: [],
  };
  const doc = await render("articles/read.html", catalog, "?id=article-new");
  assert.equal(doc.querySelector("#article-title").textContent, "新文章");
  assert.equal(doc.querySelector("#article-body img"), null);
  assert.match(doc.querySelector("#article-body").textContent, /<img/);
  assert.equal(doc.querySelector("#load-status").hidden, true);
});
test("uploaded game opens the backend file in a sandboxed player", async () => {
  const game = {
    id: "game-new",
    title: "新游戏",
    summary: "",
    url: "games/uploads/game-new.html",
    managedPath: "games/uploads/game-new.html",
  };
  const doc = await render(
    "games/play.html",
    { version: 1, articles: [], games: [game] },
    "?id=game-new",
  );
  const frame = doc.querySelector("#game-player iframe");
  assert.equal(frame.src, CONTENT_SERVICE + "/games/uploads/game-new.html");
  assert.ok(!frame.getAttribute("sandbox").includes("allow-same-origin"));
});
test("Under River Ferry offers the v28 browser build and preserves the classic player", async () => {
  const game = {
    id: "under-river-ferry",
    title: "暗河摆渡",
    summary: "月夜潜行",
    url: "games/uploads/under-river-ferry.html",
  };
  const catalog = { version: 1, articles: [], games: [game] };
  const latest = await render("games/play.html", catalog, "?id=under-river-ferry");
  assert.equal(
    latest.querySelector("#game-player a").href,
    "https://tangxiuzhi.com/games/under-river-ferry/v28/index.html",
  );
  const classic = await render(
    "games/play.html", catalog, "?id=under-river-ferry&edition=classic",
  );
  const frame = classic.querySelector("#game-player iframe");
  assert.equal(frame.src, CONTENT_SERVICE + "/games/uploads/under-river-ferry.html");
  assert.ok(!frame.getAttribute("sandbox").includes("allow-same-origin"));
});
test("manuscripts retain prose safely and link the original nested contents to chapters", async () => {
  const article = {
    id: "novel", title: "小说", summary: "", format: "markdown",
    body: "# 小说\n\n## 目录\n\n* **第一部　路上**\n  * 第一章　回城\n\n## 第一部　路上\n\n### 第一章　回城\n\n<script>alert(1)</script>\n\n最后一段。",
  };
  const doc = await render("articles/read.html", { version: 1, articles: [article], games: [] }, "?id=novel");
  const body = doc.querySelector("#article-body");
  assert.equal(doc.querySelectorAll("h1").length, 1);
  assert.equal(body.querySelectorAll("h2").length, 2);
  assert.equal(body.querySelectorAll("ul ul li").length, 1);
  for (const link of body.querySelectorAll('a[href^="#"]'))
    assert.equal(doc.querySelector(link.getAttribute("href")).textContent.replace(/\s/g, ""), link.textContent.replace(/\s/g, ""));
  assert.equal(body.querySelector("script"), null);
  assert.ok(body.textContent.includes("<script>alert(1)</script>"));
  assert.equal(body.lastElementChild.textContent, "最后一段。");
});
test("a long manuscript without contents gets a collapsible chapter directory", async () => {
  const article = { id: "novel", title: "小说", summary: "", format: "markdown",
    body: "# 小说\n\n" + Array.from({ length: 9 }, (_, i) => `### 第${i + 1}章\n\n第${i + 1}段正文。`).join("\n\n") };
  const doc = await render("articles/read.html", { version: 1, articles: [article], games: [] }, "?id=novel");
  assert.equal(doc.querySelector("details").open, false);
  assert.equal(doc.querySelectorAll('nav[aria-label="章节目录"] a').length, 9);
  assert.equal(doc.querySelector("#article-body").lastElementChild.textContent, "第9段正文。");
});
test("unavailable service reports failure without showing obsolete seed content", async () => {
  const doc = await render("games/index.html", null, "", true);
  assert.match(doc.querySelector("#load-status").textContent, /未能加载/);
  assert.equal(doc.querySelector("#game-list").childElementCount, 0);
});
test("static admin entrance forwards to the password service and has no token field", async () => {
  const doc = new JSDOM(
    await readFile(new URL("../admin/index.html", import.meta.url), "utf8"),
  ).window.document;
  assert.match(
    doc.querySelector('meta[http-equiv="refresh"]').content,
    /tangxiuzhi-content-admin/,
  );
  assert.equal(doc.querySelector("#github-token"), null);
});
