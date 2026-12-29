"use strict";

const postcard = byId("postcard");
const canvas = postcard.querySelector("canvas");
const message = postcard.querySelector("p");
const save = byId("save");
const photo = byId("seascape");
const palettes = byId("palettes");
const colors = Array.from(palettes.querySelectorAll("button"));
let cardText = "";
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

function paintCoast(ctx) {
  // Use the exact responsive art already visible. A slow or missing asset
  // must never block the save action or replace the preview after it opens.
  if (photo?.complete && photo.naturalWidth) {
    const crop = 1008 * photo.naturalHeight / 1368;
    ctx.drawImage(photo, photo.naturalWidth * .38 - crop / 2, 0, crop, photo.naturalHeight, 36, 36, 1008, 1368);
    // The sun in both responsive crops sits above the same point on the bay.
    return [547, 849, 54];
  }
  const sky = ctx.createLinearGradient(0, 36, 0, 1404);
  sky.addColorStop(0, "#bbd5e8");
  sky.addColorStop(.68, "#ffd8b6");
  sky.addColorStop(.681, "#789eb9");
  sky.addColorStop(1, "#183e60");
  ctx.fillStyle = sky;
  ctx.fillRect(36, 36, 1008, 1368);
  ctx.fillStyle = "#fff3c5";
  ctx.beginPath();
  ctx.arc(720, 840, 69, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 24; i++) {
    const half = (65 + 25 * Math.sin(i * 7)) * (1 - i / 26);
    ctx.fillRect(720 - half + 26 * Math.sin(i * 4), 978 + 11 * i, 2 * half, 3);
  }
  return [720, 840, 69];
}

function starlight(ctx, [x, y, radius]) {
  const wash = ctx.createLinearGradient(0, 36, 0, 1404);
  wash.addColorStop(0, "#051a36f5");
  wash.addColorStop(.46, "#102b53e8");
  wash.addColorStop(.63, "#30285894");
  wash.addColorStop(1, "#03192e87");
  ctx.fillStyle = wash;
  ctx.fillRect(36, 36, 1008, 1368);
  const moon = ctx.createRadialGradient(x, y, 0, x, y, 4 * radius);
  moon.addColorStop(0, "#fffae9");
  moon.addColorStop(.249, "#fff3cfe8");
  moon.addColorStop(.256, "#ffdda450");
  moon.addColorStop(1, "#ffdda400");
  ctx.fillStyle = moon;
  ctx.fillRect(36, 36, 1008, 1368);
  // Keep the stars deterministic and clear of the lettering.
  for (let i = 0; i < 82; i++) {
    const x = 54 + 972 * (.5 + .5 * Math.sin(87.3 * i));
    const y = 50 + 748 * ((i * .618034) % 1);
    if (x > 84 && x < 995 && y > 82 && y < 704) continue;
    ctx.fillStyle = i % 3 ? "#f8f4deaa" : "#fff0be";
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + i % 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function draw(text, dark) {
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = dark ? "#0a1f34" : "#fffdf4";
  ctx.fillRect(0, 0, 1080, 1440);
  const sun = paintCoast(ctx);
  if (dark) {
    starlight(ctx, sun);
  } else {
    const veil = ctx.createLinearGradient(0, 36, 0, 842);
    veil.addColorStop(0, "#fffaf4ca");
    veil.addColorStop(.62, "#fffaf477");
    veil.addColorStop(1, "#fffaf400");
    ctx.fillStyle = veil;
    ctx.fillRect(36, 36, 1008, 806);
  }
  ctx.fillStyle = dark ? "#fff4d8" : "#173954";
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
function recolor(dark) {
  message.textContent = "";
  colors.forEach((button, i) => button.setAttribute("aria-pressed", String(i === Number(dark))));
  try {
    if (cardText.length > 1200 || !draw(cardText, dark)) {
      canvas.hidden = save.hidden = palettes.hidden = true;
      message.textContent = choose("这段话装不下一张明信片。返回下载完整的 .md，或挑几句话再试。", "This entry won’t fit. Go back to download the full .md file, or try a shorter passage.");
      return;
    }
    palettes.hidden = save.hidden = canvas.hidden = false;
  } catch {
    canvas.hidden = save.hidden = palettes.hidden = true;
    error();
  }
}
function preview(text) {
  if (!text) return;
  revision++;
  cardText = text;
  recolor(document.documentElement.classList.contains("night"));
  postcard.showModal();
}
colors.forEach((button, i) => { button.onclick = () => recolor(i === 1); });
byId("make").onclick = () => preview(draft.value.trim());
byId("print").onclick = () => preview(byId("body").textContent);
save.onclick = () => {
  // toBlob captures the pixels at this click. Switching palettes in the
  // same dialog must not cancel the download of that snapshot.
  const request = revision;
  const palette = palettes.querySelector('[aria-pressed="true"]').textContent;
  canvas.toBlob(blob => {
    if (request !== revision || !postcard.open) return;
    if (!blob) return error();
    download(blob, "png");
    message.textContent = choose("已请求下载「" + palette + "」图片", palette + " download requested");
  }, "image/png");
};
byId("close").onclick = () => postcard.close();
function outside(event) {
  const rect = postcard.getBoundingClientRect();
  return event.target === postcard && (event.clientX < rect.left || event.clientX > rect.right ||
    event.clientY < rect.top || event.clientY > rect.bottom);
}
let onBackdrop = false;
postcard.onpointerdown = event => { onBackdrop = outside(event); };
postcard.onclick = event => {
  if (onBackdrop && outside(event)) postcard.close();
  onBackdrop = false;
};
postcard.onclose = () => {
  if (postcard.open) return;
  cardText = "";
  onBackdrop = false;
  revision++;
  canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
};
