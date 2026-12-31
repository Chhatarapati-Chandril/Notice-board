import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveNoticeBoardBranding } from "../src/templates/noticeBoardEmail.branding.js";
import { passwordResetOtpEmail } from "../src/templates/passwordResetOtpEmail.template.js";
import { accountEventEmail } from "../src/templates/accountEventEmail.template.js";

const authorizedConfig = {
  NOTICE_BOARD_BRANDING: "institutional",
  EMAIL_FROM: "notice-board@institution.example.invalid",
  NOTICE_BOARD_APPROVED_SENDER: "notice-board@institution.example.invalid",
  NOTICE_BOARD_LETTERHEAD_URL: "https://institution.example.invalid/letterhead.png",
  NOTICE_BOARD_PUBLIC_URL: "https://iiitsonepat-notices.vercel.app",
};
test("institutional branding requires explicit matching sender and HTTPS artwork", () => {
  assert.equal(resolveNoticeBoardBranding({}).institutional, false);
  assert.throws(() => resolveNoticeBoardBranding({ ...authorizedConfig, NOTICE_BOARD_APPROVED_SENDER: "" }));
  assert.throws(() => resolveNoticeBoardBranding({ ...authorizedConfig, NOTICE_BOARD_LETTERHEAD_URL: "http://institution.example.invalid/letterhead.png" }));
  assert.equal(resolveNoticeBoardBranding(authorizedConfig).institutional, true);
  for (const unsafeOrigin of ["", "http://example.invalid", "https://user:pass@example.invalid", "https://example.invalid/?token=x", "https://example.invalid/#x", "https://example.invalid/path"]) {
    assert.throws(() => resolveNoticeBoardBranding({ ...authorizedConfig, NOTICE_BOARD_PUBLIC_URL: unsafeOrigin }));
  }
});

test("approved institutional layout and all account-event samples use shared letterhead and text fallback", () => {
  const branding = resolveNoticeBoardBranding(authorizedConfig);
  const options = { branding, recipientName: "Synthetic Test User" };
  const examples = [passwordResetOtpEmail("000000", options), ...["invitation","activated","passwordChanged"].map((kind) => accountEventEmail(kind, options))];
  for (const email of examples) {
    assert.match(email.html, /src="https:\/\/institution\.example\.invalid\/letterhead\.png"/);
    assert.match(email.html, /alt="Indian Institute of Information Technology, Sonepat"/);
    assert.match(email.text, /Indian Institute of Information Technology, Sonepat/);
    assert.match(email.html, /Dear Synthetic Test User,/);
    assert.match(email.subject, /^IIIT Sonepat Notice Board \|/);
    assert.match(email.html, /This is an automated message from IIIT Sonepat Notice Board/);
    assert.doesNotMatch(email.html, /transactional email/i);
    assert.doesNotMatch(email.text, /transactional email/i);
    assert.doesNotMatch(email.html, /student-built|pre-launch/i);
    assert.doesNotMatch(email.text, /student-built|pre-launch/i);
  }
  assert.match(examples[0].text, /10 minutes/);
  assert.match(examples[0].html, /000000/);
  assert.doesNotMatch(examples[0].html, /href=/);
  for (const [email, route] of [[examples[1], "/noticeboard"], [examples[2], "/login"], [examples[3], "/login"]]) {
    const href = "https://iiitsonepat-notices.vercel.app" + route;
    assert.ok(email.html.includes('href="' + href + '"'));
    assert.ok(email.text.includes(href));
    assert.equal((email.html.match(/href=/g) || []).length, 1);
  }
});

test("the current pilot mode retains accurate identity and user-provided names are escaped", () => {
  const email = accountEventEmail("activated", { branding: resolveNoticeBoardBranding({}), recipientName: "Test < User" });
  assert.match(email.html, /Dear Test &lt; User,/);
  for (const body of [email.html, email.text]) {
    assert.match(body, /This automated message was sent by the independently operated Notice Board service\./);
    assert.doesNotMatch(body, /student-built|pilot|not an official institute/i);
  }
  assert.doesNotMatch(email.html, /href=/);
  assert.throws(() => accountEventEmail("invalid"));
});

