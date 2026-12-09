const services = new Map([
  ["post-quantum-readiness", "Free Post-Quantum Readiness Scan"],
  ["tri-two-evidence", "Tri-Two Evidence Assessment"],
  ["ai-efficiency", "Free AI Efficiency Scan"],
  ["consulting", "Consulting"],
  ["robotics", "Robotics & Maintenance"],
  ["work-with-us", "Work With Us"],
]);

const recipient = "Michael@SubtractArchitect.com";
const unavailable = "The form is temporarily unavailable. Please use the email link on the request page.";
const maxBodyBytes = 24_000;

function reply(message, status) {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function POST(request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return reply("Open the request page and submit the form there.", 403);
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") {
    return reply("Unsupported submission format.", 415);
  }
  if (Number(request.headers.get("content-length")) > maxBodyBytes) {
    return reply("Your request is too long.", 413);
  }

  const body = await request.text();
  if (Buffer.byteLength(body) > maxBodyBytes) return reply("Your request is too long.", 413);
  const fields = new URLSearchParams(body);
  const service = services.get(fields.get("service"));
  const name = fields.get("name")?.trim();
  const email = fields.get("email")?.trim();
  const company = fields.get("company")?.trim() ?? "";
  const topic = fields.get("topic")?.trim() ?? "";
  const message = fields.get("message")?.trim();
  const submissionId = fields.get("submissionId");

  if (fields.get("website")) return reply("Thanks. Your request was submitted.", 200);
  if (!service || !name || name.length > 120 || !email || email.length > 254 ||
      !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ||
      company.length > 160 || topic.length > 120 || !message || message.length > 2500) {
    return reply("Check your name, email, and message, then try again.", 400);
  }

  const { RESEND_API_KEY, SAS_INQUIRY_FROM } = process.env;
  if (!RESEND_API_KEY || !SAS_INQUIRY_FROM) return reply(unavailable, 503);

  const headers = {
    Authorization: `Bearer ${RESEND_API_KEY}`,
    "Content-Type": "application/json",
  };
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
        to: [recipient],
        reply_to: email,
        subject: `Website inquiry — ${service}`,
        text: [
          `Name: ${name}`,
          `Email: ${email}`,
          `Company: ${company || "Not provided"}`,
          ...(topic ? [`Request type: ${topic}`] : []),
          "",
          message,
        ].join("\n"),
      }),
    });
    if (result.ok) return reply("Thanks. Your request was submitted.", 200);
    console.error("Inquiry email rejected", result.status);
  } catch {
    console.error("Inquiry email request failed");
  }

  return reply(unavailable, 503);
}
