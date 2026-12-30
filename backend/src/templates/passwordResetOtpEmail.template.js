import {
  emailParagraph,
  emailVerificationCode,
  noticeBoardEmailLayout,
} from "./noticeBoardEmail.layout.js";

export const passwordResetOtpEmail = (otp) => {
  const heading = "Password reset verification";
  return {
    subject: "Notice Board | Password reset verification",
    text: [
      "NOTICE BOARD",
      "For the campus community at Indian Institute of Information Technology, Sonepat",
      "Independent student-built pilot",
      "",
      heading,
      "",
      "Dear Notice Board user,",
      "We received a request to reset the password associated with your Notice Board account.",
      "Enter the following verification code in the password reset screen:",
      "",
      String(otp),
      "",
      "This code is valid for 10 minutes.",
      "Important: Do not share this code with anyone. If you did not request a password reset, you can safely ignore this email.",
      "",
      "Regards,",
      "Notice Board Team",
      "",
      "This is an automated transactional email from Notice Board.",
      "An independent student project, not an official institute communication.",
    ].join("\n"),
    html: noticeBoardEmailLayout({
      heading,
      preheader: "Use the verification code in your Notice Board password reset screen.",
      content: [
        emailParagraph("Dear Notice Board user,"),
        emailParagraph("We received a request to reset the password associated with your Notice Board account."),
        emailParagraph("Enter the following verification code in the password reset screen:"),
        emailVerificationCode(otp),
        emailParagraph("This code is valid for <strong>10 minutes.</strong>"),
        emailParagraph("<strong>Important:</strong> Do not share this code with anyone. If you did not request a password reset, you can safely ignore this email."),
        emailParagraph("Regards,<br>Notice Board Team"),
      ].join("\n"),
    }),
  };
};
