"use strict";

const byId = (id) => document.getElementById(id);
const notes = [
  {
    date: byId("date").dateTime,
    zh: [byId("title").textContent, byId("body").textContent],
    en: ["The walk before sunset", "Halfway through a podcast, I reached the water. I took off my headphones, bought a beer and waited for sunset.\n\nThe other half can wait for tomorrow’s walk."],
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
let english = new URLSearchParams(location.search).get("lang") === "en";
const draft = byId("draft");
const copy = document.querySelectorAll("[data-en]");
const labels = document.querySelectorAll("[data-label]");
const screenshots = document.querySelectorAll("#screens img");
const readingLinks = document.querySelectorAll("footer a[href^='./']");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const paper = document.querySelector(".paper");
const notebook = byId("notebook");
let feedbackTimer;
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
  byId("title").textContent = title;
  byId("body").textContent = body;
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
  for (const el of readingLinks) el.hash = english ? "en" : "";
  draft.placeholder = choose("今天，想记住什么？", "What would you like to remember?");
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
function turn(step, drag = 0) {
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
  leaf.style.transformOrigin = step > 0 ? "4% 65%" : "96% 65%";
  notebook.append(leaf);
  const flip = leaf.animate([
    { transform: "translateX(" + drag + "px) rotateY(" + drag / 3 + "deg)" },
    { transform: "translate3d(" + -step * 6 + "%,-3%,36px) rotateY(" + -step * 39 + "deg) rotateZ(" + -step * 2 + "deg)", opacity: 1, offset: .46 },
    { transform: "translate3d(" + -step * 10 + "%,-6%,54px) rotateY(" + -step * 89 + "deg)", opacity: 0 },
  ], { duration: 300, easing: "cubic-bezier(.25,.62,.32,1)", fill: "forwards" });
  flip.onfinish = flip.oncancel = () => leaf.remove();
}
byId("prev").onclick = () => turn(-1);
byId("next").onclick = () => turn(1);
byId("write").onclick = () => {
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
  byId("make").disabled = empty;
  byId("export").disabled = writing && empty;
}
draft.oninput = syncDraft;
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
