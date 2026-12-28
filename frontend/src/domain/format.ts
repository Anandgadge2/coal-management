export function formatTonnes(kg: number, includeUnit = true): string {
  const tonnes = kg / 1000;
  const formatted = tonnes.toLocaleString('en-IN', {
    minimumFractionDigits: kg % 1000 === 0 ? 0 : 3,
    maximumFractionDigits: 3,
  });
  return includeUnit ? `${formatted} t` : formatted;
}

export function formatTonnesFixed(kg: number, includeUnit = true): string {
  const tonnes = kg / 1000;
  const formatted = tonnes.toLocaleString('en-IN', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
  return includeUnit ? `${formatted} t` : formatted;
}

export function formatKg(kg: number): string {
  return `${kg.toLocaleString('en-IN')} kg`;
}

/**
 * Parses a decimal tonnes string (up to 3 decimal places) into exact integer kg.
 * Uses string splitting to avoid IEEE-754 floating point rounding issues.
 */
export function parseTonnesToKg(
  input: string,
): { ok: true; kg: number } | { ok: false; error: string } {
  const trimmed = input.trim().replace(/,/g, '');
  if (!trimmed) {
    return { ok: false, error: 'Enter a quantity in tonnes.' };
  }
  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    return { ok: false, error: 'Enter a positive number (up to 3 decimal places).' };
  }
  const [wholePart = '0', fracPart = ''] = trimmed.split('.');
  if (fracPart.length > 3) {
    return { ok: false, error: 'Precision cannot exceed 3 decimal places (1 kg).' };
  }
  const paddedFrac = fracPart.padEnd(3, '0');
  const kg = Number(wholePart) * 1000 + Number(paddedFrac);
  if (!Number.isSafeInteger(kg) || kg <= 0) {
    return { ok: false, error: 'Quantity must be greater than 0 kg.' };
  }
  return { ok: true, kg };
}

/**
 * Escapes CSV values to prevent spreadsheet formula injection (=, +, -, @, \t, \r).
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function maskContact(contact: string | null | undefined): string {
  if (!contact) return '—';
  const clean = contact.trim();
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

export function normalizePlate(plate: string): string {
  return plate.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Formats a long UUID into a short, readable, unique display reference.
 * Uses the trailing 6 uppercase hex characters (e.g. "f5000000-...-000000000002" -> "PT-000002"),
 * so seeded records and random UUIDs both produce distinct, compact IDs.
 */
export function formatShortId(
  id: string | null | undefined,
  prefix?: string,
): string {
  if (!id) return '—';
  const clean = id.replace(/-/g, '').trim().toUpperCase();
  const short = clean.length > 6 ? clean.slice(-6) : clean;
  return prefix ? `${prefix}-${short}` : short;
}

/**
 * Formats a numeric string for live input display with comma separators
 * (e.g. "200" -> "200", "2000" -> "2,000", "200000" -> "200,000", "200000000" -> "200,000,000").
 * Preserves up to `maxDecimals` fractional digits (default 3 for tonnes/kg).
 */
export function formatNumericInput(raw: string, maxDecimals = 3): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return '';
  const dotIdx = cleaned.indexOf('.');
  let intPart = dotIdx === -1 ? cleaned : cleaned.slice(0, dotIdx);
  const fracPart =
    dotIdx === -1
      ? undefined
      : cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, maxDecimals);

  // Trim leading zeros unless the integer part is just "0"
  intPart = intPart.replace(/^0+(?=\d)/, '');
  if (!intPart && fracPart !== undefined) intPart = '0';

  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fracPart !== undefined ? `${withCommas}.${fracPart}` : withCommas;
}

/**
 * Parses a comma-formatted numeric string into a JS number (NaN if empty/invalid).
 */
export function parseFormattedNumber(value: string): number {
  const stripped = value.replace(/,/g, '').trim();
  if (!stripped) return Number.NaN;
  return Number(stripped);
}
