import Brevo from "@getbrevo/brevo";
import { resolveNoticeBoardBranding } from "../templates/noticeBoardEmail.branding.js";
import ApiError from "./ApiError.js";
import { devError, devLog } from "./logger.js";

// const transporter = nodemailer.createTransport({
//   host: process.env.EMAIL_HOST,
//   port: Number(process.env.EMAIL_PORT),
//   secure: false, // must be false for 587
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASS,
//   },
// });

// const resend = new Resend(process.env.RESEND_API_KEY);

const apiInstance = new Brevo.TransactionalEmailsApi();

apiInstance.setApiKey(
  Brevo.TransactionalEmailsApiApiKeys.apiKey,
  process.env.BREVO_API_KEY
);


export const sendEmail = async ({ to, subject, text, html }) => {
  try {
    const sendSmtpEmail = new Brevo.SendSmtpEmail();

    sendSmtpEmail.subject = subject;
    if (html) sendSmtpEmail.htmlContent = html;
    if (text) sendSmtpEmail.textContent = text;
    sendSmtpEmail.sender = {
      name: resolveNoticeBoardBranding().serviceName,
      email: process.env.EMAIL_FROM,
    };
    sendSmtpEmail.to = [{ email: to }];

    const response = await apiInstance.sendTransacEmail(sendSmtpEmail);

    devLog("Transactional email accepted by provider");

    return response;
  } 
  catch (error) {
    const statusCode = [error?.statusCode, error?.response?.statusCode, error?.response?.status]
      .find((status) => Number.isInteger(status) && status >= 400 && status <= 599) ?? null;
    devError("Transactional email request failed", { statusCode });
    throw new ApiError(500, "Unable to send the verification email right now. Please try again shortly.");
  }
};

