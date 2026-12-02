// Render the manuscript's headings and paragraphs without interpreting HTML.
export function renderManuscript(container, source, title) {
  const doc = container.ownerDocument;
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const plain = (text) => text.replace(/\*\*(.*?)\*\*/g, "$1");
  const key = (text) => plain(text).replace(/\s/g, "");
  const headings = [];
  for (const [line, text] of lines.entries()) {
    const match = /^(#{1,6})\s+(.+)$/.exec(text);
    if (match && !(match[1] === "#" && match[2] === title))
      headings.push({ line, level: Math.max(2, match[1].length), text: match[2], id: `chapter-${headings.length + 1}` });
  }
  const byLine = new Map(headings.map((heading) => [heading.line, heading]));
  const targets = new Map(headings.map((heading) => [key(heading.text), heading.id]));
  function inline(element, text) {
    for (const part of text.split(/(\*\*[^*]+\*\*)/g)) {
      if (part.startsWith("**") && part.endsWith("**")) {
        const strong = doc.createElement("strong");
        strong.textContent = part.slice(2, -2);
        element.append(strong);
      } else element.append(doc.createTextNode(part));
    }
  }
  container.replaceChildren();
  container.classList.add("manuscript");
  if (headings.length > 8 && !headings.some((heading) => heading.text === "目录")) {
    const details = doc.createElement("details");
    details.className = "manuscript-toc";
    const summary = doc.createElement("summary");
    summary.textContent = "章节目录";
    const nav = doc.createElement("nav");
    nav.setAttribute("aria-label", "章节目录");
    const list = doc.createElement("ul");
    for (const heading of headings) {
      const item = doc.createElement("li");
      const link = doc.createElement("a");
      link.href = `#${heading.id}`;
      link.textContent = plain(heading.text);
      if (heading.level > 2) item.className = "toc-chapter";
      item.append(link);
      list.append(item);
    }
    nav.append(list);
    details.append(summary, nav);
    container.append(details);
  }
  let paragraph = [], lists = [];
  function flush() {
    if (!paragraph.length) return;
    const p = doc.createElement("p");
    inline(p, paragraph.join("\n"));
    container.append(p);
    paragraph = [];
  }
  for (const [index, line] of lines.entries()) {
    const heading = byLine.get(index);
    const bullet = /^(\s*)[*+-]\s+(.+)$/.exec(line);
    if (!bullet) lists = [];
    if (heading) {
      flush();
      const element = doc.createElement(`h${heading.level}`);
      element.id = heading.id;
      inline(element, heading.text);
      container.append(element);
    } else if (/^#\s+/.test(line) && line.slice(2) === title) {
      flush();
    } else if (/^\s*(?:---+|\*\*\*+)\s*$/.test(line)) {
      flush();
      container.append(doc.createElement("hr"));
    } else if (bullet) {
      flush();
      const indent = bullet[1].length;
      while (lists.length && lists.at(-1).indent > indent) lists.pop();
      if (!lists.length || lists.at(-1).indent < indent) {
        const list = doc.createElement("ul");
        (lists.at(-1)?.list.lastElementChild || container).append(list);
        lists.push({ indent, list });
      }
      const item = doc.createElement("li");
      const target = targets.get(key(bullet[2]));
      if (target) {
        const link = doc.createElement("a");
        link.href = `#${target}`;
        inline(link, bullet[2]);
        item.append(link);
      } else inline(item, bullet[2]);
      lists.at(-1).list.append(item);
    } else if (!line.trim()) flush();
    else paragraph.push(line);
  }
  flush();
}
