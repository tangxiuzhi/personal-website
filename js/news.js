import { validateFeed, sourceURL } from "./news-model.js";
const $ = (id) => document.getElementById(id);
function paragraph(text, className = "") {
  const p = document.createElement("p");
  p.textContent = text;
  p.className = className;
  return p;
}
try {
  const response = await fetch(
    new URL("../news/editions.json", import.meta.url),
    { cache: "no-cache" },
  );
  if (!response.ok) throw new Error("目录读取失败");
  const feed = validateFeed(await response.json());
  const editions = [...feed.editions].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  if (!editions.length) {
    $("news-status").textContent = "暂无已发布的新闻选读。";
  } else {
    const requested = new URLSearchParams(location.search).get("date");
    const selected = requested
      ? editions.find((issue) => issue.date === requested)
      : editions[0];
    for (const issue of editions) {
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.href = `index.html?date=${issue.date}`;
      link.textContent = issue.title;
      if (issue === selected) link.setAttribute("aria-current", "page");
      li.append(link);
      $("news-archive").append(li);
    }
    $("news-history").hidden = editions.length < 2 && !requested;
    if (!selected) {
      $("news-status").textContent = "找不到这期新闻，请从往期选读中选择。";
    } else {
      document.title = selected.title + " · 唐修治";
      $("news-title").textContent = selected.title;
      const updated = new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(selected.publishedAt));
      $("news-meta").textContent = `约5分钟阅读 · ${updated}发布（北京时间）`;
      $("news-intro").textContent = selected.intro;
      for (const [index, item] of selected.items.entries()) {
        const section = document.createElement("section");
        section.className = "news-story";
        const h3 = document.createElement("h3");
        h3.textContent = `${index + 1}．${item.title}`;
        section.append(
          h3,
          paragraph(item.dateLabel, "news-date"),
          paragraph(item.summary),
          paragraph(item.why),
        );
        const sources = paragraph("来源：", "news-sources");
        for (const [i, source] of item.sources.entries()) {
          if (i) sources.append(document.createTextNode(" · "));
          const link = document.createElement("a");
          link.href = sourceURL(source.url);
          link.textContent = source.title;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          sources.append(link);
        }
        section.append(sources);
        $("news-stories").append(section);
      }
      $("news-edition").hidden = false;
      $("news-status").hidden = true;
    }
  }
} catch {
  $("news-status").textContent = "新闻暂时未能加载，请刷新后重试。";
}
