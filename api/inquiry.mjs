// Website inquiry endpoint (Vercel function). Emails each request from the
// Hostinger mailbox, through the Hostinger Mail API when HOSTINGER_MAIL_TOKEN is
// set (a token scoped to that one mailbox, no password needed), else over SMTP. The visitor sees success only when the email was
// accepted by the mail server. If email fails, the request is still kept in the
// private backup and the visitor gets an error plus a one-tap email fallback.
// Secrets come from the environment only. Missing mail credentials fail closed.
// Env vars (Vercel > Project > Settings > Environment Variables):
//   HOSTINGER_MAIL_TOKEN   Mail API token scoped to the sending mailbox (preferred)
//   HOSTINGER_MAILBOX_ID   that mailbox's resource ID (AC...)
//   SMTP_HOST   smtp.hostinger.com        SMTP_PORT  465
//   SMTP_USER   the sending mailbox, e.g. michael@subtractarchitect.com
//   SMTP_PASS   that mailbox's password (entered by the owner in Vercel only)
//   SAS_INQUIRY_TO   where requests go (default Michael@SubtractArchitect.com)
//   BLOB_READ_WRITE_TOKEN  set by the connected private Blob store; every request
//                          is also saved there as a backup copy (leads/YYYY-MM-DD/)
import nodemailer from "nodemailer";
import { put } from "@vercel/blob";
import { randomUUID } from "node:crypto";

const services = new Map([
  ["post-quantum-readiness", "Post-Quantum Readiness Review"],
  ["tri-two-evidence", "Tri-Two Evidence Assessment"],
  ["ai-efficiency", "AI Efficiency Review"],
  ["router", "SubtracToken Router access"],
  ["training", "AI training for a team"],
  ["consulting", "Consulting"],
  ["robotics", "Robotics & Maintenance"],
  ["work-with-us", "Work With Us"],
  ["property-protection", "Property Protection"],
  ["newsletter", "Publications"],
  ["pro-bono", "Pro bono or community project"],
]);

// Extra fields each form may send: [field, label, maxLength, multi]
const phone = ["phone", "Phone", 40];
const extras = {
  "post-quantum-readiness": [phone, ["industry", "Industry", 80], ["scope", "Scope", 80, true]],
  "tri-two-evidence": [phone, ["role", "Role", 120], ["system", "AI system", 200], ["volume", "Decisions per month", 40]],
  "ai-efficiency": [phone, ["team_size", "Team size", 40], ["ai_spend", "Monthly AI spend", 40], ["tools", "Tools", 200]],
  "router": [phone, ["ai_spend", "Monthly AI spend", 40]],
  "training": [phone, ["team_size", "Team size", 40]],
  "newsletter": [phone],
  "pro-bono": [phone],
  "consulting": [phone, ["interest", "Interests", 60, true], ["timeline", "Timeline", 40], ["budget", "Budget", 40]],
  "robotics": [phone, ["service_needed", "Service needed", 60, true], ["units", "Units", 200], ["location", "Location", 120], ["urgency", "Urgency", 40]],
  "work-with-us": [phone],
  "property-protection": [phone, ["role", "Role", 80]],
};
// The site has one request form: every request needs a message; company is optional.
const needsMessage = new Set(services.keys());
const needsCompany = new Set();
const allowedFields = new Set([
  "website", "service", "name", "email", "company", "topic", "message", "submissionId", "phone",
  "industry", "scope", "role", "system", "volume", "team_size", "ai_spend", "tools",
  "interest", "timeline", "budget", "service_needed", "units", "location", "urgency",
]);

const defaultRecipient = "Michael@SubtractArchitect.com";
const unavailable = "We could not send that automatically. Please email it to Michael@SubtractArchitect.com.";
const maxBodyBytes = 24_000;
const maxFields = 40;
const maxFieldBytes = 4_000;
const emailRe = /^[^\s@,;<>"]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;
const headerBreak = /[\r\n\0\u2028\u2029]/;
const rateWindowMs = 10 * 60 * 1000;
const rateMax = 8;
const rateHits = new Map();

const apiSecurityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Cache-Control": "no-store",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

const clean = (v, max) =>
  String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
const oneLine = (v) => v.replace(/[\r\n\u2028\u2029]+/g, " ");

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(Object.assign(new Error("timeout"), { name: "TimeoutError" })), ms); }),
  ]).finally(() => clearTimeout(timer));
}

function requestOrigin(request) {
  try { return new URL(request.url).origin; } catch { return ""; }
}

function allowedOrigin(request) {
  const expected = requestOrigin(request);
  if (!expected) return false;
  const origin = request.headers.get("origin");
  if (origin) return origin === expected;
  const referer = request.headers.get("referer");
  if (!referer) return false;
  try { return new URL(referer).origin === expected; } catch { return false; }
}

function corsHeaders(request) {
  const origin = request.headers.get("origin");
  const expected = requestOrigin(request);
  if (origin && expected && origin === expected) {
    return { "Access-Control-Allow-Origin": origin, Vary: "Origin" };
  }
  return { Vary: "Origin" };
}

