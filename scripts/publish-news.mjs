import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import {
  validateIssue,
  validateFeed,
  mergeIssue,
  issueMarkdown,
  NEWS_PATH,
  NEWS_URL,
} from "../js/news-model.js";
const args = process.argv.slice(2);
if (args.includes("--help")) {
  console.log(
    "Read one edition JSON on stdin. Flags: --dry-run (validate only), --verify (verify the deployed edition only). Authentication uses the existing GitHub CLI connection.",
  );
  process.exit(0);
}
let input = "";
for await (const chunk of process.stdin) input += chunk;
const issue = validateIssue(JSON.parse(input));
const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
if (issue.date > today) throw new Error("不能提前发布未来日期的新闻。");
if (args.includes("--verify")) {
  // curl honors the managed environment's HTTPS proxy settings.
  const response = spawnSync(
    "curl",
    [
      "--fail", "--silent", "--show-error", "--location", "--max-time", "25",
      "--proto", "=https", "--proto-redir", "=https",
      `https://tangxiuzhi.com/${NEWS_PATH}?verify=${Date.now()}`,
    ],
    { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 },
  );
  if (response.status !== 0) throw new Error(response.stderr.trim() || "线上目录读取失败。");
  const feed = validateFeed(JSON.parse(response.stdout));
  const published = feed.editions.find((entry) => entry.date === issue.date);
  if (JSON.stringify(published) !== JSON.stringify(issue))
    throw new Error(
      "线上尚未出现本次提交的完整新闻。请等待 GitHub Pages 部署完成后再核验。",
    );
  console.log(
    JSON.stringify({
      date: issue.date,
      published: true,
      url: `${NEWS_URL}?date=${issue.date}`,
    }),
  );
  process.exit(0);
}
if (args.includes("--dry-run")) {
  const feed = validateFeed(
    JSON.parse(
      await readFile(new URL("../news/editions.json", import.meta.url), "utf8"),
    ),
  );
  console.log(
    JSON.stringify({
      date: issue.date,
      valid: true,
      editions: mergeIssue(feed, issue).editions.length,
      markdown: issueMarkdown(issue),
    }),
  );
  process.exit(0);
}
const repo = "tangxiuzhi/personal-website",
  endpoint = `repos/${repo}/contents/${NEWS_PATH}`;
function gh(argv, payload) {
  const result = spawnSync("gh", argv, {
    encoding: "utf8",
    input: payload ? JSON.stringify(payload) : undefined,
    maxBuffer: 32 * 1024 * 1024,
  });
  if (result.status !== 0)
    throw new Error(result.stderr.trim() || "GitHub 操作失败。");
  return JSON.parse(result.stdout);
}
const file = gh(["api", endpoint + "?ref=main"]);
const blob =
  file.encoding === "base64"
    ? file
    : gh(["api", `repos/${repo}/git/blobs/${file.sha}`]);
const feed = validateFeed(
  JSON.parse(
    Buffer.from(blob.content.replace(/\s/g, ""), "base64").toString("utf8"),
  ),
);
const merged = mergeIssue(feed, issue);
const result = gh(["api", "--method", "PUT", endpoint, "--input", "-"], {
  message: `Publish daily news: ${issue.date}`,
  branch: "main",
  sha: file.sha,
  content: Buffer.from(JSON.stringify(merged, null, 2) + "\n").toString(
    "base64",
  ),
});
console.log(
  JSON.stringify({
    date: issue.date,
    commit: result.commit.sha,
    verification: "pending",
    url: `${NEWS_URL}?date=${issue.date}`,
  }),
);
