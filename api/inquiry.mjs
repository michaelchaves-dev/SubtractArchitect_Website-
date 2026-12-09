// Website inquiry endpoint (Vercel function). Emails each request through Resend.
// Required env vars (Vercel > Project > Settings > Environment Variables):
//   RESEND_API_KEY     Resend API key
//   SAS_INQUIRY_FROM   verified sender, e.g. "Subtract Architect Studios <inquiries@subtractarchitect.com>"
// Optional:
//   SAS_INQUIRY_TO     where requests go (default Michael@SubtractArchitect.com)

const services = new Map([
  ["post-quantum-readiness", "Free Post-Quantum Readiness Scan"],
  ["tri-two-evidence", "Tri-Two Evidence Assessment"],
  ["ai-efficiency", "Free AI Efficiency Scan"],
  ["consulting", "Consulting"],
  ["robotics", "Robotics & Maintenance"],
  ["work-with-us", "Work With Us"],
]);

// Extra fields each form may send: [field, label, maxLength, multi]
const extras = {
  "post-quantum-readiness": [["industry", "Industry", 80], ["scope", "Scope", 80, true]],
  "tri-two-evidence": [["role", "Role", 120], ["system", "AI system", 200], ["volume", "Decisions per month", 40]],
  "ai-efficiency": [["team_size", "Team size", 40], ["ai_spend", "Monthly AI spend", 40], ["tools", "Tools", 200]],
  "consulting": [["phone", "Phone", 40], ["interest", "Interests", 60, true], ["timeline", "Timeline", 40], ["budget", "Budget", 40]],
  "robotics": [["service_needed", "Service needed", 60, true], ["units", "Units", 200], ["location", "Location", 120], ["urgency", "Urgency", 40]],
  "work-with-us": [],
};
const needsMessage = new Set(["tri-two-evidence", "consulting", "robotics", "work-with-us"]);
const needsCompany = new Set(["post-quantum-readiness", "tri-two-evidence", "ai-efficiency", "consulting", "robotics"]);

const defaultRecipient = "Michael@SubtractArchitect.com";
const unavailable = "The form is temporarily unavailable. Please email Michael@SubtractArchitect.com.";
const maxBodyBytes = 24_000;
const emailRe = /^[^\s@,;<>"]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;

const clean = (v, max) =>
  String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
const oneLine = (v) => v.replace(/[\r\n]+/g, " ");

function reply(message, status) {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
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

  const { RESEND_API_KEY, SAS_INQUIRY_FROM, SAS_INQUIRY_TO } = process.env;
  if (!RESEND_API_KEY || !SAS_INQUIRY_FROM) return reply(unavailable, 503);

  const headers = { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" };
  const submissionId = fields.get("submissionId");
  if (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(submissionId ?? "")) {
    headers["Idempotency-Key"] = `sas-inquiry/${submissionId}`;
  }

  try {
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(9000),
      body: JSON.stringify({
        from: SAS_INQUIRY_FROM,
        to: [SAS_INQUIRY_TO || defaultRecipient],
        reply_to: d.email,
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
          `Sent: ${new Date().toISOString()}`,
        ].join("\n"),
      }),
    });
    if (result.ok) return reply("Thank you. Your request is in, and Michael will reply within 2 business days.", 200);
    console.error("Inquiry email rejected", result.status);
  } catch {
    console.error("Inquiry email request failed");
  }
  return reply(unavailable, 503);
}