function applyHeaders(headers, request) {
  const out = new Headers(headers);
  for (const [key, value] of Object.entries(apiSecurityHeaders)) out.set(key, value);
  for (const [key, value] of Object.entries(corsHeaders(request))) out.set(key, value);
  if (out.get("Access-Control-Allow-Origin") === "*") out.delete("Access-Control-Allow-Origin");
  return out;
}

function reply(message, status, request) {
  return new Response(message, {
    status,
    headers: applyHeaders({ "Content-Type": "text/plain; charset=utf-8" }, request),
  });
}

function json(body, status, request) {
  return new Response(body, {
    status,
    headers: applyHeaders({ "Content-Type": "application/json" }, request),
  });
}

function clientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim().slice(0, 64) || "unknown";
  return (request.headers.get("x-real-ip") || "unknown").slice(0, 64);
}

export function resetRateLimit() {
  rateHits.clear();
}

function rateLimited(ip) {
  const now = Date.now();
  const recent = (rateHits.get(ip) || []).filter((t) => now - t < rateWindowMs);
  if (recent.length >= rateMax) {
    rateHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  rateHits.set(ip, recent);
  if (rateHits.size > 5000) {
    for (const [key, times] of rateHits) {
      if (!times.some((t) => now - t < rateWindowMs)) rateHits.delete(key);
    }
  }
  return false;
}

function hasHeaderInjection(value) {
  return headerBreak.test(String(value ?? ""));
}

function fieldTooLong(value, max) {
  return String(value ?? "").length > max;
}

const mailApiBase = "https://api.mail.hostinger.com/api/v1";
export function mailApiConfig() {
  const { HOSTINGER_MAIL_TOKEN, HOSTINGER_MAILBOX_ID } = process.env;
  if (!HOSTINGER_MAIL_TOKEN || !/^[A-Za-z0-9]+$/.test(HOSTINGER_MAILBOX_ID || "")) return null;
  return { token: HOSTINGER_MAIL_TOKEN, mailbox: HOSTINGER_MAILBOX_ID };
}

export function mailConfig() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  return { host: SMTP_HOST, port: Number(SMTP_PORT) || 465, user: SMTP_USER, pass: SMTP_PASS };
}

export function inquiryRecipient() {
  const to = process.env.SAS_INQUIRY_TO || defaultRecipient;
  if (!emailRe.test(to) || hasHeaderInjection(to)) return null;
  return to;
}

export function mailConfigured() {
  return Boolean((mailApiConfig() || mailConfig()) && inquiryRecipient());
}

// Health check: says whether mail and backup are configured. Never returns values.
export function GET(request) {
  const body = JSON.stringify({ mail: mailConfigured(), backup: Boolean(process.env.BLOB_READ_WRITE_TOKEN) });
  return json(body, 200, request);
}

export function OPTIONS(request) {
  if (request.headers.get("origin") && !allowedOrigin(request)) {
    return reply("Open the request page and submit the form there.", 403, request);
  }
  return new Response(null, {
    status: 204,
    headers: applyHeaders({
      Allow: "GET, POST, OPTIONS",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "600",
    }, request),
  });
}

export function parse(fields) {
  if ([...fields.keys()].length > maxFields) return { error: "Your request is too long." };
  for (const [key, value] of fields.entries()) {
    if (!allowedFields.has(key)) continue;
    if (String(value).length > maxFieldBytes) return { error: "Your request is too long." };
  }
  if (fields.get("website")) return { spam: true };
  const key = fields.get("service");
  const service = services.get(key);
  if (!service) return { error: "Unknown request type." };

  const rawName = fields.get("name");
  const rawEmail = fields.get("email");
  const rawCompany = fields.get("company");
  const rawTopic = fields.get("topic");
  const rawMessage = fields.get("message");
  if (hasHeaderInjection(rawName) || hasHeaderInjection(rawEmail) || hasHeaderInjection(rawCompany) || hasHeaderInjection(rawTopic)) {
    return { error: "Please remove line breaks from name, email, company, and type." };
  }
  if (fieldTooLong(rawName, 120) || fieldTooLong(rawEmail, 254) || fieldTooLong(rawCompany, 160) || fieldTooLong(rawTopic, 120) || fieldTooLong(rawMessage, 2500)) {
    return { error: "Your request is too long." };
  }

  const name = oneLine(clean(rawName, 120));
  const email = oneLine(clean(rawEmail, 254));
  const company = oneLine(clean(rawCompany, 160));
  const topic = oneLine(clean(rawTopic, 120));
  const message = clean(rawMessage, 2500);
  if (!name) return { error: "Please add your name." };
  if (!emailRe.test(email) || hasHeaderInjection(email)) return { error: "Please add a valid email address." };
  if (needsCompany.has(key) && !company) return { error: "Please add your company." };
  if (needsMessage.has(key) && !message) return { error: "Please add a short message." };
  const details = [];
  for (const [field, label, max, multi] of extras[key]) {
    const rawValues = multi ? fields.getAll(field).slice(0, 10) : [fields.get(field)];
    for (const raw of rawValues) {
      if (hasHeaderInjection(raw)) return { error: "Please remove line breaks from the extra fields." };
      if (fieldTooLong(raw, max)) return { error: "Your request is too long." };
    }
    const values = rawValues.map((v) => oneLine(clean(v, max))).filter(Boolean);
    if (values.length) details.push(`${label}: ${values.join(", ")}`);
  }
  return { data: { key, service, name, email, company, topic, message, details } };
}

