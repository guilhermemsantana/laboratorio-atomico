/** Escolhe um comprimento "redondo" (1, 2 ou 5 × 10ᵏ) para a barra de escala. Puro e testável. */
export function niceLength(maxValue: number): number {
  const exp = Math.floor(Math.log10(maxValue));
  const base = 10 ** exp;
  for (const m of [5, 2, 1]) if (m * base <= maxValue) return m * base;
  return base;
}

/** Formata um comprimento em pm escolhendo a unidade (fm, pm, nm). */
export function formatLengthPm(pm: number): string {
  const fmt = (v: number) => new Intl.NumberFormat('pt-BR', { maximumSignificantDigits: 3 }).format(v);
  if (pm < 1) return `${fmt(pm * 1000)} fm`;
  if (pm >= 1000) return `${fmt(pm / 1000)} nm`;
  return `${fmt(pm)} pm`;
}
