#!/usr/bin/env node
// Fail-closed secret hygiene scan. Looks for committed credentials, private
// keys, and filled secret assignments. Environment-variable NAMES in source
// comments are allowed. Any scanner error exits non-zero.
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { basename, extname } from "node:path";

const skipExt = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".ico", ".woff", ".woff2", ".mp4", ".pdf"]);
const forbiddenNames = [
  /^\.env$/i,
  /^\.env\..+/i,
  /^id_rsa$/i,
  /^id_ed25519$/i,
  /^id_ecdsa$/i,
  /\.pem$/i,
  /\.p12$/i,
  /\.pfx$/i,
  /^credentials\.json$/i,
  /credentials.*\.json$/i,
  /^service-account.*\.json$/i,
];

const patterns = [
  { name: "private-key", re: /-----BEGIN (?:RSA |OPENSSH |EC |DSA |ENCRYPTED )?PRIVATE KEY-----/ },
  { name: "aws-access-key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "github-token", re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/ },
  { name: "github-pat", re: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/ },
  { name: "slack-token", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { name: "stripe-live", re: /\bsk_live_[A-Za-z0-9]{16,}\b/ },
  { name: "google-api-key", re: /\bAIza[0-9A-Za-z\-_]{20,}\b/ },
  { name: "filled-smtp-pass", re: /\bSMTP_PASS\s*[:=]\s*['"]?(?!\$\{|process\.env)[^\s'"]{4,}/ },
  { name: "filled-mail-token", re: /\bHOSTINGER_MAIL_TOKEN\s*[:=]\s*['"]?(?!\$\{|process\.env)[^\s'"]{8,}/ },
  { name: "filled-blob-token", re: /\bBLOB_READ_WRITE_TOKEN\s*[:=]\s*['"]?(?!\$\{|process\.env)[^\s'"]{8,}/ },
  { name: "filled-password-assign", re: /\b(?:password|passwd|pwd)\s*[:=]\s*['"][^'"]{6,}['"]/i },
];

function fail(message) {
  console.error(`secret-scan: ${message}`);
  process.exit(1);
}

let files;
try {
  const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" });
  const untracked = execFileSync("git", ["ls-files", "-z", "--others", "--exclude-standard"], { encoding: "utf8" });
  files = [...new Set(`${tracked}${untracked}`.split("\0").filter(Boolean))];
} catch (error) {
  fail(`unable to list tracked files (${error && error.message})`);
}

if (!files.length) fail("no tracked files found");

const findings = [];
for (const file of files) {
  const name = basename(file);
  if (forbiddenNames.some((re) => re.test(name))) {
    findings.push(`${file}: forbidden credential filename`);
    continue;
  }
  if (skipExt.has(extname(file).toLowerCase())) continue;
  let st;
  try { st = statSync(file); } catch (error) { fail(`unable to stat ${file} (${error && error.message})`); }
  if (!st.isFile() || st.size > 1_500_000) continue;
  let text;
  try { text = readFileSync(file, "utf8"); } catch (error) { fail(`unable to read ${file} (${error && error.message})`); }
  if (text.includes("\u0000")) continue;
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const pattern of patterns) {
      if (pattern.re.test(line)) findings.push(`${file}:${index + 1}: ${pattern.name}`);
    }
  });
}

if (findings.length) {
  for (const finding of findings) console.error(finding);
  fail(`${findings.length} finding(s)`);
}

console.log(`secret-scan: clean (${files.length} tracked files)`);
