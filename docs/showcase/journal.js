"use strict";

const byId = (id) => document.getElementById(id);
const notes = [
  {
    date: byId("date").dateTime,
    zh: [byId("title").textContent, byId("body").textContent],
    en: ["The walk before sunset", "Half a podcast to the sea. Headphones off, a cold beer, then sunset.\n\nThe rest can wait for tomorrow’s walk."],
  },
  {
    date: "2026-02-23",
    zh: ["合上书的时候", "有些句子读到一半就会心一笑。也有些话，在书里读着很有道理，合上书，放回生活里，却怎么也想不通。"],
    en: ["Closing the book", "Some sentences make me smile halfway through. Others make perfect sense on the page, but as soon as I close the book, I can’t make them fit into the life I know."],
  },
  {
    date: "2025-06-26",
    zh: ["咖啡馆里的苹果", "一颗苹果，一栋小小的模型房子，窗边那把挑了很久的椅子。\n\n开一间咖啡馆，好像也把自己想过的日子摆了出来。"],
    en: ["The apple in the café", "An apple, a tiny model house, a carefully chosen chair by the window.\n\nOpen a café and you put your idea of a good life out on display."],
  },
];

let index = 0;
let writing = false;
const englishURL = () => new URLSearchParams(location.search).get("lang") === "en";
let english = englishURL();
const draft = byId("draft");
const copy = document.querySelectorAll("[data-en]");
const labels = document.querySelectorAll("[data-label]");
const screenshots = document.querySelectorAll("#screens img");
const readingLinks = document.querySelectorAll("footer a[href^='./']");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const paper = document.querySelector(".paper");
const notebook = byId("notebook");
const search = byId("find");
const backToSearch = byId("back-to-search");
const destinations = document.querySelectorAll('a:not([href^="#"])');
let selectedQuery = "";
let feedbackTimer;
let cleared = "";
const choose = (zh, en) => english ? en : zh;
const localDate = () => {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join("-");
};

function render() {
  const note = notes[index];
  const date = writing ? localDate() : note.date;
  const [title, body] = english ? note.en : note.zh;
  byId("kind").textContent = writing ? choose("试写一页", "Your draft") : choose("示例笔记", "Sample note");
  byId("date").dateTime = date;
  byId("date").textContent = new Date(date + "T12:00").toLocaleDateString(
    choose("zh-CN", "en-US"), { year: "numeric", month: "long", day: "numeric" },
  );
  highlight(byId("title"), title, selectedQuery);
  highlight(byId("body"), body, selectedQuery);
  byId("number").textContent = (index + 1) + " / " + notes.length;
  byId("feedback").textContent = "";
  notebook.classList.toggle("writing", writing);
  const motif = writing ? "pen" : ["", "book-open", "coffee"][index];
  byId("sunset").style.display = motif ? "none" : "";
  if (motif) byId("motif").setAttribute("href", writing ? "#pen" : "./media/icons.svg#" + motif);
  else byId("motif").removeAttribute("href");
  byId("sample").textContent = "# " + title + "\n\n" + note.date + "\n\n" + body;
  paper.dataset.ink = writing ? "blue" : ["red", "blue", "green"][index];
  byId("entry").hidden = writing;
  byId("print").hidden = writing;
  backToSearch.hidden = writing || !selectedQuery;
  document.querySelector(".turns").hidden = writing;
  byId("editor").hidden = !writing;
  byId("return").hidden = !writing;
  syncDraft();
}

function translate() {
  document.documentElement.lang = choose("zh-CN", "en");
  document.title = choose("DayPage · 有些小事，想记得久一点。", "DayPage · Little things worth keeping.");
  byId("language").lang = choose("en", "zh-CN");
  byId("language").textContent = choose("English", "中文");
  for (const el of copy) el.textContent = choose(el.dataset.zh, el.dataset.en);
  for (const el of labels) el.setAttribute("aria-label", choose(el.dataset.zh, el.dataset.label));
  for (const el of screenshots) el.alt = choose(el.dataset.zh, el.dataset.alt);
  draft.placeholder = choose("今天，想记住什么？", "What would you like to remember?");
  search.placeholder = choose("搜三篇示例，试试「海边」", "Try “sea” in the three notes");
  findNotes();
  render();
}

