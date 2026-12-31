"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { aliasesVirtualPaths } = require("../package/build/renderer/build.cjs");

test("the virtual path check reflects the chosen filesystem and cleans up", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "virtual-path-fixture-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "astro"));
  const expected = fs.existsSync(path.join(root, "astro:content"));
  assert.equal(aliasesVirtualPaths(root), expected);
  assert.deepEqual(fs.readdirSync(root), ["astro"]);
});
