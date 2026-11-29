export const NEWS_PATH = "news/editions.json";
export const NEWS_URL = "https://tangxiuzhi.com/news/index.html";
export function issueTitle(date) {
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(Date.parse(date + "T00:00:00Z")) ||
    new Date(date + "T00:00:00Z").toISOString().slice(0, 10) !== date
  )
    throw new Error("新闻日期无效。");
  const [year, month, day] = date.split("-");
  return `${year}年${month}月${day}号新闻`;
}
function text(value, max, label) {
  if (typeof value !== "string" || !value.trim() || value.length > max)
    throw new Error(`${label}无效。`);
}
export function sourceURL(value) {
  if (typeof value !== "string") throw new Error("来源网址无效。");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password)
    throw new Error("来源网址必须是 HTTPS 地址。");
  return url.href;
}
export function validateIssue(issue) {
  if (!issue || issue.title !== issueTitle(issue.date))
    throw new Error("新闻标题必须与日期一致。");
  if (
    typeof issue.publishedAt !== "string" ||
    Number.isNaN(Date.parse(issue.publishedAt))
  )
    throw new Error("发布时间无效。");
  if (issue.readingMinutes !== 5)
    throw new Error("请按约五分钟的篇幅制作新闻。");
  text(issue.intro, 800, "导语");
  if (
    !Array.isArray(issue.items) ||
    issue.items.length < 1 ||
    issue.items.length > 10
  )
    throw new Error("新闻条目数量无效。");
  for (const item of issue.items) {
    text(item.title, 180, "条目标题");
    text(item.dateLabel, 160, "事件日期");
    text(item.summary, 4000, "新闻正文");
    text(item.why, 2400, "选读说明");
    if (
      !Array.isArray(item.sources) ||
      !item.sources.length ||
      item.sources.length > 5
    )
      throw new Error("新闻必须附可靠来源。");
    for (const source of item.sources) {
      text(source.title, 180, "来源名称");
      sourceURL(source.url);
    }
  }
  return issue;
}
export function validateFeed(feed) {
  if (!feed || feed.version !== 1 || !Array.isArray(feed.editions))
    throw new Error("新闻目录格式无效。");
  const dates = new Set();
  for (const issue of feed.editions) {
    validateIssue(issue);
    if (dates.has(issue.date)) throw new Error("新闻日期重复。");
    dates.add(issue.date);
  }
  return feed;
}
export function mergeIssue(feed, issue) {
  validateFeed(feed);
  validateIssue(issue);
  return {
    version: 1,
    editions: [
      issue,
      ...feed.editions.filter((old) => old.date !== issue.date),
    ].sort((a, b) => b.date.localeCompare(a.date)),
  };
}
export function issueMarkdown(issue) {
  validateIssue(issue);
  return [
    issue.title,
    "约5分钟读完。",
    issue.intro,
    ...issue.items.map(
      (item, i) =>
        `**${i + 1}．${item.title}**\n\n${item.dateLabel}\n\n${item.summary}\n\n${item.why}\n\n${item.sources.map((source) => `[${source.title}](${sourceURL(source.url)})`).join(" · ")}`,
    ),
  ].join("\n\n");
}