function contentLengthTooLarge(request) {
  const raw = request.headers.get("content-length");
  if (raw == null || raw === "") return false;
  if (!/^[0-9]+$/.test(raw)) return true;
  return Number(raw) > maxBodyBytes;
}

export async function POST(request) {
  if (!allowedOrigin(request)) {
    return reply("Open the request page and submit the form there.", 403, request);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/x-www-form-urlencoded") {
    return reply("Unsupported submission format.", 415, request);
  }
  if (contentLengthTooLarge(request)) return reply("Your request is too long.", 413, request);
  if (rateLimited(clientIp(request))) {
    return reply("Please wait a few minutes and try again.", 429, request);
  }

  const body = await request.text();
  if (Buffer.byteLength(body) > maxBodyBytes) return reply("Your request is too long.", 413, request);
  const fields = new URLSearchParams(body);
  const parsed = parse(fields);
  if (parsed.spam) return reply("Thanks. Your request was submitted.", 200, request);
  if (parsed.error) return reply(parsed.error, 400, request);
  const d = parsed.data;

  const received = new Date().toISOString();
  const lead = { received, service: d.service, name: d.name, email: d.email, company: d.company,
    type: d.topic, details: d.details, message: d.message };

  // 1. Backup copy first, so a lead survives even if email fails.
  let saved = false;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const path = `leads/${received.slice(0, 10)}/${received.replace(/[:.]/g, "-")}-${d.key}-${randomUUID().slice(0, 8)}.json`;
      await withTimeout(put(path, JSON.stringify(lead, null, 2),
        { access: "private", contentType: "application/json", addRandomSuffix: false, abortSignal: AbortSignal.timeout(6000) }), 6500);
      saved = true;
    } catch (e) {
      console.error("Inquiry backup failed", { service: d.key, error: e && e.name });
    }
  }

  // 2. Email through the Hostinger mailbox. Missing credentials fail closed.
  const to = inquiryRecipient();
  const api = mailApiConfig();
  const mail = mailConfig();
  if (!to || (!api && !mail)) {
    console.error("Inquiry email skipped: mail settings missing", { service: d.key, saved });
    return reply(unavailable, 503, request);
  }

  const subject = `Website request: ${d.service} (${d.company || d.name})`.slice(0, 160);
  const text = [
    `Request: ${d.service}`,
    `Name: ${d.name}`,
    `Email: ${d.email}  (reply to this address)`,
    `Company: ${d.company || "Not provided"}`,
    ...(d.topic ? [`Type: ${d.topic}`] : []),
    ...d.details,
    "",
    d.message || "(no message)",
    "",
    `Sent: ${received}`,
  ].join("\n");
  let sent = false;
  if (api) {
    try {
      const res = await fetch(`${mailApiBase}/mailboxes/${api.mailbox}/send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${api.token}`, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ to: [to], displayName: "SubtractArchitect.com website", subject, text }),
        signal: AbortSignal.timeout(12000),
      });
      if (res.ok) {
        sent = true;
        console.log("Inquiry emailed", { service: d.key, via: "mail-api", saved });
      } else {
        let code = "";
        try { code = (await res.json())?.error?.code || ""; } catch {}
        console.error("Inquiry email failed", { service: d.key, via: "mail-api", status: res.status, code, saved });
      }
    } catch (e) {
      console.error("Inquiry email failed", { service: d.key, via: "mail-api", error: e && e.name, saved });
    }
  }
  if (!sent && mail) {
    const { host, port, user, pass } = mail;
    const transport = nodemailer.createTransport({
      host, port, secure: port === 465,
      auth: { user, pass },
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 9000,
    });
    try {
      await transport.sendMail({
        from: { name: "SubtractArchitect.com website", address: user },
        to,
        replyTo: { name: d.name, address: d.email },
        subject,
        text,
      });
      sent = true;
      console.log("Inquiry emailed", { service: d.key, via: "smtp", saved });
    } catch (e) {
      console.error("Inquiry email failed", { service: d.key, via: "smtp", code: e && e.code, saved });
    }
  }

  // Success only when the email actually went out. A saved backup alone is not
  // a delivered request, so the visitor is told to use the email fallback.
  if (sent) {
    return reply("Thank you. Your request is in, and Michael will reply within 2 business days.", 200, request);
  }
  return reply(unavailable, 503, request);
}

export async function handle(request) {
  const method = String(request.method || "GET").toUpperCase();
  if (method === "GET" || method === "HEAD") return GET(request);
  if (method === "POST") return POST(request);
  if (method === "OPTIONS") return OPTIONS(request);
  return reply("Method not allowed.", 405, request);
}

export default { fetch: handle };
