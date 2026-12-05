/* Signing in to the demo. There's no server: the portal opens for the demo patient's email and a fixed code, both shown
   on the sign-in screen, and stays open in this browser until "Sign out". A real portal would email the code and check
   it on its server. */
export const DEMO_EMAIL = 'gordon.freeman@example.com';
export const DEMO_CODE = '104287';
export const CODE_LENGTH = 6;
export const RESEND_AFTER_S = 30;

/** "104 287": the code as the screen writes it, in two easy halves. */
export const spaced = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;

/** Something that looks like an email address: a name, an @ and a dotted domain. The server would say the rest. */
export const isEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());

/** Only the digits of what was typed or pasted ("104 287" and "104-287" are both 104287), up to six. */
export const digitsOf = (text: string) => text.replace(/\D/g, '').slice(0, CODE_LENGTH);

export const codeMatches = (code: string) => digitsOf(code) === DEMO_CODE;

/** "g•••••@example.com": enough to recognise the address, not enough to read it over a shoulder. */
export function maskEmail(email: string): string {
  const [name, domain] = email.trim().split('@');
  if (!name || !domain) return email.trim();
  return `${name[0]}${'•'.repeat(Math.max(3, Math.min(6, name.length - 1)))}@${domain}`;
}
