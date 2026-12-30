// SPDX-License-Identifier: MIT

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const read = path => readFileSync(path, "utf8");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const manifest = JSON.parse(read("package.json"));
const lock = JSON.parse(read("package-lock.json"));
const allowed = new Set([
  "MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause",
  "Apache-2.0", "0BSD", "BlueOak-1.0.0", "MPL-2.0",
]);

assert.equal(manifest.license, "MIT");
assert.match(read("LICENSE"), /Copyright \(c\) 2026 GoodLuckJack/);
assert.deepEqual(manifest.dependencies ?? {}, {});
assert.deepEqual(manifest.devDependencies, lock.packages[""].devDependencies);
for (const version of Object.values(manifest.devDependencies)) {
  assert.match(version, /^\d+\.\d+\.\d+$/);
}

const locked = Object.entries(lock.packages).filter(([path]) => path !== "");
for (const [path, entry] of locked) {
  assert.ok(entry.dev && allowed.has(entry.license), `Unexpected package license: ${path}`);
  assert.match(entry.integrity, /^sha512-/);
}
console.log(`PASS: exact pins, no runtime dependencies, ${locked.length} lockfile license declarations`);

const required = [
  "LICENSE", "THIRD_PARTY_NOTICES.txt", "docs/PROVENANCE.md",
  "docs/REFERENCES.md", "CITATION.cff", "CONTRIBUTING.md",
  "SECURITY.md", "CHANGELOG.md", "AGENTS.md", "README.md",
];
for (const path of required) assert.ok(read(path).trim(), `Missing content: ${path}`);

const files = git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
  .split("\0").filter(Boolean);
const source = /\.(?:[cm]?[jt]s|css|html)$/;
const privatePath = /(?:^|\/)(?:\.env(?:\.|$)|id_(?:rsa|ed25519)|[^/]+\.(?:pem|key|p12|pfx)$)/i;
const secret = /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{25,}|github_pat_[A-Za-z0-9_]{25,}|(?:AKIA|ASIA)[A-Z0-9]{16}|xox[baprs]-[A-Za-z0-9-]{15,}/;
const localPath = /(?:\/(?:Users|home)\/[^/\s]+\/|[A-Z]:\\Users\\)/;
for (const path of files) {
  assert.doesNotMatch(path, privatePath, `Private filename: ${path}`);
  const content = read(path);
  if (source.test(path)) {
    assert.ok(content.split("\n", 1)[0].includes("SPDX-License-Identifier: MIT"), `Missing SPDX header: ${path}`);
  }
  assert.ok(!secret.test(content) && !localPath.test(content), `Sensitive pattern: ${path}`);
}

assert.equal(git("remote", "-v"), "");
const identities = git("log", "--all", "--format=%ae%n%ce").split("\n").filter(Boolean);
assert.ok(identities.every(email => /^[^@]+@users\.noreply\.github\.com$/.test(email)));
console.log(`PASS: required files, SPDX headers, secret and local path patterns, Git history and remotes (${files.length} files scanned)`);

// The approved bundled-material exceptions apply to this exact package version.
assert.equal(manifest.devDependencies.typescript, "5.9.3", "Review TypeScript notices before upgrading.");
const notice = read("THIRD_PARTY_NOTICES.txt");
for (const material of ["W3C and Unicode", "WHATWG DOM", "CC BY 4.0"]) {
  assert.ok(notice.includes(material), `Missing approved development notice: ${material}`);
}
console.log("PASS: TypeScript 5.9.3 development-only license exceptions recorded");
