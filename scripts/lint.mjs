#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const roots = ["api", "scripts", "tests"];
const files = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) walk(path);
    else if (/\.(mjs|js|cjs)$/.test(name)) files.push(path);
  }
}

for (const root of roots) {
  try { walk(root); } catch (error) {
    console.error(`lint: unable to read ${root}: ${error.message}`);
    process.exit(1);
  }
}

if (!files.length) {
  console.error("lint: no JavaScript files found");
  process.exit(1);
}

for (const file of files) {
  try {
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  } catch (error) {
    console.error(`lint: syntax error in ${file}`);
    if (error.stderr) console.error(String(error.stderr));
    process.exit(1);
  }
}

console.log(`lint: ${files.length} files passed syntax checks`);
