import { resolveNoticeBoardBranding, noticeBoardTextFooter } from "./noticeBoardEmail.branding.js";

// One visual system for transactional mail. Inline styles are intentional:
// Outlook and other email clients may remove style blocks and remote fonts.
const palette = Object.freeze({
  navy: "#173858",
  text: "#404040",
  muted: "#545454",
  line: "#d4dce3",
  background: "#edf0f3",
  paper: "#ffffff",
});

export const escapeEmailHtml = (value) =>
  String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

export const emailParagraph = (html) =>
  `<p style="margin:0 0 20px;font-size:16px;line-height:1.65;color:${palette.text};">${html}</p>`;

// Shared letterhead and footer for this student-built campus service. Do not use
// institute seals or an official sender identity without institutional approval.
export const noticeBoardEmailLayout = ({ heading, preheader, content, branding = resolveNoticeBoardBranding() }) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${escapeEmailHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:${palette.background};font-family:Arial,Helvetica,sans-serif;color:${palette.text};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeEmailHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:${palette.background};">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <!--[if mso]><table role="presentation" width="640" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:640px;background-color:${palette.paper};border-top:4px solid ${palette.navy};">
          <tr>
            <td style="padding:26px 28px 0;">
              ${branding.institutional
                ? `<img src="${escapeEmailHtml(branding.letterheadUrl)}" alt="${escapeEmailHtml(branding.instituteName)}" width="584" style="display:block;width:100%;max-width:584px;height:auto;margin:0 auto 18px;"><p style="margin:0 0 16px;text-align:center;color:${palette.text};font-size:14px;">${escapeEmailHtml(branding.serviceName)}</p>`
                : `<p style="margin:0 0 6px;font-size:13px;line-height:1.4;letter-spacing:1.1px;font-weight:bold;color:${palette.navy};">NOTICE BOARD</p><p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:${palette.muted};">For the campus community at<br><strong style="color:${palette.text};font-weight:normal;">${escapeEmailHtml(branding.instituteName)}</strong></p>`}
              <div style="height:1px;background-color:${palette.line};font-size:1px;line-height:1px;">&nbsp;</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 14px;">
              <h1 style="margin:0 0 24px;font-family:Arial,Helvetica,sans-serif;font-weight:normal;font-size:24px;line-height:1.35;color:${palette.text};">${escapeEmailHtml(heading)}</h1>
              ${content}
            </td>
          </tr>
          <tr>
            <td style="padding:0 28px 24px;">
              <div style="height:1px;background-color:${palette.line};font-size:1px;line-height:1px;">&nbsp;</div>
              <p style="margin:18px 0 4px;font-size:13px;line-height:1.55;color:${palette.muted};">${escapeEmailHtml(noticeBoardTextFooter(branding)[0])}</p>
              ${branding.institutional ? "" : `<p style="margin:0;font-size:13px;line-height:1.55;color:${palette.muted};">Independent student-built pilot; not an official institute communication.</p>`}
            </td>
          </tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;

export const emailAction = ({ label, url }) =>
  emailParagraph(`<a href="${escapeEmailHtml(url)}" style="display:inline-block;background-color:${palette.navy};color:#ffffff;text-decoration:none;padding:12px 18px;font-weight:bold;border-radius:3px;">${escapeEmailHtml(label)}</a><br><span style="font-size:13px;color:${palette.muted};overflow-wrap:anywhere;">${escapeEmailHtml(url)}</span>`);

export const emailVerificationCode = (otp) => `
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin:0 0 20px;background-color:#f3f6f8;border:1px solid ${palette.line};">
    <tr>
      <td align="center" style="padding:20px 8px;">
        <p style="margin:0 0 9px;font-size:12px;line-height:1.5;color:${palette.muted};font-weight:bold;letter-spacing:0.7px;">VERIFICATION CODE</p>
        <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:30px;font-weight:bold;line-height:1.35;letter-spacing:5px;color:${palette.navy};white-space:nowrap;">${escapeEmailHtml(otp)}</p>
      </td>
    </tr>
  </table>`;
