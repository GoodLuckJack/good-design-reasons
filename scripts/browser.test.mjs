// SPDX-License-Identifier: MIT

import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { test } from "node:test";
import { chromium, firefox, webkit } from "playwright-core";

const engines = { chromium, firefox, webkit };
const html = new URL("../dist/index.html", import.meta.url).href;
const axe = fileURLToPath(new URL("../node_modules/axe-core/axe.min.js", import.meta.url));
const selected = process.env.GDR_BROWSER ? [process.env.GDR_BROWSER] : Object.keys(engines);

for (const name of selected) {
  test(`${name}: offline critique, accessibility, history and exports`, { timeout: 60_000 }, async () => {
    const browser = await engines[name].launch({ executablePath: process.env.GDR_BROWSER_EXECUTABLE, timeout: 15_000 });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 980 }, deviceScaleFactor: 2, acceptDownloads: true });
      page.setDefaultTimeout(5_000);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(html);
      await page.getByRole("heading", { name: "Good Design Reasons" }).waitFor();
      await page.getByRole("heading", { name: "A clearer class signup" }).waitFor();
      await page.waitForFunction(() => {
        const canvas = document.querySelector(".panel canvas");
        const bounds = canvas.getBoundingClientRect();
        const density = devicePixelRatio;
        return Math.abs(canvas.width - bounds.width * density) <= 1 &&
          Math.abs(canvas.height - bounds.height * density) <= 1;
      });
      if (name === "chromium" && process.env.GDR_PREVIEW_DIR) {
        const dir = process.env.GDR_PREVIEW_DIR;
        await page.waitForFunction(() => document.querySelector(".panel canvas").getContext("2d").getImageData(5, 5, 1, 1).data[3] !== 0);
        await page.screenshot({ path: join(dir, "gdr-desktop.png"), fullPage: true });
        await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
        await page.screenshot({ path: join(dir, "gdr-dark.png"), fullPage: true });
        await page.setViewportSize({ width: 390, height: 844 });
        await page.screenshot({ path: join(dir, "gdr-390px.png"), fullPage: true });
        await page.setViewportSize({ width: 1440, height: 980 });
        await page.emulateMedia({ colorScheme: "light" });
      }
      await page.getByText("How to use", { exact: true }).click();
      await page.getByText("Mark what you notice.", { exact: true }).waitFor();
      await page.getByText("How to use", { exact: true }).click();
      const preview = page.getByRole("button", { name: "Preview figure" });
      await preview.click();
      await page.getByRole("dialog", { name: "Figure preview" }).getByRole("img").waitFor();
      await page.evaluate(() => {
        Object.defineProperty(navigator.clipboard, "write", {
          configurable: true,
          value: async items => {
            document.documentElement.dataset.clipboardGesture = String(navigator.userActivation.isActive);
            const blob = await items[0].getType("image/png");
            document.documentElement.dataset.clipboardPng = String(blob.size);
          },
        });
      });
      await page.getByRole("button", { name: "Copy PNG", exact: true }).click();
      // Encoding the full-resolution PNG can take longer on headless runners.
      const copyStatus = page.locator("#preview-status").filter({ hasText: /.+/ });
      await copyStatus.waitFor({ timeout: 15_000 });
      assert.match(await copyStatus.innerText(), /PNG copied to clipboard. Paste/);
      assert.equal(await page.locator("html").getAttribute("data-clipboard-gesture"), "true");
      assert.ok(Number(await page.locator("html").getAttribute("data-clipboard-png")) > 1000);
      await page.evaluate(() => { delete navigator.clipboard.write; });

      await page.keyboard.press("Escape");
      await page.getByRole("dialog", { name: "Figure preview" }).waitFor({ state: "hidden" });
      await page.waitForFunction(() => document.activeElement?.id === "preview");
      const filters = page.getByRole("group", { name: "Filter annotations" });
      await filters.getByRole("button", { name: "Bad", exact: true }).click();
      assert.equal(await page.locator("#notes .note").count(), 1);
      assert.equal(await page.locator("#notes .bad").count(), 1);
      await filters.getByRole("button", { name: "Depends", exact: true }).click();
      await page.getByText("No matching marks.", { exact: true }).waitFor();
      await filters.getByRole("button", { name: "All", exact: true }).click();
      assert.equal(await page.locator("#notes .note").count(), 2);
      await page.getByRole("button", { name: "New mark" }).focus();
      await page.keyboard.press("Enter");
      await page.getByLabel("Verdict").selectOption("bad");
      await page.getByLabel("What").fill("The label disappears.");
      await page.getByLabel("Why", { exact: true }).fill("People may forget what the field collects.");
      await page.getByRole("button", { name: "Save mark" }).click();
      await page.getByText("Suggest a change for a Bad mark.", { exact: true }).waitFor();
      await page.getByLabel("Try", { exact: true }).fill("Place a label above the field.");
      await page.getByRole("button", { name: "Save mark" }).click();
      await page.getByText("The label disappears.", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Undo" }).click();
      assert.equal(await page.getByText("The label disappears.", { exact: true }).count(), 0);
      await page.getByRole("button", { name: "Redo" }).click();
      await page.getByText("The label disappears.", { exact: true }).waitFor();
      assert.equal(await page.evaluate(async source => {
        // Run in the automation world because the page's CSP rejects extra scripts.
        const run = new Function(source + "; return axe.run(document);");
        return (await run()).violations.length;
      }, await readFile(axe, "utf8")), 0);
      for (const format of ["PNG", "PDF", "SVG", "Markdown", "JSON"]) {
        await page.getByLabel("Export format").selectOption(format.toLowerCase());
        const download = page.waitForEvent("download", { timeout: 8_000 });
        await page.getByRole("button", { name: "Export", exact: true }).click();
        const file = await download;
        assert.match(file.suggestedFilename(), /\.(png|pdf|svg|md|json)$/);
        assert.ok((await readFile(await file.path())).length > 20);
      }
      const supportsIdb = await page.evaluate(async () => {
        try {
          const database = await new Promise((resolve, reject) => {
            const request = indexedDB.open("good-design-reasons-v1", 1);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
          });
          database.close();
          const transaction = IDBDatabase.prototype.transaction;
          IDBDatabase.prototype.transaction = function (name, mode, options) {
            if (mode === "readwrite") throw new DOMException("Test transaction failure", "InvalidStateError");
            return transaction.call(this, name, mode, options);
          };
          return true;
        } catch {
          return false;
        }
      });
      if (supportsIdb) {
        page.once("dialog", dialog => dialog.accept());
        await page.getByRole("button", { name: "Delete local data" }).click();
        await page.getByText("The browser could not delete its saved data.", { exact: true }).waitFor();
        await page.getByText("The label disappears.", { exact: true }).waitFor();
      }
      await page.setViewportSize({ width: 390, height: 844 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}

function jpegWithGps(jpeg) {
  const tiff = Buffer.alloc(128);
  tiff.write("II");
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(1, 8);
  const entry = (offset, tag, type, count, value) => {
    tiff.writeUInt16LE(tag, offset);
    tiff.writeUInt16LE(type, offset + 2);
    tiff.writeUInt32LE(count, offset + 4);
    tiff.writeUInt32LE(value, offset + 8);
  };
  entry(10, 0x8825, 4, 1, 26);
  tiff.writeUInt16LE(4, 26);
  entry(28, 1, 2, 2, "N".charCodeAt(0));
  entry(40, 2, 5, 3, 80);
  entry(52, 3, 2, 2, "E".charCodeAt(0));
  entry(64, 4, 5, 3, 104);
  for (const [index, coordinate] of [12, 34, 56, 98, 7, 6].entries()) {
    tiff.writeUInt32LE(coordinate, 80 + index * 8);
    tiff.writeUInt32LE(1, 84 + index * 8);
  }
  const exif = Buffer.concat([Buffer.from("Exif\0\0"), tiff]);
  const prefix = Buffer.from([255, 225, (exif.length + 2) >> 8, (exif.length + 2) & 255]);
  return Buffer.concat([jpeg.subarray(0, 2), prefix, exif, jpeg.subarray(2)]);
}

async function exportBytes(page, format) {
  await page.getByLabel("Export format").selectOption(format);
  const next = page.waitForEvent("download", { timeout: 8_000 });
  await page.getByRole("button", { name: "Export", exact: true }).click();
  return readFile(await (await next).path());
}

for (const name of selected) {
  test(`${name}: import, drag, point, evidence, comparison, file safety and local data`, { timeout: 60_000 }, async () => {
    const browser = await engines[name].launch({ executablePath: process.env.GDR_BROWSER_EXECUTABLE, timeout: 15_000 });
    try {
      const page = await browser.newPage({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
      page.setDefaultTimeout(5_000);
      const exceptions = [];
      const externalRequests = [];
      page.on("pageerror", error => exceptions.push(error.message));
      page.on("request", request => {
        if (/^https?:/.test(request.url())) externalRequests.push(request.url());
      });
      await page.goto(html);
      const makeImage = type => page.evaluate(mime => {
        const canvas = document.createElement("canvas");
        canvas.width = 160;
        canvas.height = 100;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#2A523F";
        ctx.fillRect(0, 0, 80, 100);
        ctx.fillStyle = "#F4F7EB";
        ctx.fillRect(80, 0, 80, 100);
        return canvas.toDataURL(mime).split(",")[1];
      }, type);
      const png = Buffer.from(await makeImage("image/png"), "base64");
      const jpeg = jpegWithGps(Buffer.from(await makeImage("image/jpeg"), "base64"));
      assert.ok(jpeg.includes(Buffer.from("Exif\0\0")));
      assert.ok(jpeg.includes(Buffer.from([0x25, 0x88, 4, 0])));
      const file = page.locator("#file");
      await file.setInputFiles({ name: "GPS sample.jpg", mimeType: "image/jpeg", buffer: jpeg });
      await page.getByRole("heading", { name: "GPS sample" }).waitFor();
      let canvas = page.locator(".panel canvas").first();
      await page.waitForFunction(() => {
        const sample = document.querySelector(".panel canvas").getContext("2d").getImageData(15, 15, 1, 1).data;
        return sample[3] === 255;
      });
      const box = await canvas.boundingBox();
      await page.mouse.move(box.x + box.width * 0.18, box.y + box.height * 0.16);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.38, box.y + box.height * 0.38, { steps: 5 });
      assert.equal(await page.locator("#mark-form").isVisible(), false);
      const dragInk = await canvas.evaluate((element, point) => {
        const context = element.getContext("2d");
        const x = Math.floor(element.width * point.x);
        const y = Math.floor(element.height * point.y);
        return [...context.getImageData(x - 2, y - 2, 5, 5).data]
          .filter((value, index) => index % 4 === 0 && value > 150).length;
      }, { x: 0.18, y: 0.16 });
      assert.ok(dragInk > 0, "live selection should paint a visible outline or handle");

      await page.mouse.up();
      await page.getByLabel("What").fill("The solid block groups relevant items.");
      await page.getByLabel("Why", { exact: true }).fill("Readers can locate the related content.");
      await page.getByRole("button", { name: "Measure size", exact: true }).click();
      await page.getByLabel("Pixels per CSS px").fill("2");
      await page.getByRole("button", { name: "Use region size" }).click();
      await page.locator("#form-evidence").getByText(/CSS px at 2/).waitFor();
      await page.getByRole("button", { name: "Save mark" }).click();
      await page.getByRole("button", { name: "Pick contrast colors" }).click();
      await canvas.click({ position: { x: box.width * .2, y: box.height * .5 } });
      await canvas.click({ position: { x: box.width * .8, y: box.height * .5 } });
      await page.locator("#form-evidence").getByText(/Antialiasing/).waitFor();
      await page.getByLabel("What").fill("The two sample regions are distinguishable.");
      await page.getByLabel("Why", { exact: true }).fill("Their brightness difference helps people tell them apart.");
      await page.getByRole("button", { name: "Save mark" }).click();
      await canvas.click({ position: { x: box.width * .55, y: box.height * .53 } });
      await page.getByLabel("What").fill("A point mark links to the dividing edge.");
      await page.getByLabel("Why", { exact: true }).fill("Readers can locate the transition.");
      await page.getByRole("button", { name: "Save mark" }).click();
      const first = JSON.parse((await exportBytes(page, "json")).toString());
      assert.equal(first.marks.length, 3);
      assert.ok(first.marks[0].region.w > 0.15);
      assert.deepEqual([first.marks[2].region.w, first.marks[2].region.h], [0, 0]);
      assert.equal(first.marks[0].evidence.kind, "size");
      assert.equal(first.marks[1].evidence.kind, "contrast");
      assert.ok(!Buffer.from(first.image.dataUrl.split(",")[1], "base64").includes(Buffer.from("Exif\0\0")));
      await page.getByRole("button", { name: "Before & after", exact: true }).click();
      await page.evaluate(base64 => {
        const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
        const dt = new DataTransfer();
        dt.items.add(new File([bytes], "After drop.png", { type: "image/png" }));
        document.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
      }, png.toString("base64"));
      await page.getByText("After · After drop", { exact: true }).waitFor();
      await page.evaluate(base64 => {
        const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
        const dt = new DataTransfer();
        dt.items.add(new File([bytes], "After paste.png", { type: "image/png" }));
        const event = new Event("paste", { bubbles: true, cancelable: true });
        Object.defineProperty(event, "clipboardData", { value: dt });
        document.dispatchEvent(event);
      }, png.toString("base64"));
      await page.getByText("After · After paste", { exact: true }).waitFor();
      await page.getByRole("button", { name: "New mark" }).click();
      await page.getByLabel("What").fill("A separate annotation belongs to the after image.");
      await page.getByLabel("Why", { exact: true }).fill("Readers can distinguish before and after.");
      await page.getByRole("button", { name: "Save mark" }).click();
      const saved = await exportBytes(page, "json");
      const comparison = JSON.parse(saved.toString());
      assert.equal(comparison.before.marks.length, 3);
      assert.equal(comparison.after.marks.length, 1);
      await page.reload();
      await page.getByText("Restored your saved figure.", { exact: true }).waitFor();
      await page.getByText("After · After paste", { exact: true }).waitFor();
      await file.setInputFiles({ name: "comparison.json", mimeType: "application/json", buffer: saved });
      await page.getByText("Figure opened.", { exact: true }).waitFor();

      const hostile = '<script>document.body.dataset.intrusion="yes"</script><img src="https://example.invalid/x">';
      comparison.before.marks[0].what = hostile;
      comparison.before.image.alt = "Mosskiln Studio. Reserve a place.";
      await file.setInputFiles({
        name: "text.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(comparison)),
      });
      await page.getByText(hostile, { exact: true }).waitFor();
      assert.equal(await page.locator("main script, main img").count(), 0);
      await page.reload();
      await page.getByText("Restored your saved figure.", { exact: true }).waitFor();
      const restored = JSON.parse((await exportBytes(page, "json")).toString());
      assert.equal(restored.before.image.width, 160);
      assert.equal(restored.before.image.height, 100);

      for (const format of ["png", "pdf", "svg", "markdown", "json"]) {
        const output = await exportBytes(page, format);
        assert.ok(!output.includes(Buffer.from("Exif\0\0")), format);
        if (format === "png") assert.equal(output.subarray(1, 4).toString(), "PNG");
        if (format === "pdf") {
          assert.equal(output.subarray(0, 8).toString(), "%PDF-1.4");
          const offset = Number(output.toString("latin1").match(/startxref\n(\d+)/)[1]);
          assert.equal(output.subarray(offset, offset + 4).toString(), "xref");
          if (name === "chromium" && process.env.GDR_PREVIEW_DIR) {
            await writeFile(join(process.env.GDR_PREVIEW_DIR, "gdr-export-test.pdf"), output);
          }
        }
        if (format === "svg") {
          for (const match of output.toString().matchAll(/href="data:image\/(?:png|jpeg|webp);base64,([^"]+)"/g)) {
            assert.ok(!Buffer.from(match[1], "base64").includes(Buffer.from("Exif\0\0")));
          }
          assert.equal(await page.evaluate(svg => {
            const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
            return parsed.querySelectorAll("script, parsererror").length;
          }, output.toString()), 0);
        }
        if (format === "markdown") assert.ok(!output.includes(Buffer.from("<script>")));
        if (format === "json") {
          const figure = JSON.parse(output.toString());
          assert.ok(!Buffer.from(figure.before.image.dataUrl.split(",")[1], "base64").includes(Buffer.from("Exif\0\0")));
        }
      }
      for (const item of [
        { name: "unsafe.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg><script>1</script></svg>") },
        { name: "fake.png", mimeType: "image/png", buffer: Buffer.from("<html>fake</html>") },
        { name: "bad.json", mimeType: "application/json", buffer: Buffer.from('{"format":"good-design-reasons","version":2}') },
      ]) {
        await file.setInputFiles(item);
        await page.getByText(/Could not open the file/).waitFor();
        await page.getByText(hostile, { exact: true }).waitFor();
      }
      assert.deepEqual(externalRequests, []);
      assert.deepEqual(exceptions, []);
      page.once("dialog", dialog => dialog.accept());
      await page.getByRole("button", { name: "Delete local data" }).click();
      await page.getByText("Local figure and undo history cleared.", { exact: true }).waitFor();
      await page.reload();
      await page.locator("#workspace[data-ready=true]").waitFor();
      await page.getByRole("heading", { name: "A clearer class signup" }).waitFor();
      assert.equal(await page.locator(".panel").count(), 1);
    } finally {
      await browser.close();
    }
  });
}
