// SPDX-License-Identifier: MIT

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";

const bundle = await build({
  entryPoints: ["src/ui/main.ts"],
  bundle: true,
  write: false,
  format: "iife",
  target: "es2022",
  legalComments: "inline",
});
const script = bundle.outputFiles[0].text;
const style = await readFile("src/ui/main.css", "utf8");
const hash = text => createHash("sha256").update(text).digest("base64");

const csp = [
  "default-src 'none'",
  "connect-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  `script-src 'sha256-${hash(script)}'`,
  `style-src 'sha256-${hash(style)}'`,
].join("; ");

await mkdir("dist", { recursive: true });
await writeFile("dist/index.html", `<!doctype html>
<!-- SPDX-License-Identifier: MIT -->
<html lang="en">
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Good Design Reasons</title>
<style>${style}</style>
<main>
  <h1>Good Design Reasons</h1>
  <p>Annotate a design and explain why it is good or bad.</p>
</main>
<script>${script}</script>
</html>
`);