for (const el of copy) el.dataset.zh = el.textContent;
for (const el of labels) el.dataset.zh = el.getAttribute("aria-label");
for (const el of screenshots) el.dataset.zh = el.alt;
byId("language").onclick = () => {
  english = !english;
  const url = new URL(location.href);
  if (english) url.searchParams.set("lang", "en");
  else url.searchParams.delete("lang");
  history.replaceState(null, "", url);
  translate();
};
window.addEventListener("popstate", () => {
  const restored = englishURL();
  if (restored === english) return;
  english = restored;
  translate();
});
function turn(step, bend = 0) {
  if (writing) return;
  // Commit immediately so quick turns, downloads and assistive technology agree.
  notebook.querySelector(".leaf")?.remove();
  const leaf = !motion.matches && paper.animate ? paper.cloneNode(true) : null;
  index = (index + step + notes.length) % notes.length;
  render();
  if (!leaf) return;
  leaf.inert = true;
  leaf.setAttribute("aria-hidden", "true");
  leaf.querySelector("#editor").remove();
  leaf.querySelector("#feedback").remove();
  leaf.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
  leaf.classList.add("leaf");
  // Pivot away from the reader. Each corner stays behind the resting sheet
  // and the paper stays opaque, including at the midpoint of a fast turn.
  notebook.style.setProperty("--hinge", step > 0 ? "left center" : "right center");
  leaf.style.setProperty("--shade", step > 0 ? "to right" : "to left");
  notebook.append(leaf);
  const timing = { duration: 360, easing: "cubic-bezier(.32,.1,.34,1)", fill: "forwards" };
  const flip = leaf.animate([
    { transform: "rotateY(" + step * bend + "deg)" },
    { transform: "rotateY(" + step * 90 + "deg)" },
  ], timing);
  // Let the ink recede before the type becomes too narrow to read.
  // The paper itself stays opaque until the last frame.
  for (const block of leaf.children) {
    block.animate([
      { opacity: 1, offset: .32 },
      { opacity: 0, offset: .75 },
      { opacity: 0 },
    ], timing);
  }
  flip.onfinish = flip.oncancel = () => leaf.remove();
}
byId("prev").onclick = () => turn(-1);
byId("next").onclick = () => turn(1);
// Only insert text from the samples. A query is always a literal substring.
function highlight(container, text, query) {
  const lower = text.toLowerCase();
  let start = 0;
  container.replaceChildren();
  while (query) {
    const pos = lower.indexOf(query, start);
    if (pos < 0) break;
    const mark = document.createElement("mark");
    mark.textContent = text.slice(pos, pos + query.length);
    container.append(text.slice(start, pos), mark);
    start = pos + query.length;
  }
  container.append(text.slice(start));
}
function findNotes() {
  const query = search.value.trim().toLowerCase();
  const results = byId("results");
  results.replaceChildren();
  byId("matches").textContent = "";
  if (!query) return;
  notes.forEach((note, i) => {
    const [title, body] = choose(note.zh, note.en);
    if (![title, body, note.date].some(text => text.toLowerCase().includes(query))) return;
    const result = document.createElement("button");
    const heading = document.createElement("span");
    const date = document.createElement("small");
    const snippet = document.createElement("span");
    const paragraphs = body.split("\n\n");
    const excerpt = paragraphs.find(part => part.toLowerCase().includes(query)) || paragraphs[0];
    highlight(heading, title, query);
    highlight(date, note.date, query);
    highlight(snippet, excerpt, query);
    result.append(heading, date, snippet);
    result.onclick = () => {
      writing = false;
      notebook.querySelector(".leaf")?.remove();
      index = i;
      selectedQuery = query;
      render();
      byId("title").focus({ preventScroll: true });
      notebook.scrollIntoView({ block: "center" });
    };
    results.append(result);
  });
  const count = results.childElementCount;
  byId("matches").textContent = count
    ? choose("找到 " + count + " 篇示例", count === 1 ? "1 note found" : count + " notes found")
    : choose("示例里没找到，试试「苹果」。", "No match. Try “apple”.");
}
search.oninput = () => {
  if (selectedQuery) {
    selectedQuery = "";
    render();
  }
  findNotes();
  if (search.value && search.getBoundingClientRect().bottom > innerHeight - 180) {
    search.scrollIntoView({ block: "center", behavior: "instant" });
  }
};
backToSearch.onclick = () => {
  search.focus({ preventScroll: true });
  search.select();
  search.scrollIntoView({ block: "center" });
};
search.onkeydown = event => {
  if (!event.isComposing && event.key === "Enter") byId("results").firstElementChild?.click();
};
if (location.hash === "#draft-tab") {
  byId("draft-tab").hidden = false;
  history.replaceState(null, "", location.pathname + location.search);
}
byId("write").onclick = () => {
  byId("draft-tab").hidden = true;
  notebook.querySelector(".leaf")?.remove();
  writing = true;
  render();
  draft.focus({ preventScroll: true });
  draft.scrollIntoView({ block: "center", behavior: motion.matches ? "instant" : "smooth" });
};
byId("return").onclick = () => {
  writing = false;
  render();
  byId("next").focus();
};
function syncDraft() {
  const empty = !draft.value.trim();
  const editing = Boolean(draft.value || cleared);
  for (const link of readingLinks) {
    link.hash = editing ? choose("writing-zh", "writing-en") : choose("", "en");
  }
  // Keep this in-memory page open while the reader checks help or the store.
  for (const link of destinations) {
    if (editing) {
      link.target = "_blank";
      link.rel = "noopener";
    } else {
      link.removeAttribute("target");
      link.removeAttribute("rel");
    }
  }
  byId("write").querySelector("span").textContent = editing && !writing
    ? choose("继续试写", "Resume") : choose("试写一页", "Try writing");
  byId("clear").hidden = !draft.value && !cleared;
  byId("clear").textContent = cleared ? choose("撤销清空", "Undo clear") : choose("清空", "Clear");
  byId("make").disabled = empty;
  byId("export").disabled = writing && empty;
}
draft.oninput = () => {
  cleared = "";
  syncDraft();
};
byId("clear").onclick = () => {
  [draft.value, cleared] = [cleared, draft.value];
  syncDraft();
  draft.focus({ preventScroll: true });
};
const markdown = (value, date) => download(new Blob([value], { type: "text/markdown;charset=utf-8" }), "md", date);
byId("take").onclick = () => markdown(byId("sample").textContent, notes[index].date);
byId("export").onclick = () => {
  markdown(writing ? draft.value : byId("sample").textContent);
  clearTimeout(feedbackTimer);
  byId("feedback").textContent = choose("已请求下载 Markdown 文件", "Markdown download requested");
  feedbackTimer = setTimeout(() => { byId("feedback").textContent = ""; }, 2700);
};
function download(blob, extension, date = byId("date").dateTime) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = "DayPage-" + date + "." + extension;
  link.href = url;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
translate();
document.body.classList.add("ready");
