/**
 * Configuração eletrônica dos 118 elementos contra uma referência independente:
 * o NIST ASD (tests/fixtures/nist-ground-states.json), copiado à parte dos
 * dados do app. Se os dados embarcados ou a lógica de configuração mudarem e
 * se afastarem do NIST, estes testes acusam.
 *
 * Divergências conhecidas ficam listadas abaixo com o motivo. Elas não
 * quebram o teste (para não travar a frente de dados), mas qualquer
 * divergência NOVA quebra.
 */
import { describe, expect, it } from 'vitest';
import reference from './fixtures/nist-ground-states.json';
import { elementsFile, type Element } from '../src/data';
import {
  AUFBAU_ORDER,
  aufbauFill,
  subshellCapacity,
  electronConfiguration,
  fullNotation,
  parseConfiguration,
  type ElectronConfiguration,
} from '../src/physics/configuration';

interface ReferenceRow {
  Z: number;
  symbol: string;
  groundShells: string;
}

/** "[Cd].5p" → "1s2 2s2 ... 5s2 5p1", com os cernes que o próprio NIST define. */
function nistToFull(groundShells: string): string {
  let s = groundShells;
  for (const [core, expansion] of Object.entries(reference.cores)) s = s.replace(core, expansion);
  const text = s
    .split('.')
    .map((t) => (/^\d[spdf]$/.test(t) ? `${t}1` : t))
    .join(' ');
  return fullNotation(parseConfiguration(text));
}

/**
 * Divergências entre os dados embarcados e o NIST, conhecidas e já avisadas.
 * Remova a entrada quando os dados forem corrigidos.
 */
const KNOWN_NEUTRAL_DIFFERENCES: Readonly<Record<number, string>> = {
  103: 'PubChem dá [Rn] 5f¹⁴ 6d¹ 7s² para o laurêncio; o NIST dá [Rn] 5f¹⁴ 7s² 7p¹. A frente de dados vai trocar para o NIST.',
};

/** Bloco pela ordem de Aufbau: letra do último subnível preenchido (não depende dos dados). */
function aufbauBlock(Z: number): 's' | 'p' | 'd' | 'f' {
  let left = Z;
  for (const s of AUFBAU_ORDER) {
    left -= subshellCapacity(s.l);
    if (left <= 0) return (['s', 'p', 'd', 'f'] as const)[s.l]!;
  }
  throw new RangeError(`Z = ${Z} fora do modelo`);
}

/** Fração mínima de cátions +1 iguais ao NIST (ver o teste no fim do arquivo). */
const MIN_CATION_MATCH_RATE = 0.8; // 88 de 107 em 16/12/2026

const elementByZ = new Map(elementsFile.elements.map((e) => [e.Z, e]));

const configurationOf = (e: Element, electrons: number): ElectronConfiguration => {
  const r = electronConfiguration({ Z: e.Z, electrons, neutralFromData: e.groundStateConfiguration });
  if (r.kind !== 'ok') throw new Error(`${e.symbol} com ${electrons} elétrons: esperava configuração, veio ${r.kind}`);
  return r.configuration;
};

const neutralRows = reference.elements as ReferenceRow[];

describe('referência do NIST', () => {
  it('cobre Z = 1 a 108 sem lacunas e com os mesmos símbolos dos dados', () => {
    expect(neutralRows.map((r) => r.Z)).toEqual(Array.from({ length: 108 }, (_, i) => i + 1));
    for (const r of neutralRows) expect(elementByZ.get(r.Z)?.symbol, `Z = ${r.Z}`).toBe(r.symbol);
  });

  it('toda linha da referência é lida e soma Z elétrons', () => {
    for (const r of neutralRows) {
      const occ = parseConfiguration(nistToFull(r.groundShells));
      expect(occ.reduce((s, o) => s + o.electrons, 0), r.symbol).toBe(r.Z);
    }
  });
});