test("institutional sender name reflects the approved service and transport receives no real mail", async (t) => {
  const previous = Object.fromEntries(Object.keys(authorizedConfig).map(key => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, authorizedConfig);
  const { default: Brevo } = await import("@getbrevo/brevo");
  const { sendEmail } = await import("../src/utils/mailer.js");
  const transport = t.mock.method(Brevo.TransactionalEmailsApi.prototype, "sendTransacEmail", async () => ({ body: { messageId: "synthetic-brand-test" } }));
  const email = accountEventEmail("activated", { recipientName: "Synthetic Test User" });
  await sendEmail({ ...email, to: "synthetic@example.invalid" });
  assert.equal(transport.mock.calls.length, 1);
  const payload = transport.mock.calls[0].arguments[0];
  assert.deepEqual(payload.sender, { name: "IIIT Sonepat Notice Board", email: authorizedConfig.EMAIL_FROM });
  assert.equal(payload.htmlContent, email.html);
  assert.equal(payload.textContent, email.text);
});

const artworkConfig = {
  NOTICE_BOARD_BRANDING: "approved-masthead",
  NOTICE_BOARD_PUBLIC_URL: "https://iiitsonepat-notices.vercel.app",
  EMAIL_FROM: "external@example.invalid",
};

test("approved masthead uses only the established campus portal asset, not institutional sender identity", () => {
  const branding = resolveNoticeBoardBranding(artworkConfig);
  assert.equal(branding.institutional, false);
  assert.equal(branding.serviceName, "Notice Board");
  assert.equal(branding.letterheadUrl, "https://iiitsonepat-notices.vercel.app/institute-masthead-review.png");
  assert.equal(resolveNoticeBoardBranding({ ...artworkConfig, NOTICE_BOARD_PUBLIC_URL: artworkConfig.NOTICE_BOARD_PUBLIC_URL + "/" }).letterheadUrl, branding.letterheadUrl);
  for (const unsafeOrigin of ["", "http://iiitsonepat-notices.vercel.app", "https://example.invalid", "https://iiitsonepat-notices.vercel.app/path", "https://iiitsonepat-notices.vercel.app/?token=x", "https://iiitsonepat-notices.vercel.app/#x", "https://user:pass@iiitsonepat-notices.vercel.app"]) {
    assert.throws(() => resolveNoticeBoardBranding({ ...artworkConfig, NOTICE_BOARD_PUBLIC_URL: unsafeOrigin }));
  }
});

test("approved masthead renders bilingual artwork and transparent sender attribution in existing email types", () => {
  const branding = resolveNoticeBoardBranding(artworkConfig);
  const options = { branding, recipientName: "Synthetic < User" };
  const examples = [passwordResetOtpEmail("000000", options), ...["invitation", "activated", "passwordChanged"].map(kind => accountEventEmail(kind, options))];
  for (const email of examples) {
    assert.match(email.html, /src="https:\/\/iiitsonepat-notices\.vercel\.app\/institute-masthead-review\.png"/);
    assert.ok(email.html.includes(branding.letterheadAlt));
    assert.match(email.html, /width:100%;max-width:672px;height:auto/);
    assert.match(email.html, /Dear Synthetic &lt; User,/);
    assert.match(email.subject, /^Notice Board \|/);
    for (const body of [email.html, email.text]) {
      assert.match(body, /sent by the Notice Board service via its external email provider/);
    }
    assert.doesNotMatch(email.html, /href=/);
  }
  assert.match(examples[0].text, /10 minutes/);
  assert.match(examples[0].text, /Do not share this code/);
  assert.match(examples[0].html, /000000/);
});

test("approved masthead does not change sender email/name or send real mail", async (t) => {
  const previous = Object.fromEntries(Object.keys(artworkConfig).map(key => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, artworkConfig);
  const { default: Brevo } = await import("@getbrevo/brevo");
  const { sendEmail } = await import("../src/utils/mailer.js");
  const transport = t.mock.method(Brevo.TransactionalEmailsApi.prototype, "sendTransacEmail", async () => ({ body: { messageId: "synthetic-artwork-test" } }));
  const email = accountEventEmail("activated", { recipientName: "Synthetic Test User" });
  await sendEmail({ ...email, to: "synthetic@example.invalid" });
  assert.equal(transport.mock.calls.length, 1);
  assert.deepEqual(transport.mock.calls[0].arguments[0].sender, { name: "Notice Board", email: artworkConfig.EMAIL_FROM });
});
