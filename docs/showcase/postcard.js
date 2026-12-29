"use strict";

const postcard = byId("postcard");
const canvas = postcard.querySelector("canvas");
const message = postcard.querySelector("p");
const save = byId("save");
const photo = new Image();
let revision = 0;

// Preserve hard breaks. Prefer intact words and keep joined emoji together.
function layout(context, text, size) {
  context.font = size + 'px "Songti SC", "Noto Serif CJK SC", Georgia, serif';
  const segmenter = Intl.Segmenter && new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const rows = [];
  const fits = value => context.measureText(value).width <= 890;
  for (const paragraph of text.split("\n")) {
    let row = "";
    for (const token of paragraph.split(/([a-zA-Z0-9’'-]+)/)) {
      if (row && fits(token) && !fits(row + token)) {
        rows.push(row);
        row = "";
      }
      if (fits(row + token)) {
        row += token;
        continue;
      }
      for (const part of segmenter ? segmenter.segment(token) : token) {
        const glyph = part.segment ?? part;
        if (!fits(row + glyph)) {
          rows.push(row);
          row = "";
        }
        row += glyph;
      }
    }
    rows.push(row);
    if (rows.length * size * 1.6 > 490) return null;
  }
  return rows;
}

function draw(text) {
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fffdf4";
  ctx.fillRect(0, 0, 1080, 1440);
  const crop = 1008 * photo.naturalHeight / 1368;
  ctx.drawImage(photo, photo.naturalWidth * .38 - crop / 2, 0, crop, photo.naturalHeight, 36, 36, 1008, 1368);
  const veil = ctx.createLinearGradient(0, 36, 0, 842);
  veil.addColorStop(0, "#fffaf4ca");
  veil.addColorStop(.62, "#fffaf477");
  veil.addColorStop(1, "#fffaf400");
  ctx.fillStyle = veil;
  ctx.fillRect(36, 36, 1008, 806);
  ctx.fillStyle = "#173954";
  ctx.font = "bold 46px Georgia, serif";
  ctx.fillText("DayPage", 96, 145);
  ctx.font = "33px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText(byId("date").dateTime.replaceAll("-", "  /  "), 984, 145);
  ctx.textAlign = "left";
  ctx.fillRect(96, 193, 888, 2);
  for (const size of [64, 56, 48, 40, 34]) {
    const rows = layout(ctx, text, size);
    if (!rows) continue;
    const start = 455 - (rows.length - 1) * size * .8 + size * .35;
    rows.forEach((row, i) => ctx.fillText(row, 96, start + i * size * 1.6));
    return true;
  }
  return false;
}

function error() {
  message.textContent = choose("图片生成失败。请重试或返回下载 .md。", "Couldn't make the image. Try again or go back to download the .md file.");
}
async function preview(text) {
  const request = ++revision;
  if (!text) return;
  canvas.hidden = save.hidden = true;
  message.textContent = choose("正在绘制…", "Making your postcard…");
  postcard.showModal();
  try {
    if (!photo.naturalWidth) photo.src = "./bay.webp";
    await photo.decode();
    if (request !== revision || !postcard.open) return;
    if (text.length > 1200 || !draw(text)) {
      message.textContent = choose("这段话装不下一张明信片。返回下载完整的 .md，或挑几句话再试。", "This entry won’t fit. Go back to download the full .md file, or try a shorter passage.");
      return;
    }
    message.textContent = "";
    save.hidden = canvas.hidden = false;
  } catch { error(); }
}
byId("make").onclick = () => preview(draft.value.trim());
byId("print").onclick = () => preview(byId("body").textContent);
save.onclick = () => {
  const request = revision;
  canvas.toBlob(blob => {
    if (request !== revision || !postcard.open) return;
    if (!blob) return error();
    download(blob, "png");
    message.textContent = choose("已请求下载图片", "Image download requested");
  }, "image/png");
};
byId("close").onclick = () => postcard.close();
postcard.onclose = () => {
  if (postcard.open) return;
  revision++;
  canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
};
