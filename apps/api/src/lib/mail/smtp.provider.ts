/**
 * Nodemailer-backed MailProvider.
 * In development (no SMTP_USER) all mail is printed to the logger instead of sent.
 */
import nodemailer from "nodemailer";
import type { Logger } from "pino";

import type { AppEnv } from "@/config/env";
import type { MailMessage, MailProvider } from "./mail.provider";

function createDevProvider(logger: Logger): MailProvider {
  return {
    async send(msg: MailMessage): Promise<void> {
      logger.info({ to: msg.to, subject: msg.subject }, "[mail-dev] would send email");
      logger.debug({ text: msg.text }, "[mail-dev] content");
    },
  };
}

function createSmtpTransport(env: AppEnv) {
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: false,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: undefined } : undefined,
  });
}

export function createMailProvider(env: AppEnv, logger: Logger): MailProvider {
  if (!env.SMTP_USER) return createDevProvider(logger);

  const transporter = createSmtpTransport(env);

  return {
    async send(msg: MailMessage): Promise<void> {
      await transporter.sendMail({
        from: env.SMTP_FROM ?? env.SMTP_USER,
        to: msg.to,
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
      });
    },
  };
}
