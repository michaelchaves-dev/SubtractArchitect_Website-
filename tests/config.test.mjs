import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("vercel.json sets the required security headers and no wildcard CORS", () => {
  const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
  const global = vercel.headers.find((entry) => entry.source === "/(.*)");
  const headers = Object.fromEntries(global.headers.map((header) => [header.key, header.value]));
  assert.equal(headers["X-Content-Type-Options"], "nosniff");
  assert.equal(headers["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.equal(headers["X-Frame-Options"], "DENY");
  assert.match(headers["Strict-Transport-Security"], /max-age=31536000/);
  assert.match(headers["Permissions-Policy"], /camera=\(\)/);
  assert.match(headers["Content-Security-Policy"], /script-src 'self' 'unsafe-inline'/);
  assert.match(headers["Content-Security-Policy"], /style-src 'self' 'unsafe-inline'/);
  assert.match(headers["Content-Security-Policy"], /font-src 'self'/);
  assert.match(headers["Content-Security-Policy"], /media-src 'self'/);
  assert.equal(JSON.stringify(vercel).includes("Access-Control-Allow-Origin"), false);
});

test(".gitignore covers env files, private keys, credentials, and node_modules", () => {
  const gitignore = readFileSync(".gitignore", "utf8");
  for (const entry of ["node_modules/", ".env", "*.pem", "*.key", "credentials.json"]) {
    assert.equal(gitignore.includes(entry), true, `missing ${entry}`);
  }
});

test("SECURITY.md stays honest about PQC and FIPS", () => {
  const text = readFileSync("SECURITY.md", "utf8");
  assert.match(text, /does \*\*not\*\* claim post-quantum cryptography, FIPS validation/);
  assert.match(text, /T0/);
  assert.match(text, /T1/);
});

test("sitemap, robots and Web Analytics script are in place", () => {
  const sitemap = readFileSync("sitemap.xml", "utf8");
  for (const path of ["/", "/library/", "/property-protection/"]) {
    assert.equal(sitemap.includes(`<loc>https://www.subtractarchitect.com${path}</loc>`), true, `sitemap missing ${path}`);
  }
  assert.match(readFileSync("robots.txt", "utf8"), /^Sitemap: https:\/\/www\.subtractarchitect\.com\/sitemap\.xml$/m);
  for (const page of ["index.html", "library/index.html", "property-protection/index.html"]) {
    assert.equal(readFileSync(page, "utf8").includes('<script defer src="/_vercel/insights/script.js"></script>'), true, `${page} missing analytics script`);
  }
});
