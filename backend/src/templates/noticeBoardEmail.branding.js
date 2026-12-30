// Institutional presentation is explicit and fail-closed. The approved sender
// and the approved, HTTPS letterhead asset must be configured for launch.
const instituteName = "Indian Institute of Information Technology, Sonepat";
const normalize = (value) => String(value ?? "").trim().toLowerCase();

export const resolveNoticeBoardBranding = (env = process.env) => {
  if (env.NOTICE_BOARD_BRANDING !== "institutional") {
    return { instituteName, institutional: false };
  }
  const sender = normalize(env.EMAIL_FROM);
  const approvedSender = normalize(env.NOTICE_BOARD_APPROVED_SENDER);
  let letterhead;
  try {
    letterhead = new URL(env.NOTICE_BOARD_LETTERHEAD_URL);
  } catch {
    throw new Error("Institutional email branding is not fully configured.");
  }
  if (!sender || sender !== approvedSender || !/^[^\s@]+@[^\s@]+$/.test(sender)
    || letterhead.protocol !== "https:" || letterhead.username || letterhead.password
    || letterhead.search || letterhead.hash) {
    throw new Error("Institutional email branding is not fully configured.");
  }
  return { instituteName, institutional: true, letterheadUrl: letterhead.href };
};

export const noticeBoardTextIdentity = (branding) => [
  "NOTICE BOARD",
  branding.institutional ? branding.instituteName : "For the campus community at " + branding.instituteName,
];

export const noticeBoardTextFooter = (branding) => [
  "This is an automated transactional email from Notice Board.",
  ...(branding.institutional ? [] : ["Independent student-built pilot; not an official institute communication."]),
];
