import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface SendEmailResult {
  messageId: string;
}

export interface Mailer {
  isConfigured(): boolean;
  sendMail(input: SendEmailInput): Promise<SendEmailResult>;
  close?(): void;
}

export interface CreateSmtpMailerOptions {
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  pass?: string;
  fromName?: string;
  fromEmail?: string;
  createTransport?: typeof nodemailer.createTransport;
}

function formatFromAddress(name: string, email: string): string {
  const safeName = name.replace(/["\r\n]/g, '').trim() || 'MindBalance';
  return `"${safeName}" <${email}>`;
}

/**
 * Layanan pengirim email berbasis SMTP (`nodemailer`) dengan konfigurasi sensitif dari environment.
 */
export function createSmtpMailer(options: CreateSmtpMailerOptions = {}): Mailer {
  const host = 'host' in options ? options.host : env.SMTP_HOST;
  const port = 'port' in options ? (options.port ?? env.SMTP_PORT) : env.SMTP_PORT;
  const secure = 'secure' in options ? (options.secure ?? env.SMTP_SECURE) : env.SMTP_SECURE;
  const user = 'user' in options ? options.user : env.SMTP_USER;
  const pass = 'pass' in options ? options.pass : env.SMTP_PASS;
  const fromName =
    'fromName' in options ? (options.fromName ?? env.SMTP_FROM_NAME) : env.SMTP_FROM_NAME;
  const fromEmail = 'fromEmail' in options ? options.fromEmail : env.SMTP_FROM_EMAIL;
  const transportFactory = options.createTransport ?? nodemailer.createTransport;

  let cachedTransport: Transporter | null = null;

  function configured(): boolean {
    return Boolean(host && user && pass && fromEmail);
  }

  function getTransport(): Transporter {
    if (!configured() || !host || !user || !pass) {
      throw new Error('Konfigurasi SMTP belum lengkap di environment.');
    }
    if (!cachedTransport) {
      cachedTransport = transportFactory({
        host,
        port,
        secure,
        requireTLS: !secure,
        auth: { user, pass },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      });
    }
    return cachedTransport;
  }

  return {
    isConfigured: configured,

    async sendMail(input: SendEmailInput): Promise<SendEmailResult> {
      if (!configured() || !fromEmail) {
        throw new Error('Konfigurasi SMTP belum lengkap di environment.');
      }

      const info = await getTransport().sendMail({
        from: formatFromAddress(fromName, fromEmail),
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      });

      return {
        messageId: typeof info.messageId === 'string' ? info.messageId : '',
      };
    },

    close(): void {
      if (cachedTransport) {
        cachedTransport.close();
        cachedTransport = null;
      }
    },
  };
}
