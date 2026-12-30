// Institutional presentation is explicit and fail-closed. The approved sender
// and the approved, HTTPS letterhead asset must be configured for launch.
const instituteName = "Indian Institute of Information Technology, Sonepat";
const institutionalServiceName = "IIIT Sonepat Notice Board";
const pilotServiceName = "Notice Board";
const normalize = (value) => String(value ?? "").trim().toLowerCase();

export const resolveNoticeBoardBranding = (env = process.env) => {
  if (env.NOTICE_BOARD_BRANDING !== "institutional") {
    return { instituteName, serviceName: pilotServiceName, institutional: false };
  }
  const sender = normalize(env.EMAIL_FROM);
  const approvedSender = normalize(env.NOTICE_BOARD_APPROVED_SENDER);
  let letterhead;
  let publicOrigin;
  try {
    letterhead = new URL(env.NOTICE_BOARD_LETTERHEAD_URL);
    publicOrigin = new URL(env.NOTICE_BOARD_PUBLIC_URL);
  } catch {
    throw new Error("Institutional email branding is not fully configured.");
  }
  if (!sender || sender !== approvedSender || !/^[^\s@]+@[^\s@]+$/.test(sender)
    || letterhead.protocol !== "https:" || letterhead.username || letterhead.password
    || letterhead.search || letterhead.hash
    || publicOrigin.protocol !== "https:" || publicOrigin.username || publicOrigin.password
    || publicOrigin.search || publicOrigin.hash || publicOrigin.pathname !== "/") {
    throw new Error("Institutional email branding is not fully configured.");
  }
  return { instituteName, serviceName: institutionalServiceName, institutional: true, letterheadUrl: letterhead.href, publicOrigin: publicOrigin.origin };
};

export const noticeBoardTextIdentity = (branding) => [
  branding.serviceName,
  branding.institutional ? branding.instituteName : "For the campus community at " + branding.instituteName,
];

export const noticeBoardTextFooter = (branding) => [
  branding.institutional
    ? `This is an automated message from ${branding.serviceName}.`
    : "This automated message was sent by the independently operated Notice Board service.",
];

// Links are constructed only from explicitly configured institutional origin
// and fixed application routes, never recipient input or authentication tokens.
export const noticeBoardAction = (branding, kind) => {
  if (!branding.institutional || !branding.publicOrigin) return null;
  const actions = {
    invitation: { label: "Visit the Notice Board", path: "/noticeboard" },
    activated: { label: "Sign in to the Notice Board", path: "/login" },
    passwordChanged: { label: "Sign in with your updated password", path: "/login" },
  };
  if (!Object.hasOwn(actions, kind)) return null;
  const { label, path } = actions[kind];
  return { label, url: new URL(path, branding.publicOrigin).href };
};
