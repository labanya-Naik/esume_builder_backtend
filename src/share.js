import nodemailer from "nodemailer";
import twilio from "twilio";
import { config } from "./config.js";

function emailConfigured() {
  return Boolean(config.smtpHost && config.smtpUser && config.smtpPass && config.mailFrom);
}

function whatsappConfigured() {
  return Boolean(config.twilioSid && config.twilioAuthToken && config.twilioWhatsAppFrom);
}

async function sendEmailReal({ to, subject, text, attachmentPath, attachmentName }) {
  const transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpSecure,
    auth: {
      user: config.smtpUser,
      pass: config.smtpPass
    }
  });

  const info = await transporter.sendMail({
    from: config.mailFrom,
    to,
    subject,
    text,
    attachments: attachmentPath
      ? [
          {
            filename: attachmentName,
            path: attachmentPath
          }
        ]
      : []
  });

  return { mode: "real", provider: "smtp", messageId: info.messageId };
}

async function sendWhatsAppReal({ to, body }) {
  const client = twilio(config.twilioSid, config.twilioAuthToken);
  const message = await client.messages.create({
    from: config.twilioWhatsAppFrom,
    to: to.startsWith("whatsapp:") ? to : `whatsapp:${to}`,
    body
  });

  return { mode: "real", provider: "twilio", sid: message.sid };
}

export async function sendResumeEmail({ to, resume, downloadUrl }) {
  const subject = `Resume ${resume.resumeNumber} from ${resume.data.personal.fullName}`;
  const text = [
    `Hello,`,
    ``,
    `Please find the attached resume for ${resume.data.personal.fullName}.`,
    `PDF password: ${resume.pdf.password}`,
    `Download link: ${downloadUrl}`,
    `This link expires on ${resume.pdf.expiresAt}.`
  ].join("\n");

  if (!emailConfigured()) {
    return { mode: "mock", provider: "local", message: `Email simulated for ${to}. Configure SMTP_* variables for real delivery.` };
  }

  return sendEmailReal({
    to,
    subject,
    text,
    attachmentPath: resume.pdf.filePath,
    attachmentName: resume.pdf.fileName
  });
}

export async function sendResumeWhatsApp({ to, resume, downloadUrl }) {
  const body = [
    `Resume: ${resume.resumeNumber}`,
    `Candidate: ${resume.data.personal.fullName}`,
    `Password: ${resume.pdf.password}`,
    `Download: ${downloadUrl}`,
    `Expires: ${resume.pdf.expiresAt}`
  ].join("\n");

  if (!whatsappConfigured()) {
    return { mode: "mock", provider: "local", message: `WhatsApp simulated for ${to}. Configure TWILIO_* variables for real delivery.` };
  }

  return sendWhatsAppReal({ to, body });
}
