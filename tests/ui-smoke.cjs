// Browser smoke test exercising the real frontend with a non-executing Tauri stub.
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
// SHA-256 baselines established from release commit 9b59590095f0e0c61de7e632405e04f1fe96a244.
const sha256 = value => createHash("sha256").update(value).digest("hex");
const current = fs.readFileSync(path.join(root, "src/main.js"), "utf8");
const catalogue = code => code.split("// --- UI wiring")[0];
assert.equal(sha256(catalogue(current)), "61de0dbb4d7607e2f788e53300b5d5d3e7941e687bf963273a6f86bc86ae9383", "command catalogue must be byte-identical");
for (const [file, hash] of [
  ["src-tauri/src/lib.rs", "77c600fd744d4801b23d91cae93a2d4ad9e7bf8edfee5d00ecde4954728d7cf8"],
  ["src-tauri/capabilities/default.json", "a9f59381059bbe6820f8c615593577b721f93443da00231fd016bd1ecf1d8b38"],
]) {
  assert.equal(sha256(fs.readFileSync(path.join(root, file))), hash, file + " must be unchanged");
}
const sandbox = { window: { __TAURI__: { core: { invoke() {} }, window: { getCurrentWindow() {} } } } };
vm.createContext(sandbox);
vm.runInContext(catalogue(current) + "\nthis.baselineCatalogue = CATEGORIES;", sandbox);
const baseline = JSON.parse(JSON.stringify(sandbox.baselineCatalogue));

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_HEADLESS,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
  });
  const errors = [];
  let testedCommands = 0;
  try {
    fs.mkdirSync(path.join(root, "screenshots"), { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1100, height: 720 }, deviceScaleFactor: 1 });
    page.on("pageerror", e => errors.push(String(e)));
    await page.addInitScript(() => {
      const t = window.__test = { calls: [], next: null, windows: [] };
      const windowApi = Object.fromEntries(["minimize", "toggleMaximize", "close"].map(name => [name, async () => { t.windows.push(name) }]));
      // Never run PowerShell. Capture only the exact command the app would send.
      Object.defineProperty(window, "__TAURI__", { value: {
        core: { invoke: async (method, payload) => {
          t.calls.push({ method, command: payload.command });
          const next = t.next;
          t.next = null;
          if (next === "throw") throw new Error("mock transport");
          return next || { success: true, output: "Mock success; no command executed." };
        } },
        window: { getCurrentWindow: () => windowApi }
      } });
    });
    await page.goto(pathToFileURL(path.join(root, "src/index.html")).href);
    assert.equal(await page.locator("#sidebar button").count(), baseline.length);
    assert.equal(await page.locator("#category-title").innerText(), baseline[0].title);
    assert.equal(await page.locator("#console").innerText().then(s => s.includes("Ready.")), true);
    for (const [i, cat] of baseline.entries()) {
      // Click actual navigation and read its actual displayed state.
      await page.locator(`#sidebar [data-id="${cat.id}"]`).click();
      assert.equal(await page.locator("#category-title").innerText(), cat.title);
      assert.equal(await page.locator("#category-blurb").innerText(), cat.id === "debloat" ? "Hide unwanted Windows extras and clean temporary files. Some cleanup actions cannot be undone." : cat.blurb);
      assert.equal(await page.locator("#tweak-count").innerText(), String(cat.tweaks.length).padStart(2, "0"));
      assert.equal(await page.locator("#reversible-count").innerText(), String(cat.tweaks.filter(t => t.revert).length));
      assert.equal(await page.locator("#admin-count").innerText(), String(cat.tweaks.filter(t => t.admin).length));
      assert.equal(await page.locator("#sidebar [aria-current=page]").count(), 1);
      assert.equal(await page.locator("#sidebar [aria-current=page]").getAttribute("data-id"), cat.id);
      if (i === 0) await page.screenshot({path: path.join(root, "screenshots/optimizer-hero-1100.png")});
      assert.equal(await page.locator(".card").count(), cat.tweaks.length);
      for (const [j, tweak] of cat.tweaks.entries()) {
        const card = page.locator(".card").nth(j);
        assert.equal(await card.locator("h3").innerText(), tweak.title);
        assert.equal(await card.locator("p").innerText(), tweak.desc);
        assert.equal(await card.locator(".badge").count(), Number(Boolean(tweak.admin)));
        assert.equal(await card.locator(".revert").isEnabled(), Boolean(tweak.revert));
        for (const action of ["apply", "revert"]) {
          if (!tweak[action]) continue;
          await card.locator("." + action).click();
          await card.locator("." + action).waitFor({ state: "visible" });
          const call = await page.evaluate(() => window.__test.calls.at(-1));
          assert.deepEqual(call, { method: "run_powershell", command: tweak[action] });
          testedCommands++;
        }
      }
    }
    await page.locator("#sidebar [data-id=privacy]").click();
    await page.evaluate(() => window.__test.next = { success: false, output: "Mock access denied" });
    await page.locator(".card").first().locator(".apply").click();
    assert.match(await page.locator("#console").innerText(), /Mock access denied/);
    assert.match(await page.locator("#console").innerText(), /needs admin/);
    await page.evaluate(() => window.__test.next = "throw");
    await page.locator(".card").first().locator(".apply").click();
    assert.match(await page.locator("#console").innerText(), /Failed to run command: Error: mock transport/);
    assert.ok(await page.locator(".card").first().locator(".apply").isEnabled());
    await page.locator("#console-clear").click();
    assert.equal(await page.locator("#console").innerText(), "");
    await page.locator("#sidebar [data-id=performance]").click();
    await page.setViewportSize({ width: 850, height: 600 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "whole window overflow");
    assert.equal(await page.locator("#content").evaluate(el => el.scrollWidth <= el.clientWidth + 1), true, "content horizontal overflow");
    assert.equal(await page.locator("#console-wrap").isVisible(), true);
    await page.screenshot({path: path.join(root,"screenshots/optimizer-min-size.png")});
    // Native window actions are mocked too.
    await page.locator("#btn-min").click();
    await page.locator("#btn-max").click();
    await page.locator("#btn-close").click();
    assert.deepEqual(await page.evaluate(() => window.__test.windows), ["minimize", "toggleMaximize", "close"]);
    assert.deepEqual(errors, []);
    console.log(`PASS: ${baseline.length} categories; ${baseline.reduce((n, c) => n + c.tweaks.length,0)} cards; ${testedCommands} exact apply/revert command payloads; admin/error messaging, log clear, minimum window size, and mocked native titlebar controls. No PowerShell or Windows tweaks were executed.`);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
