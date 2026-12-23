import nodemailer from 'nodemailer';

export type Mail = { to: string; subject: string; text: string };
export type Mailer = { enabled: boolean; send(mail: Mail): Promise<void> };

// ADR-0011: SMTP through a dedicated Gmail account; MAIL_LOG=1 prints messages instead, for local tests only.
export function mailerFromEnv(env: NodeJS.ProcessEnv = process.env): Mailer {
  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASS: pass } = env;
  if (host && user && pass) {
    const port = Number(env.SMTP_PORT || 465);
    const transport = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
    const from = env.MAIL_FROM || user;
    return { enabled: true, send: async (mail) => { await transport.sendMail({ from, ...mail }); } };
  }
  if (env.MAIL_LOG === '1') {
    return { enabled: true, send: async (mail) => console.log(`[mail] To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`) };
  }
  return { enabled: false, send: async () => { throw new Error('Email sending is not configured'); } };
}

// Shows enough of an address to recognize it, e.g. "ji***@gmail.com".
export const maskEmail = (email: string) => email.replace(/^(.{1,2})[^@]*/, '$1***');
