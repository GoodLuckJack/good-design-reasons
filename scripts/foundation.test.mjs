// SPDX-License-Identifier: MIT

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";

test("the offline build is a single HTML file with matching CSP hashes", async () => {
  assert.deepEqual(await readdir("dist"), ["index.html"]);
  const html = await readFile("dist/index.html", "utf8");
  const [, csp] = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
  assert.match(csp, /(?:^|; )connect-src 'none'(?:;|$)/);
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
  for (const [tag, directive] of [["script", "script-src"], ["style", "style-src"]]) {
    const bodies = [...html.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))];
    assert.equal(bodies.length, 1);
    const digest = createHash("sha256").update(bodies[0][1]).digest("base64");
    assert.ok(csp.split("; ").includes(`${directive} 'sha256-${digest}'`));
  }
  assert.doesNotMatch(html, /<(?:script|link|img)\b[^>]*\b(?:src|href)=/i);
});
