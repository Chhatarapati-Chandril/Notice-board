import {
  emailParagraph,
  emailVerificationCode,
  noticeBoardEmailLayout,
  escapeEmailHtml,
} from "./noticeBoardEmail.layout.js";

import { resolveNoticeBoardBranding, noticeBoardTextIdentity, noticeBoardTextFooter } from "./noticeBoardEmail.branding.js";

export const passwordResetOtpEmail = (otp, { recipientName = "Notice Board user", branding = resolveNoticeBoardBranding() } = {}) => {
  const team = `${branding.serviceName} Team`;
  const heading = "Password reset verification";
  return {
    subject: `${branding.serviceName} | Password reset verification`,
    text: [
      ...noticeBoardTextIdentity(branding),
      "",
      heading,
      "",
      `Dear ${recipientName},`,
      "We received a request to reset the password associated with your Notice Board account.",
      "Enter the following verification code in the password reset screen:",
      "",
      String(otp),
      "",
      "This code is valid for 10 minutes.",
      "Important: Do not share this code with anyone. If you did not request a password reset, you can safely ignore this email.",
      "",
      "Regards,",
      team,
      "",
      ...noticeBoardTextFooter(branding),
    ].join("\n"),
    html: noticeBoardEmailLayout({
      heading,
      branding,
      preheader: "Use the verification code in your Notice Board password reset screen.",
      content: [
        emailParagraph(`Dear ${escapeEmailHtml(recipientName)},`),
        emailParagraph("We received a request to reset the password associated with your Notice Board account."),
        emailParagraph("Enter the following verification code in the password reset screen:"),
        emailVerificationCode(otp),
        emailParagraph("This code is valid for <strong>10 minutes.</strong>"),
        emailParagraph("<strong>Important:</strong> Do not share this code with anyone. If you did not request a password reset, you can safely ignore this email."),
        emailParagraph(`Regards,<br>${escapeEmailHtml(team)}`),
      ].join("\n"),
    }),
  };
};
