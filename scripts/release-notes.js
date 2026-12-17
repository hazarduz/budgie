#!/usr/bin/env node
// Prints the CHANGELOG.md section for a version (used as the GitHub
// Release notes, and read back into Settings → Updates by src/lib/updater.ts).
"use strict";
const fs = require("node:fs");

const version = process.argv[2];
if (!version) {
  console.error("Usage: node scripts/release-notes.js <version>");
  process.exit(1);
}
const text = fs.readFileSync("CHANGELOG.md", "utf8");
const esc = version.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const m = text.match(
  new RegExp(`^## \\[?v?${esc}\\]?[^\\n]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m")
);
console.log(m ? m[1].trim() : `Budgie ${version}`);