describe('átomos neutros: Z = 1 a 108 contra o NIST', () => {
  const comparisons = neutralRows.map((r) => {
    const e = elementByZ.get(r.Z)!;
    return { Z: r.Z, symbol: r.symbol, app: configurationOf(e, e.Z).full, nist: nistToFull(r.groundShells) };
  });

  it('a configuração calculada é a do NIST (fora as divergências conhecidas)', () => {
    const unexpected = comparisons
      .filter((c) => c.app !== c.nist && !(c.Z in KNOWN_NEUTRAL_DIFFERENCES))
      .map((c) => `${c.symbol}: app ${c.app} · NIST ${c.nist}`);
    expect(unexpected).toEqual([]);
  });

  it('a lista de divergências conhecidas só tem elementos que existem na referência', () => {
    for (const Z of Object.keys(KNOWN_NEUTRAL_DIFFERENCES).map(Number)) {
      expect(neutralRows.some((r) => r.Z === Z), `Z = ${Z}`).toBe(true);
    }
  });

  it('as exceções à ordem de Aufbau são exatamente as do NIST', () => {
    const nistExceptions = neutralRows
      .filter((r) => nistToFull(r.groundShells) !== fullNotation(aufbauFill(r.Z)))
      .map((r) => r.symbol);
    // Lista do NIST, escrita à mão para o teste não depender só do cálculo acima.
    expect(nistExceptions).toEqual([
      'Cr', 'Cu', 'Nb', 'Mo', 'Ru', 'Rh', 'Pd', 'Ag', 'La', 'Ce', 'Gd', 'Pt', 'Au',
      'Ac', 'Th', 'Pa', 'U', 'Np', 'Cm', 'Lr',
    ]);

    const appExceptions = neutralRows
      .filter((r) => !(r.Z in KNOWN_NEUTRAL_DIFFERENCES))
      .filter((r) => configurationOf(elementByZ.get(r.Z)!, r.Z).isAufbauException)
      .map((r) => r.symbol);
    const knownSymbols = new Set(neutralRows.filter((r) => r.Z in KNOWN_NEUTRAL_DIFFERENCES).map((r) => r.symbol));
    expect(appExceptions).toEqual(nistExceptions.filter((symbol) => !knownSymbols.has(symbol)));
  });

  it('exceções mostram a previsão de Aufbau para comparar', () => {
    const cr = configurationOf(elementByZ.get(24)!, 24);
    expect(cr).toMatchObject({ abbreviated: '[Ar] 3d⁵ 4s¹', aufbauPrediction: '[Ar] 3d⁴ 4s²', isAufbauException: true });
    const pd = configurationOf(elementByZ.get(46)!, 46);
    expect(pd).toMatchObject({ abbreviated: '[Kr] 4d¹⁰', aufbauPrediction: '[Kr] 4d⁸ 5s²' });
  });
});

describe('os 118 elementos', () => {
  const all = elementsFile.elements;

  it('são 118, de Z = 1 a 118', () => {
    expect(all.map((e) => e.Z)).toEqual(Array.from({ length: 118 }, (_, i) => i + 1));
  });

  it('notação abreviada e completa descrevem a mesma configuração', () => {
    for (const e of all) {
      const c = configurationOf(e, e.Z);
      expect(fullNotation(parseConfiguration(c.abbreviated)), e.symbol).toBe(c.full);
      expect(c.electrons, e.symbol).toBe(e.Z);
      expect(c.shells.reduce((s, sh) => s + sh.electrons, 0), e.symbol).toBe(e.Z);
    }
  });

  it('Pauli: nenhum subnível passa da capacidade 2(2l + 1)', () => {
    for (const e of all) {
      for (const s of configurationOf(e, e.Z).subshells) {
        expect(s.electrons, `${e.symbol} ${s.label}`).toBeLessThanOrEqual(2 * (2 * s.l + 1));
        expect(s.boxes.reduce((n, b) => n + b.up + b.down, 0), `${e.symbol} ${s.label}`).toBe(s.electrons);
      }
    }
  });

  it('sem medida no NIST (Z = 109 a 118), a configuração vem rotulada como teórica ou aproximação', () => {
    for (const e of all.filter((x) => x.Z > 108)) {
      const c = configurationOf(e, e.Z);
      expect(['data-theoretical', 'aufbau'], e.symbol).toContain(c.basis);
      expect(c.notes.length, e.symbol).toBeGreaterThan(0);
    }
  });

  it('gases nobres usam o cerne anterior e fecham a camada', () => {
    const expected: Record<number, string> = {
      2: '1s²', 10: '[He] 2s² 2p⁶', 18: '[Ne] 3s² 3p⁶', 36: '[Ar] 3d¹⁰ 4s² 4p⁶',
      54: '[Kr] 4d¹⁰ 5s² 5p⁶', 86: '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁶',
    };
    for (const [Z, abbreviated] of Object.entries(expected)) {
      expect(configurationOf(elementByZ.get(Number(Z))!, Number(Z)).abbreviated).toBe(abbreviated);
    }
  });
});

describe('cátions +1 contra o NIST (regra didática, rotulada como aproximação)', () => {
  const cationRows = reference.cations as ReferenceRow[];
  const results = cationRows.map((r) => {
    const e = elementByZ.get(r.Z)!;
    const c = configurationOf(e, e.Z - 1);
    return { r, c, match: c.full === nistToFull(r.groundShells) };
  });

  it('todo cátion calculado é rotulado como aproximação', () => {
    for (const { r, c } of results) {
      expect(c.basis, r.symbol).toBe('ion-rule');
      expect(c.notes.join(' '), r.symbol).toMatch(/aproximação/);
    }
  });

  it('a regra acerta todos os cátions dos grupos principais (blocos s e p)', () => {
    const misses = results
      .filter(({ r }) => ['s', 'p'].includes(aufbauBlock(r.Z)))
      .filter(({ match }) => !match)
      .map(({ r, c }) => `${r.symbol}⁺: app ${c.full} · NIST ${nistToFull(r.groundShells)}`);
    expect(misses).toEqual([]);
  });

  it('a regra acerta a grande maioria dos cátions +1 medidos', () => {
    const rate = results.filter((x) => x.match).length / results.length;
    // Medido em 16/12/2026: 88 de 107. Os 19 que erram são metais de transição,
    // lantanídeos e actinídeos (ex.: V⁺ é [Ar] 3d⁴, a regra dá [Ar] 3d³ 4s¹).
    // Se cair, a regra piorou; se subir, atualize o número.
    expect(rate).toBeGreaterThanOrEqual(MIN_CATION_MATCH_RATE);
  });
});

