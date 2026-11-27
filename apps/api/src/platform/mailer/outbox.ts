export interface SentMail {
  to: string;
  subject: string;
  html: string;
  text: string;
  at: Date;
}

const outbox: SentMail[] = [];

/** Everything "sent" by the console provider, newest last. Used by tests (and handy when debugging). */
export function recordOutbox(mail: Omit<SentMail, 'at'>) {
  outbox.push({ ...mail, at: new Date() });
  if (outbox.length > 200) outbox.shift();
}
export function getOutbox(): readonly SentMail[] {
  return outbox;
}
export function clearOutbox() {
  outbox.length = 0;
}
