import { getServerEnv } from '@/lib/env.server';

export interface EmailMessage {
  to: string;
  subject: string;
  /** Plain-text body; always sent. */
  text: string;
  /** Optional HTML body. */
  html?: string;
}

export interface EmailTransport {
  readonly name: string;
  send(message: EmailMessage): Promise<void>;
}

/**
 * Development transport: writes the message to the server log.
 * Verification and reset links are printed so local flows are completable
 * without configuring a mail provider.
 */
const consoleTransport: EmailTransport = {
  name: 'console',
  async send(message) {
    console.info(
      `\n[RUYA email → ${message.to}]\n${message.subject}\n${'-'.repeat(60)}\n${message.text}\n`,
    );
  },
};

/** In-memory transport used by the test suite. */
export class MemoryTransport implements EmailTransport {
  readonly name = 'memory';
  readonly messages: EmailMessage[] = [];

  async send(message: EmailMessage): Promise<void> {
    this.messages.push(message);
  }

  clear(): void {
    this.messages.length = 0;
  }

  lastTo(address: string): EmailMessage | undefined {
    return [...this.messages].reverse().find((message) => message.to === address);
  }
}

export const memoryTransport = new MemoryTransport();

let cached: EmailTransport | null = null;

/**
 * Resolve the outgoing mail transport.
 *
 * `EMAIL_SERVER` is intentionally the only switch: when it is absent RUYA runs
 * a fully usable application with links logged locally instead of silently
 * pretending mail was delivered.
 */
export function getEmailTransport(): EmailTransport {
  if (cached) return cached;

  const env = getServerEnv();

  if (!env.EMAIL_SERVER) {
    cached = env.NODE_ENV === 'test' ? memoryTransport : consoleTransport;
    return cached;
  }

  // A real SMTP transport plugs in here (nodemailer or a provider SDK).
  // Until it is configured the console transport keeps flows observable.
  cached = consoleTransport;
  return cached;
}

export function setEmailTransport(transport: EmailTransport): void {
  cached = transport;
}

export function resetEmailTransport(): void {
  cached = null;
}

export async function sendEmail(message: EmailMessage): Promise<void> {
  const transport = getEmailTransport();
  try {
    await transport.send(message);
  } catch (error) {
    // Never let a mail failure break the user-facing flow; the link can be
    // re-requested.
    console.error('[RUYA] email delivery failed', error);
  }
}

export function appUrl(path = '/'): string {
  const base = getServerEnv().APP_URL.replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export function passwordResetEmail(link: string): EmailMessage['text'] {
  return [
    'Someone asked to reset the password for your RUYA account.',
    '',
    `Reset your password: ${link}`,
    '',
    'This link expires in one hour. If this was not you, you can safely ignore this email — your password will not change.',
  ].join('\n');
}

export function verifyEmailText(link: string): string {
  return [
    'Confirm your email address to finish setting up RUYA.',
    '',
    `Verify your email: ${link}`,
    '',
    'This link expires in 48 hours.',
  ].join('\n');
}

export function weeklyInsightText(name: string, summary: string): string {
  return [`Hello ${name},`, '', summary, '', 'Open RUYA to read the full insight.'].join('\n');
}
