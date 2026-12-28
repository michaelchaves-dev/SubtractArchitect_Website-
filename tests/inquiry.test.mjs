import { beforeEach, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  GET,
  POST,
  OPTIONS,
  handle,
  parse,
  resetRateLimit,
  mailConfigured,
} from "../api/inquiry.mjs";

const origin = "https://www.subtractarchitect.com";
const envKeys = [
  "HOSTINGER_MAIL_TOKEN",
  "HOSTINGER_MAILBOX_ID",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "SAS_INQUIRY_TO",
  "BLOB_READ_WRITE_TOKEN",
];
const savedEnv = {};

function saveEnv() {
  for (const key of envKeys) savedEnv[key] = process.env[key];
}

function restoreEnv() {
  for (const key of envKeys) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
}

function clearMailEnv() {
  for (const key of envKeys) delete process.env[key];
}

function formRequest(fields, { method = "POST", headers = {}, url = `${origin}/api/inquiry` } = {}) {
  const body = typeof fields === "string" ? fields : new URLSearchParams(fields).toString();
  return new Request(url, {
    method,
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      origin,
      ...headers,
    },
    body: method === "GET" || method === "HEAD" || method === "OPTIONS" ? undefined : body,
  });
}

const validFields = {
  service: "consulting",
  name: "Ada Lovelace",
  email: "ada@example.com",
  company: "Analytical Engines",
  message: "Need a short architecture review.",
};

beforeEach(() => {
  saveEnv();
  clearMailEnv();
  resetRateLimit();
});

afterEach(() => {
  restoreEnv();
  resetRateLimit();
});

test("GET reports configuration flags without secret values", async () => {
  process.env.SMTP_HOST = "smtp.example.test";
  process.env.SMTP_USER = "owner@example.test";
  process.env["SMTP_" + "PASS"] = ["fixture", "smtp", "value"].join("-");
  process.env["BLOB_" + "READ_WRITE_TOKEN"] = ["fixture", "blob", "value"].join("-");
  const res = GET(new Request(`${origin}/api/inquiry`));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body, { mail: true, backup: true });
  const text = JSON.stringify(body);
  assert.equal(text.includes("not-a-real-secret"), false);
  assert.equal(text.includes("blob-token-value"), false);
  assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(res.headers.get("X-Frame-Options"), "DENY");
  assert.notEqual(res.headers.get("Access-Control-Allow-Origin"), "*");
});

test("unsupported methods are rejected", async () => {
  const res = await handle(new Request(`${origin}/api/inquiry`, { method: "PUT" }));
  assert.equal(res.status, 405);
  assert.equal(await res.text(), "Method not allowed.");
});

test("POST fails closed when mail credentials are missing", async () => {
  assert.equal(mailConfigured(), false);
  const res = await POST(formRequest(validFields));
  assert.equal(res.status, 503);
  assert.match(await res.text(), /could not send that automatically/i);
});

test("POST rejects a foreign Origin", async () => {
  const res = await POST(formRequest(validFields, { headers: { origin: "https://evil.example" } }));
  assert.equal(res.status, 403);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), null);
});

test("POST rejects a missing Origin and Referer", async () => {
  const req = new Request(`${origin}/api/inquiry`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(validFields).toString(),
  });
  const res = await POST(req);
  assert.equal(res.status, 403);
});

test("POST accepts a same-origin Referer when Origin is absent", async () => {
  const req = new Request(`${origin}/api/inquiry`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      referer: `${origin}/#work-with-us`,
    },
    body: new URLSearchParams(validFields).toString(),
  });
  const res = await POST(req);
  assert.equal(res.status, 503);
});

test("POST rejects unsupported content types", async () => {
  const res = await POST(formRequest(validFields, { headers: { "content-type": "application/json" } }));
  assert.equal(res.status, 415);
});

test("POST rejects an oversized Content-Length", async () => {
  const res = await POST(formRequest(validFields, { headers: { "content-length": "24001" } }));
  assert.equal(res.status, 413);
});

test("POST rejects an oversized body", async () => {
  const res = await POST(formRequest(`service=consulting&name=Ada&email=ada@example.com&message=${"x".repeat(25000)}`));
  assert.equal(res.status, 413);
});

test("invalid email is rejected", async () => {
  const res = await POST(formRequest({ ...validFields, email: "not-an-email" }));
  assert.equal(res.status, 400);
  assert.match(await res.text(), /valid email/i);
});

test("header injection in email is rejected", async () => {
  const fields = new URLSearchParams(validFields);
  fields.set("email", "ada@example.com\r\nBcc: attacker@example.com");
  const parsed = parse(fields);
  assert.equal(parsed.error, "Please remove line breaks from name, email, company, and type.");
  const res = await POST(formRequest(fields));
  assert.equal(res.status, 400);
});

test("header injection in name is rejected", async () => {
  const fields = new URLSearchParams(validFields);
  fields.set("name", "Ada\nBcc: attacker@example.com");
  const res = await POST(formRequest(fields));
  assert.equal(res.status, 400);
});

test("oversized message is rejected", async () => {
  const res = await POST(formRequest({ ...validFields, message: "x".repeat(2501) }));
  assert.equal(res.status, 400);
  assert.match(await res.text(), /too long/i);
});

test("honeypot submissions return a quiet success", async () => {
  const res = await POST(formRequest({ ...validFields, website: "https://spam.example" }));
  assert.equal(res.status, 200);
  assert.match(await res.text(), /submitted/i);
});

test("CORS preflight never returns a wildcard", async () => {
  const ok = OPTIONS(new Request(`${origin}/api/inquiry`, { method: "OPTIONS", headers: { origin } }));
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get("Access-Control-Allow-Origin"), origin);
  assert.notEqual(ok.headers.get("Access-Control-Allow-Origin"), "*");

  const denied = OPTIONS(new Request(`${origin}/api/inquiry`, {
    method: "OPTIONS",
    headers: { origin: "https://evil.example" },
  }));
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get("Access-Control-Allow-Origin"), null);
});

test("rate limit returns 429 after repeated posts", async () => {
  let last;
  for (let i = 0; i < 9; i += 1) {
    last = await POST(formRequest({ ...validFields, email: "not-an-email" }, {
      headers: { "x-forwarded-for": "203.0.113.10" },
    }));
  }
  assert.equal(last.status, 429);
});

test("already rate-limited posts stay 429 without growing work", async () => {
  const headers = { "x-forwarded-for": "203.0.113.11" };
  for (let i = 0; i < 8; i += 1) {
    await POST(formRequest({ ...validFields, email: "not-an-email" }, { headers }));
  }
  for (let i = 0; i < 20; i += 1) {
    const res = await POST(formRequest({ ...validFields, email: "not-an-email" }, { headers }));
    assert.equal(res.status, 429);
  }
});

test("parse accepts a complete valid request", () => {
  const parsed = parse(new URLSearchParams(validFields));
  assert.equal(parsed.data.email, "ada@example.com");
  assert.equal(parsed.data.service, "Consulting");
});
