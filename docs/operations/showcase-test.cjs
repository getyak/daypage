// Static showcase only. Serve docs/showcase and run with Playwright available.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright");
const url = process.argv[2] || "http://127.0.0.1:8000/";
const evidence = process.env.SHOWCASE_OUTPUT;

async function offline(browser, missingArt) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const sea = [];
  page.on("request", req => {
    if (/\/(bay|coast)\.webp/.test(req.url())) sea.push(new URL(req.url()).pathname.split("/").pop());
  });
  if (missingArt) await page.route("**/coast.webp", route => route.abort());
  await page.goto(url, { timeout: 90000 });
  if (!missingArt) await page.locator("#seascape").evaluate(img => img.decode());
  // A browser can retry the failed preload before it encounters the thumbnail.
  assert.deepEqual([...new Set(sea)], ["coast.webp"]);
  const initial = sea.slice();
  await page.context().setOffline(true);
  await page.click("#write");
  await page.fill("#draft", "海边的晚风。");
  await page.click("#make");
  await page.waitForSelector("#save:visible");
  const detailed = await page.locator("canvas").evaluate(canvas => {
    const row = canvas.getContext("2d").getImageData(100, 1300, 880, 1).data;
    return new Set(row.filter((_, i) => i % 4 === 2)).size > 1;
  });
  assert.equal(detailed, !missingArt);
  const sample = () => page.locator("canvas").evaluate(canvas =>
    canvas.getContext("2d").getImageData(78, 89, 1, 1).data[0]);
  const dusk = await sample();
  await page.getByRole("button", { name: "星夜" }).click();
  assert.ok(await sample() < dusk - 80);
  assert.equal(await page.locator('#palettes [aria-pressed="true"]').textContent(), "星夜");
  await page.getByRole("button", { name: "日落" }).click();
  assert.equal(await sample(), dusk);
  const [png, saved] = await Promise.all([page.waitForEvent("download"), page.evaluate(async () => {
    const canvas = document.querySelector("canvas");
    const snapshot = canvas.toDataURL();
    document.querySelector("#save").click();
    document.querySelector("#palettes button:last-child").click();
    return snapshot.split(",")[1];
  })]);
  const downloaded = fs.readFileSync(await png.path());
  assert.equal(downloaded.toString("ascii", 1, 4), "PNG");
  assert.ok(downloaded.equals(Buffer.from(saved, "base64")), "save must keep the selected palette");
  assert.deepEqual(sea, initial);
  await page.close();
  console.log("PASS offline postcard", missingArt ? "fallback" : "mobile artwork");
}

