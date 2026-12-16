/** Formatação de notação científica para exibição (pt-BR). */

const SUPERSCRIPT: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻',
};

export function toSuperscript(text: string): string {
  return [...text].map((c) => SUPERSCRIPT[c] ?? c).join('');
}

/** Carga como sobrescrito no estilo químico: +1 → "⁺", −2 → "²⁻", 0 → "". */
export function chargeSuperscript(charge: number): string {
  if (charge === 0) return '';
  const sign = charge > 0 ? '+' : '-';
  const mag = Math.abs(charge);
  return toSuperscript(`${mag === 1 ? '' : mag}${sign}`);
}

/** Carga com sinal para texto corrido: "0", "+1", "−2" (sinal de menos tipográfico). */
export function signedCharge(charge: number): string {
  if (charge === 0) return '0';
  return charge > 0 ? `+${charge}` : `−${Math.abs(charge)}`;
}

const numberFormat = new Intl.NumberFormat('pt-BR', { maximumSignificantDigits: 6 });
export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return options ? new Intl.NumberFormat('pt-BR', options).format(value) : numberFormat.format(value);
}
