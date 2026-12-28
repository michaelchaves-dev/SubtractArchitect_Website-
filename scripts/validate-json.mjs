#!/usr/bin/env node
import { readFileSync } from "node:fs";

function load(path) {
  let raw;
  try { raw = readFileSync(path, "utf8"); } catch (error) {
    console.error(`validate-json: unable to read ${path}: ${error.message}`);
    process.exit(1);
  }
  try { return JSON.parse(raw); } catch (error) {
    console.error(`validate-json: ${path} is not valid JSON: ${error.message}`);
    process.exit(1);
  }
}

const library = load("library.json");
const vercel = load("vercel.json");
const pkg = load("package.json");

if (!library || typeof library !== "object" || !library.studio || !Array.isArray(library.families)) {
  console.error("validate-json: library.json is missing studio or families");
  process.exit(1);
}

if (!vercel || !Array.isArray(vercel.headers) || !vercel.functions?.["api/inquiry.mjs"]) {
  console.error("validate-json: vercel.json is missing headers or the inquiry function");
  process.exit(1);
}

const required = [
  "Content-Security-Policy",
  "X-Content-Type-Options",
  "Referrer-Policy",
  "X-Frame-Options",
  "Strict-Transport-Security",
  "Permissions-Policy",
];
const global = vercel.headers.find((entry) => entry.source === "/(.*)");
const keys = new Set((global?.headers || []).map((header) => header.key));
for (const key of required) {
  if (!keys.has(key)) {
    console.error(`validate-json: vercel.json is missing ${key}`);
    process.exit(1);
  }
}

const csp = (global.headers.find((header) => header.key === "Content-Security-Policy") || {}).value || "";
for (const needle of ["'unsafe-inline'", "img-src", "font-src", "media-src", "form-action 'self'", "frame-ancestors 'none'"]) {
  if (!csp.includes(needle)) {
    console.error(`validate-json: CSP is missing ${needle}`);
    process.exit(1);
  }
}

if (JSON.stringify(vercel).includes("Access-Control-Allow-Origin") && JSON.stringify(vercel).includes("*")) {
  console.error("validate-json: vercel.json must not set a wildcard CORS header");
  process.exit(1);
}

if (pkg.private !== true || pkg.type !== "module") {
  console.error("validate-json: package.json must stay private ESM");
  process.exit(1);
}

console.log("validate-json: library.json, vercel.json, and package.json are valid");