async function verify(browser, width, height) {
  const mobile = width < 800;
  const page = await browser.newPage({
    viewport: { width, height }, hasTouch: mobile,
    reducedMotion: mobile ? "reduce" : "no-preference",
  });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", req => {
    const request = new URL(req.url());
    const base = new URL(url);
    const path = request.pathname.slice(base.pathname.length);
    if (!req.url().startsWith(url) || req.method() !== "GET" || req.postData() ||
        (request.search && request.search !== "?lang=en") ||
        !/^(?:(?:media\/)?[a-z-]+\.(?:png|svg|css|js|webp|html))?$/.test(path)) {
      errors.push("Unexpected request");
    }
  });
  page.on("response", response => {
    if (response.status() >= 400) errors.push(response.status());
  });
  const capture = async (name, fullPage = false) => {
    if (!evidence) return;
    await page.screenshot({ path: evidence + "/" + name + "-" + width + ".jpg", fullPage, animations: "disabled", quality: 90 });
  };
  const bounds = async () => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };
  const file = async id => {
    const [download] = await Promise.all([page.waitForEvent("download"), page.click(id)]);
    return fs.readFileSync(await download.path());
  };
  await page.goto(url, { timeout: 90000 });
  await page.waitForSelector("body.ready");
  await page.locator(".wordmark img").evaluate(el => el.decode());
  await bounds();
  if (width === 390 || width === 320) {
    const row = await page.locator(".tools").boundingBox();
    assert.ok(row.y + row.height <= height, "initial navigation must fit in the viewport");
    assert.ok((await page.locator("#next").boundingBox()).height >= 44);
  }
  await capture("page", true);
  if (width === 390) {
    await page.click('a[href="#tour"]');
    await page.click("#language");
    await page.goBack();
    await page.waitForSelector('html[lang="zh-CN"]');
    assert.match(await page.title(), /有些小事/);
    await page.goForward();
    await page.waitForSelector('html[lang="en"]');
    assert.match(await page.title(), /Little things/);
    await page.goBack();
    await page.waitForSelector('html[lang="zh-CN"]');
  }
  if (mobile) {
    assert.ok(await page.locator("footer a").evaluateAll(links => links.every(a =>
      a.getBoundingClientRect().width >= 44 && a.getBoundingClientRect().height >= 44)));
    const rows = await page.locator("footer a:not(.brand)").evaluateAll(links =>
      links.map(a => Math.round(a.getBoundingClientRect().top)));
    assert.equal(new Set(rows).size, 1);
  }
  const first = await page.textContent("#title");
  await page.click("#next");
  assert.match(await page.textContent("#title"), /书/);
  if (mobile) assert.equal(await page.locator(".leaf").count(), 0);
  await page.keyboard.press("ArrowRight");
  assert.match(await page.textContent("#title"), /苹果/);
  await page.click("#next");
  assert.equal(await page.textContent("#title"), first);
  const handle = page.locator(".page-head").first();
  await handle.scrollIntoViewIfNeeded();
  const box = await handle.boundingBox();
  const start = box.x + box.width * .7;
  const y = box.y + box.height / 2;
  assert.ok(y > 0 && y < height);
  await page.mouse.move(start, y);
  await page.mouse.down();
  await page.mouse.move(start - 95, y, { steps: 8 });
  await page.mouse.up();
  assert.match(await page.textContent("#title"), /书/);
  await page.click("#prev");
  if (mobile) {
    // Chromium touch emulation exercises the input stack, including pan-y.
    const session = await page.context().newCDPSession(page);
    await handle.scrollIntoViewIfNeeded();
    const head = await handle.boundingBox();
    const points = dx => [{ x: Math.round(head.x + head.width * .8 - dx), y: Math.round(head.y + 18) }];
    const send = (type, touchPoints) => session.send("Input.dispatchTouchEvent", { type, touchPoints });
    await send("touchStart", points(0));
    for (const dx of [20, 48, 86]) await send("touchMove", points(dx));
    await send("touchEnd", []);
    await session.detach();
    await page.getByRole("heading", { name: "合上书的时候" }).waitFor();
    await page.click("#prev");
  }
  await page.click("#prev");
  assert.equal((await file("#export")).toString(), await page.textContent("#sample"));
  await page.click("#language");
  await page.waitForSelector('html[lang="en"]');
  const fragments = () => page.locator("footer a[data-en]").evaluateAll(links => links.map(link => link.hash));
  assert.deepEqual(await fragments(), ["#en", "#en", "#en"]);
  assert.match(await page.textContent("#title"), /apple/);
  await bounds();
  await capture("en", true);
  await page.click("#print");
  await page.waitForSelector("#save:visible");
  await page.keyboard.press("Escape");
  await page.click("#write");
  assert.equal(await page.evaluate(() => document.activeElement.id), "draft");
  assert.ok(await page.isDisabled("#export") && await page.isDisabled("#make"));
  const data = "\n第一行  \n\n# Coffee & tea\n<script>oops</script> 🌊\n".repeat(64);
  await page.fill("#draft", data);
  await page.click("#clear");
  assert.equal(await page.inputValue("#draft"), "");
  assert.ok(await page.isDisabled("#export"));
  await page.click("#clear");
  assert.equal(await page.inputValue("#draft"), data);
  const lines = await page.locator("#draft").evaluate(el => el.clientHeight / parseFloat(getComputedStyle(el).lineHeight));
  assert.ok(Math.abs(lines - 5) < .05);
  await page.click("#language");
  assert.deepEqual(await fragments(), Array(3).fill("#writing-zh"));
  await page.click("#return");
  await page.click("#write");
  assert.equal(await page.inputValue("#draft"), data);
  await page.click("#make");
  await page.getByText(/装不下/).waitFor();
  assert.ok(await page.isHidden("#save"));
  await page.click("#close");
  assert.equal((await file("#export")).toString(), data);
  await page.fill("#draft", "今天晚风很轻。\n\nSee you by the sea. 🌅");
  await page.click("#make");
  await page.waitForSelector("#save:visible");
  await capture("card");
  await page.getByRole("button", { name: "星夜" }).click();
  await capture("card-night");
  const png = await file("#save");
  assert.equal(png.toString("ascii", 1, 4), "PNG");
  assert.equal(png.readUInt32BE(16), 1080);
  assert.equal(png.readUInt32BE(20), 1440);
  await page.mouse.click(4, 4);
  await page.locator("dialog").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => document.activeElement.id), "make");
  await page.click("#return");
  await page.fill("#find", "See you by the sea");
  assert.equal(await page.locator("#results button").count(), 0);
  await page.fill("#find", "<img src=x>");
  assert.equal(await page.locator("#results *").count(), 0);
  await page.fill("#find", "苹果");
  assert.equal(await page.locator("#results button").count(), 1);
  assert.deepEqual(await page.locator("#results mark").allTextContents(), ["苹果", "苹果"]);
  await page.locator(".lookup").evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await capture("found");
  await page.press("#find", "Enter");
  assert.equal(await page.textContent("#title"), "咖啡馆里的苹果");
  assert.equal(await page.textContent("#body mark"), "苹果");
  assert.equal(await page.evaluate(() => document.activeElement.id), "title");
  await page.click("#back-to-search");
  assert.equal(await page.evaluate(() => document.activeElement.id), "find");
  assert.equal(await page.inputValue("#find"), "苹果");
  await page.fill("#find", "挑了很久");
  assert.match(await page.textContent("#results"), /窗边那把挑了很久的椅子/);
  await page.click("#results button");
  assert.equal(await page.textContent("#body mark"), "挑了很久");
  assert.equal((await file("#export")).toString(), await page.textContent("#sample"));
  await page.fill("#find", "");
  assert.ok(await page.isHidden("#back-to-search"));
  assert.equal(await page.locator("#entry mark").count(), 0);
  assert.equal(await page.locator("footer a[data-en]").first().getAttribute("target"), "_blank");
  if (width === 390) {
    const [help] = await Promise.all([page.waitForEvent("popup"), page.getByRole("link", { name: "使用帮助" }).click()]);
    await help.waitForLoadState();
    assert.equal(await help.evaluate(() => window.opener), null);
    assert.equal(new URL(help.url()).hash, "#writing-zh");
    assert.equal(await help.title(), "DayPage · iOS 支持");
    await help.click('nav a[lang="en"]');
    await help.waitForSelector('html[lang="en"]');
    assert.equal(await help.title(), "DayPage · iOS Support");
    await help.locator("#en a[href$='privacy.html#writing-en']").click();
    await help.locator("#en").getByRole("heading", { name: "Local notebook" }).waitFor();
    await help.locator("header .wordmark:visible").click();
    await help.waitForSelector("body.ready #draft-tab:visible");
    assert.equal(await help.getAttribute("html", "lang"), "en");
    assert.equal(await help.inputValue("#draft"), "");
    await help.click("#write");
    assert.ok(await help.isHidden("#draft-tab"));
    await help.close();
  }
  await page.click("#write");
  assert.match(await page.inputValue("#draft"), /See you by the sea/);
  await page.click("#return");
  if (width === 390) {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    const light = page.locator("#light");
    const rect = await light.boundingBox();
    // A full-page animation can block the following touch even when scripted
    // clicks still work. Check every tap, including an even number of toggles.
    for (let i = 0; i < 6; i++) {
      await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
      assert.equal(await light.getAttribute("aria-pressed"), String(i % 2 === 0));
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
  }
  await page.click("#light");
  await page.waitForSelector('html.night #light[aria-pressed="true"]');
  await capture("night", true);
  await page.click("a[href='#tour']");
  const controls = page.locator(".chapters button");
  await controls.nth(1).click();
  await page.keyboard.press("Shift+ArrowRight");
  assert.equal(await controls.nth(1).getAttribute("aria-pressed"), "true");
  await page.keyboard.press("ArrowRight");
  const visible = page.locator("#screens img:visible");
  assert.ok((await visible.getAttribute("src")).includes("archive"));
  await visible.evaluate(el => el.decode());
  await bounds();
  await page.reload({ timeout: 90000 });
  assert.equal(await page.locator("footer a[data-en]").first().getAttribute("target"), null);
  await page.click("#write");
  assert.equal(await page.inputValue("#draft"), "");
  if (width === 390) {
    await page.click("#language");
    await page.getByRole("link", { name: "Terms", exact: true }).click();
    assert.equal(new URL(page.url()).hash, "#en");
    assert.equal(await page.locator("h1:visible").textContent(), "Terms");
    assert.equal(await page.title(), "DayPage · Terms");
    assert.equal(await page.getAttribute("html", "lang"), "en");
    assert.ok(await page.isVisible("aside.en-link"));
    await capture("terms-en");
    await page.getByText("DayPage is provided as-is.", { exact: true }).waitFor();
    await page.getByRole("heading", { name: "You own your journal" }).waitFor();
    await page.goBack();
    await page.getByRole("link", { name: "Support", exact: true }).click();
    assert.equal(new URL(page.url()).hash, "#en");
    assert.equal(await page.locator("h1:visible").textContent(), "iOS Support");
    await page.click('nav a[lang="zh-CN"]');
    await page.waitForSelector('html[lang="zh-CN"]');
    assert.equal(await page.title(), "DayPage · iOS 支持");
    assert.equal(await page.locator("h1:visible").textContent(), "iOS 支持");
    await capture("help-zh");
    await page.click('nav a[lang="en"]');
    await page.locator("#en a[href$='privacy.html#en']").click();
    assert.equal(new URL(page.url()).hash, "#en");
    await page.getByRole("heading", { name: "Local notebook" }).waitFor();
    await page.locator("#en").getByText(/Effective date \d{4}-\d{2}-\d{2}/).waitFor();
    const effective = await page.locator("#en p").first().textContent();
    await page.click('nav a[lang="zh-CN"]');
    assert.ok((await page.locator("#zh p").first().textContent()).endsWith(effective.slice(-10)));
    await bounds();
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log("PASS", width, height);
}

(async () => {
  const browser = await chromium.launch({
    channel: process.env.SHOWCASE_CHANNEL || undefined,
    proxy: process.env.SHOWCASE_PROXY ? { server: process.env.SHOWCASE_PROXY } : undefined,
    args: ["--disable-quic"],
  });
  try {
    await offline(browser, false);
    await offline(browser, true);
    for (const [width, height] of [[390, 844], [1440, 900], [320, 720], [768, 1024], [900, 800], [1280, 720], [1920, 1080]]) {
      await verify(browser, width, height);
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
