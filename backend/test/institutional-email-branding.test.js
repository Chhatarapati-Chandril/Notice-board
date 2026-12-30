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
};
test("institutional branding requires explicit matching sender and HTTPS artwork", () => {
  assert.equal(resolveNoticeBoardBranding({}).institutional, false);
  assert.throws(() => resolveNoticeBoardBranding({ ...authorizedConfig, NOTICE_BOARD_APPROVED_SENDER: "" }));
  assert.throws(() => resolveNoticeBoardBranding({ ...authorizedConfig, NOTICE_BOARD_LETTERHEAD_URL: "http://institution.example.invalid/letterhead.png" }));
  assert.equal(resolveNoticeBoardBranding(authorizedConfig).institutional, true);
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
    assert.doesNotMatch(email.html, /student-built|pre-launch/i);
    assert.doesNotMatch(email.text, /student-built|pre-launch/i);
  }
  assert.match(examples[0].text, /10 minutes/);
  assert.match(examples[0].html, /000000/);
});

test("the current pilot mode retains accurate identity and user-provided names are escaped", () => {
  const email = accountEventEmail("activated", { branding: resolveNoticeBoardBranding({}), recipientName: "Test < User" });
  assert.match(email.html, /Dear Test &lt; User,/);
  assert.match(email.html, /Independent student-built pilot/);
  assert.throws(() => accountEventEmail("invalid"));
});
