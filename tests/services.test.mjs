import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "../api/inquiry.mjs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const select = html.slice(html.indexOf('<select name="service"'), html.indexOf("</select>"));
const options = [...select.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);

const base = { name: "Ada Lovelace", email: "ada@example.com", message: "Hello from the test." };

test("the request form offers every new service", () => {
  for (const key of ["router", "training", "newsletter", "pro-bono"]) assert.ok(options.includes(key), key);
});

test("every option on the request form is accepted by the API", () => {
  assert.ok(options.length >= 10);
  for (const service of options) {
    const parsed = parse(new URLSearchParams({ ...base, service }));
    assert.equal(parsed.error, undefined, `${service}: ${parsed.error}`);
    assert.ok(parsed.data.service, service);
  }
});

test("Reviews are labeled as Reviews, not free scans", () => {
  assert.equal(parse(new URLSearchParams({ ...base, service: "ai-efficiency" })).data.service, "AI Efficiency Review");
  assert.equal(parse(new URLSearchParams({ ...base, service: "post-quantum-readiness" })).data.service, "Post-Quantum Readiness Review");
});

test("new services keep their extra fields", () => {
  const r = parse(new URLSearchParams({ ...base, service: "router", ai_spend: "$2,000" }));
  assert.deepEqual(r.data.details, ["Monthly AI spend: $2,000"]);
  const t = parse(new URLSearchParams({ ...base, service: "training", team_size: "25" }));
  assert.deepEqual(t.data.details, ["Team size: 25"]);
});
