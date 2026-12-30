import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import test from "node:test";
import { passwordResetOtpEmail } from "../src/templates/passwordResetOtpEmail.template.js";
import { getOtpExpiry } from "../src/utils/otp.js";

test("password recovery supplies matching HTML and plain-text content", () => {
  const code = String(randomInt(100000, 1000000));
  const email = passwordResetOtpEmail(code);
  assert.match(email.subject, /Notice Board.*password reset/i);
  assert.ok(!email.subject.includes(code));
  for (const body of [email.html, email.text]) {
    assert.ok(body.includes(code));
    assert.match(body, /10 minutes/);
    assert.match(body, /Do not share this code/);
    assert.match(body, /ignore this email/);
    assert.match(body, /Indian Institute of Information Technology, Sonepat/);
    assert.match(body, /This automated message was sent by the independently operated Notice Board service\./);
    assert.doesNotMatch(body, /student-built|pilot|not an official institute/i);
  }
  assert.equal(email.html.split(code).length, 2);
  assert.equal(email.text.split(code).length, 2);
  assert.match(email.html, /<html lang="en">/);
  assert.match(email.html, /name="viewport"/);
  assert.match(email.html, /<h1[^>]*>Password reset verification<\/h1>/);
  assert.match(email.html, /role="presentation"/);
  assert.doesNotMatch(email.html, /<(?:script|link|img)\b|\b(?:href|src)=/i);
});

test("displayed expiry matches current OTP lifetime", () => {
  const start = Date.now();
  const expiry = getOtpExpiry().getTime();
  assert.ok(expiry >= start + 600000 && expiry <= Date.now() + 600000);
  assert.match(passwordResetOtpEmail("SAMPLE").text, /10 minutes/);
});

test("HTML presentation safely treats template values as text", () => {
  const example = "A & B < C";
  const email = passwordResetOtpEmail(example);
  assert.ok(email.text.includes(example));
  assert.ok(email.html.includes("A &amp; B &lt; C"));
});

test("transactional mail passes both representations to its mocked transport", async (t) => {
  const { default: Brevo } = await import("@getbrevo/brevo");
  const { sendEmail } = await import("../src/utils/mailer.js");
  const transport = t.mock.method(
    Brevo.TransactionalEmailsApi.prototype,
    "sendTransacEmail",
    async () => ({ body: { messageId: "synthetic-template-test" } }),
  );
  const code = String(randomInt(100000, 1000000));
  const content = passwordResetOtpEmail(code);

  await sendEmail({ ...content, to: "synthetic@example.invalid" });

  assert.equal(transport.mock.calls.length, 1);
  const payload = transport.mock.calls[0].arguments[0];
  assert.equal(payload.subject, content.subject);
  assert.equal(payload.htmlContent, content.html);
  assert.equal(payload.textContent, content.text);
});


test("provider failures retain a clear retry message and minimal operational log", async (t) => {
  const { default: Brevo } = await import("@getbrevo/brevo");
  const { sendEmail } = await import("../src/utils/mailer.js");
  const log = t.mock.method(console, "error", () => {});
  t.mock.method(Brevo.TransactionalEmailsApi.prototype, "sendTransacEmail", async () => {
    const error = new Error("synthetic upstream diagnostic");
    error.statusCode = 503;
    throw error;
  });
  const content = passwordResetOtpEmail(String(randomInt(100000, 1000000)));
  await assert.rejects(sendEmail({ ...content, to: "synthetic@example.invalid" }), {
    statusCode: 500,
    message: "Unable to send the verification email right now. Please try again shortly.",
  });
  assert.deepEqual(log.mock.calls.map((call) => call.arguments), [
    ["Transactional email request failed", { statusCode: 503 }],
  ]);
});
