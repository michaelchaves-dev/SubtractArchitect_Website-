const form = document.querySelector("form");
const statusMessage = form.querySelector(".status");
const button = form.querySelector("button");
let submissionId;

form.addEventListener("input", () => {
  submissionId = undefined;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (button.disabled) return;

  const fields = new URLSearchParams(new FormData(form));
  submissionId ??= crypto.randomUUID();
  fields.set("submissionId", submissionId);
  button.disabled = true;
  statusMessage.textContent = "Sending your request…";

  try {
    const response = await fetch(form.action, { method: "POST", body: fields });
    if (!response.headers.get("content-type")?.startsWith("text/plain")) {
      throw new Error("Unexpected response");
    }
    statusMessage.textContent = await response.text();
    if (response.ok) {
      form.reset();
      submissionId = undefined;
    } else if (response.status >= 500 && response.status !== 503) {
      throw new Error("Request failed");
    }
  } catch {
    statusMessage.textContent = "Your request could not be confirmed. Try again or use the email link below.";
  } finally {
    button.disabled = false;
  }
});
