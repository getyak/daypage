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
  byId("kind").textContent = writing ? choose("试写一页", "Your draft") : choose("示例笔记", "Sample notebook");
  byId("date").dateTime = date;
  byId("date").textContent = new Date(date + "T12:00").toLocaleDateString(
    choose("zh-CN", "en-US"), { year: "numeric", month: "long", day: "numeric" },
  );
  byId("title").textContent = title;
  byId("body").textContent = body;
  byId("number").textContent = (index + 1) + " / " + notes.length;
  byId("entry").hidden = writing;
  document.querySelector(".turns").hidden = writing;
  byId("editor").hidden = !writing;
  byId("return").hidden = !writing;
  byId("export").disabled = writing && !draft.value.trim();
}

function translate() {
  document.documentElement.lang = choose("zh-CN", "en");
  document.title = choose("DayPage · 有些小事，想记得久一点。", "DayPage · Little things worth keeping.");
  byId("language").lang = choose("en", "zh-CN");
  byId("language").textContent = choose("English", "中文");
  for (const el of copy) el.textContent = choose(el.dataset.zh, el.dataset.en);
  for (const el of labels) el.setAttribute("aria-label", choose(el.dataset.zh, el.dataset.label));
  draft.placeholder = choose("今天，想记住什么？", "What would you like to remember?");
  render();
}

for (const el of copy) el.dataset.zh = el.textContent;
for (const el of labels) el.dataset.zh = el.getAttribute("aria-label");
byId("language").onclick = () => {
  english = !english;
  translate();
};
function turn(step) {
  index = (index + step + notes.length) % notes.length;
  render();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    byId("entry").animate([
      { transform: "translateX(" + 8 * step + "px)", opacity: .5 },
      { transform: "none", opacity: 1 },
    ], { duration: 200 });
  }
}
byId("prev").onclick = () => turn(-1);
byId("next").onclick = () => turn(1);
byId("write").onclick = () => {
  writing = true;
  render();
  draft.focus({ preventScroll: true });
  byId("notebook").scrollIntoView({ block: "nearest" });
};
byId("return").onclick = () => {
  writing = false;
  render();
  byId("next").focus();
};
draft.oninput = () => { byId("export").disabled = !draft.value.trim(); };
byId("export").onclick = () => {
  const date = byId("date").dateTime;
  const markdown = writing ? draft.value : "# " + byId("title").textContent + "\n\n" + date + "\n\n" + byId("body").textContent;
  const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.download = "DayPage-" + date + ".md";
  link.href = url;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
};
translate();
document.body.classList.add("ready");
