import { resolveNoticeBoardBranding, noticeBoardTextFooter } from "./noticeBoardEmail.branding.js";

// One visual system for transactional mail. Inline styles are intentional:
// Outlook and other email clients may remove style blocks and remote fonts.
const palette = Object.freeze({
  navy: "#173858",
  text: "#292929",
  muted: "#595959",
  line: "#d8d8d8",
  background: "#f7f7f7",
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
  `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:${palette.text};">${html}</p>`;

// Shared letterhead and footer for this campus service. Do not use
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
      <td align="center" style="padding:16px 10px;">
        <!--[if mso]><table role="presentation" width="720" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:720px;background-color:${palette.paper};">
          <tr>
            <td style="padding:20px 24px 0;">
              ${branding.letterheadUrl
                ? `<img src="${escapeEmailHtml(branding.letterheadUrl)}" alt="${escapeEmailHtml(branding.letterheadAlt ?? branding.instituteName)}" width="672" style="display:block;width:100%;max-width:672px;height:auto;margin:0 auto 12px;"><p style="margin:0 0 14px;text-align:center;color:${palette.text};font-size:14px;font-weight:bold;">${escapeEmailHtml(branding.serviceName)}</p>`
                : `<p style="margin:0 0 8px;font-size:19px;line-height:1.3;font-weight:normal;color:${palette.navy};">${escapeEmailHtml(branding.serviceName)}</p><p style="margin:0 0 18px;font-size:13px;line-height:1.5;color:${palette.muted};">For the campus community at<br><strong style="color:${palette.text};font-size:16px;font-weight:normal;">${escapeEmailHtml(branding.instituteName)}</strong></p>`}
              <div style="height:1px;background-color:${palette.line};font-size:1px;line-height:1px;">&nbsp;</div>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 28px 8px;">
              <h1 style="margin:0 0 18px;font-family:Arial,Helvetica,sans-serif;font-weight:bold;font-size:19px;line-height:1.4;color:${palette.text};">${escapeEmailHtml(heading)}</h1>
              ${content}
            </td>
          </tr>
          <tr>
            <td style="padding:0 28px 20px;">
              <div style="height:1px;background-color:${palette.line};font-size:1px;line-height:1px;">&nbsp;</div>
              <p style="margin:12px 0 4px;font-size:12px;line-height:1.5;color:${palette.muted};">${escapeEmailHtml(noticeBoardTextFooter(branding)[0])}</p>
              ${noticeBoardTextFooter(branding).slice(1).map((line) => `<p style="margin:0;font-size:12px;line-height:1.5;color:${palette.muted};">${escapeEmailHtml(line)}</p>`).join("")}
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
  emailParagraph(`<strong style="font-weight:normal;">${escapeEmailHtml(label)}:</strong><br><a href="${escapeEmailHtml(url)}" style="color:${palette.navy};text-decoration:underline;overflow-wrap:anywhere;word-break:break-word;">${escapeEmailHtml(url)}</a>`);

export const emailVerificationCode = (otp) => `
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin:0 0 14px;background-color:#f7f7f7;border-left:3px solid ${palette.navy};">
    <tr>
      <td align="left" style="padding:12px 16px;">
        <p style="margin:0 0 5px;font-size:12px;line-height:1.5;color:${palette.muted};font-weight:normal;">VERIFICATION CODE</p>
        <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:23px;font-weight:bold;line-height:1.35;letter-spacing:4px;color:${palette.navy};white-space:nowrap;">${escapeEmailHtml(otp)}</p>
      </td>
    </tr>
  </table>`;
