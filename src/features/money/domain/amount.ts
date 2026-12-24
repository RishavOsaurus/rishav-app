import type { Paisa } from './types';

/** The most one amount can be: 10 kharab rupees, well inside exact whole numbers. */
export const MAX_PAISA: Paisa = 100_000_000_000_000;

export type ParsedAmount = { ok: true; paisa: Paisa } | { ok: false; error: string };

const no = (error: string): ParsedAmount => ({ ok: false, error });

/** "०१२" typed on a Nepali keyboard reads the same as "012". */
const latinDigits = (text: string) =>
  text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));

/**
 * Reads a typed amount exactly, digit by digit, so no decimal arithmetic can
 * round it. Commas are fine as grouping ("1,25,000" or "125,000"), but "12,50"
 * is refused: it could mean 12.50 or 1250, and guessing would be wrong.
 */
export function parseAmount(typed: string): ParsedAmount {
  const text = latinDigits(typed)
    .replace(/\s/g, '')
    .replace(/^(npr|rs\.?|रू\.?|रु\.?)/i, '');
  if (text === '') return no('Enter an amount.');
  const match = /^(\d+|\d{1,3}(?:,\d{2,3})*,\d{3})?(?:\.(\d*))?$/.exec(text);
  if (!match || (!match[1] && !match[2])) return no('Use numbers only, like 1250 or 1250.50.');
  const decimals = match[2] ?? '';
  if (decimals.length > 2) return no('Use at most two digits after the point.');
  const rupees = (match[1] ?? '0').replace(/,/g, '').replace(/^0+(?=\d)/, '');
  if (rupees.length > 13) return no('That amount is too large.');
  const paisa = Number(rupees) * 100 + Number(decimals.padEnd(2, '0'));
  if (paisa > MAX_PAISA) return no('That amount is too large.');
  return { ok: true, paisa };
}

/** Nepali grouping: 1,25,000. */
function group(rupees: string): string {
  if (rupees.length <= 3) return rupees;
  return `${rupees.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',')},${rupees.slice(-3)}`;
}

/** Digits only: "1,25,000.50"; whole rupees drop the ".00". */
function digits(paisa: Paisa): string {
  const abs = Math.abs(paisa);
  const rest = abs % 100;
  const rupees = group(String((abs - rest) / 100));
  return rest === 0 ? rupees : `${rupees}.${String(rest).padStart(2, '0')}`;
}

/** "NPR 1,25,000.50" or "−NPR 500". */
export const formatMoney = (paisa: Paisa): string => `${paisa < 0 ? '−' : ''}NPR ${digits(paisa)}`;

/** For lists: "+NPR 500", "−NPR 500", or no sign for zero. */
export const formatSigned = (paisa: Paisa): string =>
  paisa > 0 ? `+${formatMoney(paisa)}` : formatMoney(paisa);

/** Fills an amount field when editing: "125000.50", or "" for nothing. */
export function amountText(paisa: Paisa): string {
  const abs = Math.abs(paisa);
  if (abs === 0) return '';
  const rest = abs % 100;
  const rupees = String((abs - rest) / 100);
  return rest === 0 ? rupees : `${rupees}.${String(rest).padStart(2, '0')}`;
}
