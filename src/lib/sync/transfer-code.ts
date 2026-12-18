/** Pure helpers for move codes (no React Native imports, so they can be tested in Node). */

export const TRANSFER_MINUTES = 15;
const QR_PREFIX = 'healthy:transfer:';

/** 'ABCDEFGHJK' → 'ABCDE-FGHJK' */
export const formatCode = (code: string) => `${code.slice(0, 5)}-${code.slice(5)}`;

/** What goes in the QR code. */
export const qrValue = (code: string) => QR_PREFIX + code;

/** A scanned QR or a typed code → the bare code, or null if it cannot be one. */
export function parseCode(input: string): string | null {
  const raw = input.trim().startsWith(QR_PREFIX) ? input.trim().slice(QR_PREFIX.length) : input;
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-HJ-NP-Z2-9]{10}$/.test(code) ? code : null;
}
