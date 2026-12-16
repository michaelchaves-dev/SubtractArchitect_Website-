// Website inquiry endpoint (Vercel function). Emails each request through the
// Hostinger mailbox over SMTP. The visitor sees success only when the email was
// accepted by the mail server. If email fails, the request is still kept in the
// private backup and the visitor gets an error plus a one-tap email fallback.
// Env vars (Vercel > Project > Settings > Environment Variables):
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
  ["post-quantum-readiness", "Free Post-Quantum Readiness Scan"],
  ["tri-two-evidence", "Tri-Two Evidence Assessment"],
  ["ai-efficiency", "Free AI Efficiency Scan"],
  ["consulting", "Consulting"],
  ["robotics", "Robotics & Maintenance"],
  ["work-with-us", "Work With Us"],
  ["property-protection", "Property Protection"],
]);

// Extra fields each form may send: [field, label, maxLength, multi]
const extras = {
  "post-quantum-readiness": [["industry", "Industry", 80], ["scope", "Scope", 80, true]],
  "tri-two-evidence": [["role", "Role", 120], ["system", "AI system", 200], ["volume", "Decisions per month", 40]],
  "ai-efficiency": [["team_size", "Team size", 40], ["ai_spend", "Monthly AI spend", 40], ["tools", "Tools", 200]],
  "consulting": [["phone", "Phone", 40], ["interest", "Interests", 60, true], ["timeline", "Timeline", 40], ["budget", "Budget", 40]],
  "robotics": [["service_needed", "Service needed", 60, true], ["units", "Units", 200], ["location", "Location", 120], ["urgency", "Urgency", 40]],
  "work-with-us": [],
  "property-protection": [["phone", "Phone", 40], ["role", "Role", 80]],
};
const needsMessage = new Set(["tri-two-evidence", "consulting", "robotics", "work-with-us", "property-protection"]);
const needsCompany = new Set(["post-quantum-readiness", "tri-two-evidence", "ai-efficiency", "consulting", "robotics"]);

const defaultRecipient = "Michael@SubtractArchitect.com";
const unavailable = "We could not send that automatically. Please email it to Michael@SubtractArchitect.com.";
const maxBodyBytes = 24_000;
const emailRe = /^[^\s@,;<>"]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;

const clean = (v, max) =>
  String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
const oneLine = (v) => v.replace(/[\r\n]+/g, " ");

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(Object.assign(new Error("timeout"), { name: "TimeoutError" })), ms); }),
  ]).finally(() => clearTimeout(timer));
}

function reply(message, status) {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function mailConfig() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  return { host: SMTP_HOST, port: Number(SMTP_PORT) || 465, user: SMTP_USER, pass: SMTP_PASS };
}

// Health check: says whether mail and backup are configured. Never returns values.
export function GET() {
  const body = JSON.stringify({ mail: Boolean(mailConfig()), backup: Boolean(process.env.BLOB_READ_WRITE_TOKEN) });
  return new Response(body, { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}

export function parse(fields) {
  if (fields.get("website")) return { spam: true };
  const key = fields.get("service");
  const service = services.get(key);
  if (!service) return { error: "Unknown request type." };
  const name = oneLine(clean(fields.get("name"), 120));
  const email = oneLine(clean(fields.get("email"), 254));
  const company = oneLine(clean(fields.get("company"), 160));
  const topic = oneLine(clean(fields.get("topic"), 120));
  const message = clean(fields.get("message"), 2500);
  if (!name) return { error: "Please add your name." };
  if (!emailRe.test(email)) return { error: "Please add a valid email address." };
  if (needsCompany.has(key) && !company) return { error: "Please add your company." };
  if (needsMessage.has(key) && !message) return { error: "Please add a short message." };
  const details = [];
  for (const [field, label, max, multi] of extras[key]) {
    const values = (multi ? fields.getAll(field).slice(0, 10) : [fields.get(field)])
      .map((v) => oneLine(clean(v, max))).filter(Boolean);
    if (values.length) details.push(`${label}: ${values.join(", ")}`);
  }
  return { data: { key, service, name, email, company, topic, message, details } };
}

export async function POST(request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return reply("Open the request page and submit the form there.", 403);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/x-www-form-urlencoded") {
    return reply("Unsupported submission format.", 415);
  }
  if (Number(request.headers.get("content-length")) > maxBodyBytes) return reply("Your request is too long.", 413);

  const body = await request.text();
  if (Buffer.byteLength(body) > maxBodyBytes) return reply("Your request is too long.", 413);
  const fields = new URLSearchParams(body);
  const parsed = parse(fields);
  if (parsed.spam) return reply("Thanks. Your request was submitted.", 200);
  if (parsed.error) return reply(parsed.error, 400);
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

  // 2. Email through the Hostinger mailbox.
  let sent = false;
  const mail = mailConfig();
  if (mail) {
    const { host, port, user, pass } = mail;
    const transport = nodemailer.createTransport({
      host, port, secure: port === 465,
      auth: { user, pass },
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 9000,
    });
    try {
      await transport.sendMail({
        from: { name: "SubtractArchitect.com website", address: user },
        to: process.env.SAS_INQUIRY_TO || defaultRecipient,
        replyTo: { name: d.name, address: d.email },
        subject: `Website request: ${d.service} (${d.company || d.name})`.slice(0, 160),
        text: [
          `Request: ${d.service}`,
          `Name: ${d.name}`,
          `Email: ${d.email}`,
          `Company: ${d.company || "Not provided"}`,
          ...(d.topic ? [`Type: ${d.topic}`] : []),
          ...d.details,
          "",
          d.message || "(no message)",
          "",
          `Sent: ${received}`,
        ].join("\n"),
      });
      sent = true;
      console.log("Inquiry emailed", { service: d.key, saved });
    } catch (e) {
      console.error("Inquiry email failed", { service: d.key, code: e && e.code, saved });
    }
  } else {
    console.error("Inquiry email skipped: mail settings missing", { service: d.key, saved });
  }

  // Success only when the email actually went out. A saved backup alone is not
  // a delivered request, so the visitor is told to use the email fallback.
  if (sent) {
    return reply("Thank you. Your request is in, and Michael will reply within 2 business days.", 200);
  }
  return reply(unavailable, 503);
}
