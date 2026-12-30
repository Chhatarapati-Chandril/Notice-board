import { emailAction, emailParagraph, escapeEmailHtml, noticeBoardEmailLayout } from "./noticeBoardEmail.layout.js";
import { resolveNoticeBoardBranding, noticeBoardTextIdentity, noticeBoardTextFooter, noticeBoardAction } from "./noticeBoardEmail.branding.js";

// Pure presentation templates. Account provisioning, invitation issuance and
// notification delivery must be connected to their reviewed service workflows.
const events = Object.freeze({
  invitation: {
    title: "Account invitation",
    lines: ["You have been invited to access the Notice Board.", "Your campus account will provide access to notices relevant to your programme, batch or assigned campus role.", "Please follow the account activation instructions provided when your account is enabled."],
  },
  activated: {
    title: "Account activated",
    lines: ["Your Notice Board account has been activated.", "You can now sign in to view notices and updates available to your campus account.", "If you need assistance accessing your account, please contact the Notice Board Team."],
  },
  passwordChanged: {
    title: "Password changed",
    lines: ["Your Notice Board password has been changed successfully.", "You can now sign in using your updated password.", "If you did not make this change, contact the Notice Board Team for account assistance before signing in."],
  },
});

export const accountEventEmail = (kind, { recipientName = "Notice Board user", branding = resolveNoticeBoardBranding() } = {}) => {
  if (!Object.hasOwn(events, kind)) throw new Error("Unsupported Notice Board account event.");
  const { title, lines } = events[kind];
  const action = noticeBoardAction(branding, kind);
  const team = `${branding.serviceName} Team`;
  const greeting = `Dear ${recipientName},`;
  return {
    subject: `${branding.serviceName} | ${title}`,
    text: [...noticeBoardTextIdentity(branding), "", title, "", greeting, ...lines, ...(action ? ["", `${action.label}: ${action.url}`] : []), "", "Regards,", team, "", ...noticeBoardTextFooter(branding)].join("\n"),
    html: noticeBoardEmailLayout({
      heading: title, preheader: lines[0], branding,
      content: [emailParagraph(escapeEmailHtml(greeting)), ...lines.map((line) => emailParagraph(escapeEmailHtml(line))), ...(action ? [emailAction(action)] : []), emailParagraph(`Regards,<br>${escapeEmailHtml(team)}`)].join("\n"),
    }),
  };
};
