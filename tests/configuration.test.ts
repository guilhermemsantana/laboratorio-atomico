import { describe, expect, it } from 'vitest';
import { elementsFile } from '../src/data';
import {
  AUFBAU_ORDER,
  EXTRA_CORES,
  MAX_MODELED_ELECTRONS,
  abbreviatedNotation,
  aufbauFill,
  deriveIonConfiguration,
  electronConfiguration,
  fullNotation,
  hundBoxes,
  parseConfiguration,
  subshellLabel,
  type ElectronConfiguration,
} from '../src/physics/configuration';

/** Configuração como publicada pela fonte, injetada (o teste não depende do JSON atual). */
const fromData = (value: string, note?: string) => ({ value, source: 'fonte-teste', ...(note ? { note, predicted: true } : {}) });

const conf = (Z: number, electrons: number, data: string | null = null, note?: string): ElectronConfiguration => {
  const r = electronConfiguration({ Z, electrons, neutralFromData: data ? fromData(data, note) : null });
  if (r.kind !== 'ok') throw new Error(`esperava configuração, veio ${r.kind}`);
  return r.configuration;
};

describe('ordem de Aufbau (Madelung)', () => {
  it('segue n + l e, no empate, n', () => {
    expect(AUFBAU_ORDER.slice(0, 19).map(subshellLabel).join(' ')).toBe(
      '1s 2s 2p 3s 3p 4s 3d 4p 5s 4d 5p 6s 4f 5d 6p 7s 5f 6d 7p',
    );
    expect(MAX_MODELED_ELECTRONS).toBe(120);
  });

  it('preenche respeitando Pauli', () => {
    expect(fullNotation(aufbauFill(1))).toBe('1s¹');
    expect(fullNotation(aufbauFill(11))).toBe('1s² 2s² 2p⁶ 3s¹');
    expect(abbreviatedNotation(aufbauFill(26))).toBe('[Ar] 3d⁶ 4s²');
    expect(abbreviatedNotation(aufbauFill(118))).toBe('[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁶');
  });
});

describe('leitura do texto da fonte', () => {
  it('aceita cerne, espaços variados e sobrescritos', () => {
    expect(fullNotation(parseConfiguration('[He] 2s2 2p3'))).toBe('1s² 2s² 2p³');
    expect(fullNotation(parseConfiguration('[He]2s1'))).toBe('1s² 2s¹');
    expect(fullNotation(parseConfiguration('1s² 2s¹'))).toBe('1s² 2s¹');
    expect(abbreviatedNotation(parseConfiguration('[Rn] 5f12 7s2'))).toBe('[Rn] 5f¹² 7s²');
  });

  it('aceita os cernes [Cd] e [Hg] do NIST e escreve com gás nobre', () => {
    expect(abbreviatedNotation(parseConfiguration('[Cd] 5p1'))).toBe('[Kr] 4d¹⁰ 5s² 5p¹');
    expect(abbreviatedNotation(parseConfiguration('[Hg] 6p2'))).toBe('[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p²');
  });

  it('recusa o que viola Pauli ou não existe', () => {
    expect(() => parseConfiguration('1s3')).toThrow();
    expect(() => parseConfiguration('2d1')).toThrow();
    expect(() => parseConfiguration('[Zz]1s1')).toThrow();
    expect(() => parseConfiguration('1s2 1s1')).toThrow();
  });
});

describe('exceções reais vêm dos dados, não de regra', () => {
  it('cromo e cobre', () => {
    const cr = conf(24, 24, '[Ar]3d5 4s1');
    expect(cr.abbreviated).toBe('[Ar] 3d⁵ 4s¹');
    expect(cr.isAufbauException).toBe(true);
    expect(cr.aufbauPrediction).toBe('[Ar] 3d⁴ 4s²');
    expect(cr.unpairedElectrons).toBe(6);

    const cu = conf(29, 29, '[Ar]4s1 3d10');
    expect(cu.abbreviated).toBe('[Ar] 3d¹⁰ 4s¹');
    expect(cu.isAufbauException).toBe(true);
  });

  it('paládio, gadolínio e ouro', () => {
    expect(conf(46, 46, '[Kr]4d10')).toMatchObject({ abbreviated: '[Kr] 4d¹⁰', isAufbauException: true });
    expect(conf(64, 64, '[Xe]6s2 4f7 5d1')).toMatchObject({ abbreviated: '[Xe] 4f⁷ 5d¹ 6s²', isAufbauException: true });
    expect(conf(79, 79, '[Xe]6s1 4f14 5d10').isAufbauException).toBe(true);
  });

  it('sem os dados, usa Aufbau e avisa que é aproximação', () => {
    const cr = conf(24, 24, null);
    expect(cr.basis).toBe('aufbau');
    expect(cr.abbreviated).toBe('[Ar] 3d⁴ 4s²');
    expect(cr.isAufbauException).toBeNull();
    expect(cr.notes.join(' ')).toMatch(/aproximação/);
  });

  it('elemento que segue a regra não é exceção', () => {
    expect(conf(26, 26, '[Ar]4s2 3d6').isAufbauException).toBe(false);
  });

  it('valor medido com nota não vira teórico quando a fonte diz predicted: false', () => {
    const r = electronConfiguration({ Z: 1, electrons: 1, neutralFromData: { value: '1s1', source: 'x', note: 'obs.', predicted: false } });
    expect(r.kind === 'ok' && r.configuration.basis).toBe('data');
  });

  it('configuração teórica é rotulada', () => {
    const og = conf(118, 118, '[Rn]7s2 7p6 5f14 6d10', 'Configuração teórica (prevista ou calculada), não medida.');
    expect(og.basis).toBe('data-theoretical');
    expect(og.notes[0]).toMatch(/teórica/);
  });

  it('texto ilegível ou com total errado cai para Aufbau com aviso', () => {
    expect(conf(3, 3, 'lixo').basis).toBe('aufbau');
    expect(conf(3, 3, '1s2').basis).toBe('aufbau');
  });
});

describe('íons', () => {
  it('cátion de metal de transição perde 4s antes de 3d', () => {
    expect(conf(26, 24, '[Ar]4s2 3d6')).toMatchObject({ abbreviated: '[Ar] 3d⁶', basis: 'ion-rule' });
    expect(conf(26, 23, '[Ar]4s2 3d6').abbreviated).toBe('[Ar] 3d⁵');
    expect(conf(29, 28, '[Ar]4s1 3d10').abbreviated).toBe('[Ar] 3d¹⁰');
  });

  it('cátion e ânion de grupos principais', () => {
    expect(conf(11, 10, '[Ne]3s1').full).toBe('1s² 2s² 2p⁶');
    expect(conf(17, 18, '[Ne]3s2 3p5').abbreviated).toBe('[Ne] 3s² 3p⁶');
    expect(conf(1, 2, '1s1').full).toBe('1s²');
    expect(conf(8, 10, '[He]2s2 2p4').notes.join(' ')).toMatch(/aproximação/);
  });

  it('ânion de gás nobre ocupa a camada seguinte', () => {
    expect(fullNotation(deriveIonConfiguration(parseConfiguration('[He]2s2 2p6'), 11))).toBe('1s² 2s² 2p⁶ 3s¹');
  });
});

describe('regra de Hund e camadas', () => {
  it('caixas: um por orbital antes de emparelhar', () => {
    expect(hundBoxes(1, 3).map((b) => b.up + b.down)).toEqual([1, 1, 1]);
    expect(hundBoxes(1, 4).map((b) => [b.up, b.down])).toEqual([[1, 1], [1, 0], [1, 0]]);
    expect(hundBoxes(2, 10).every((b) => b.up === 1 && b.down === 1)).toBe(true);
  });

  it('oxigênio tem 2 elétrons desemparelhados; nitrogênio, 3', () => {
    expect(conf(8, 8, '[He]2s2 2p4').unpairedElectrons).toBe(2);
    expect(conf(7, 7, '[He] 2s2 2p3').unpairedElectrons).toBe(3);
  });

  it('elétrons por camada (K, L, M...)', () => {
    expect(conf(11, 11, '[Ne]3s1').shells).toEqual([
      { n: 1, letter: 'K', electrons: 2 },
      { n: 2, letter: 'L', electrons: 8 },
      { n: 3, letter: 'M', electrons: 1 },
    ]);
  });

  it('elétrons de valência', () => {
    expect(conf(1, 1, '1s1').valenceElectrons).toBe(1);
    expect(conf(6, 6, '[He]2s2 2p2').valenceElectrons).toBe(4);
    expect(conf(11, 11, '[Ne]3s1').valenceElectrons).toBe(1);
    expect(conf(31, 31, '[Ar]4s2 3d10 4p1').valenceElectrons).toBe(3);
    expect(conf(26, 26, '[Ar]4s2 3d6').valenceElectrons).toBe(8);
    const na = conf(11, 11, '[Ne]3s1');
    expect(na.subshells.filter((s) => s.valence).map((s) => s.label)).toEqual(['3s']);
    expect(na.outerShell).toBe(3);
  });

  it('notação abreviada usa o gás nobre anterior (neônio é [He] 2s² 2p⁶)', () => {
    expect(conf(10, 10, '[He]2s2 2p6').abbreviated).toBe('[He] 2s² 2p⁶');
    expect(conf(2, 2, '1s2').abbreviated).toBe('1s²');
  });
});

describe('casos de borda', () => {
  it('sem núcleo, sem elétrons, além do modelo', () => {
    expect(electronConfiguration({ Z: 0, electrons: 3, neutralFromData: null }).kind).toBe('no-nucleus');
    expect(electronConfiguration({ Z: 6, electrons: 0, neutralFromData: null }).kind).toBe('no-electrons');
    expect(electronConfiguration({ Z: 118, electrons: 121, neutralFromData: null }).kind).toBe('beyond-model');
    expect(conf(118, 120).abbreviated).toBe('[Og] 8s²');
  });
});

describe('dados embarcados', () => {
  const withConfig = elementsFile.elements.filter((e) => e.groundStateConfiguration);

  it('toda configuração publicada é lida e soma Z elétrons', () => {
    for (const e of withConfig) {
      const occ = parseConfiguration(e.groundStateConfiguration!.value);
      expect(occ.reduce((s, o) => s + o.electrons, 0), e.symbol).toBe(e.Z);
      const r = electronConfiguration({ Z: e.Z, electrons: e.Z, neutralFromData: e.groundStateConfiguration });
      expect(r.kind === 'ok' && r.configuration.basis.startsWith('data'), e.symbol).toBe(true);
    }
  });

  it('cernes [Cd] e [Hg]: a configuração publicada deles coincide com Aufbau', () => {
    for (const core of EXTRA_CORES) {
      const e = elementsFile.elements[core.Z - 1]!;
      if (!e.groundStateConfiguration) continue;
      expect(fullNotation(parseConfiguration(e.groundStateConfiguration.value)), e.symbol).toBe(fullNotation(aufbauFill(core.Z)));
    }
  });

  it('os 118 elementos têm configuração calculável, neutros e como íons ±1', () => {
    for (const e of elementsFile.elements) {
      for (const electrons of [e.Z - 1, e.Z, e.Z + 1]) {
        const r = electronConfiguration({ Z: e.Z, electrons, neutralFromData: e.groundStateConfiguration });
        if (electrons === 0) expect(r.kind).toBe('no-electrons');
        else {
          expect(r.kind, `${e.symbol} com ${electrons} elétrons`).toBe('ok');
          if (r.kind === 'ok') expect(r.configuration.subshells.reduce((s, o) => s + o.electrons, 0)).toBe(electrons);
        }
      }
    }
  });
});

describe('exceções à regra de Aufbau nos dados completos', () => {
  const complete = elementsFile.elements.every((e) => e.groundStateConfiguration);

  it.skipIf(!complete)('incluem as exceções clássicas e só elas vêm dos dados (Fe e Zn seguem a regra)', () => {
    const exceptions = elementsFile.elements
      .filter((e) => {
        const r = electronConfiguration({ Z: e.Z, electrons: e.Z, neutralFromData: e.groundStateConfiguration });
        return r.kind === 'ok' && r.configuration.isAufbauException;
      })
      .map((e) => e.symbol);
    expect(exceptions).toEqual(
      expect.arrayContaining(['Cr', 'Cu', 'Nb', 'Mo', 'Ru', 'Rh', 'Pd', 'Ag', 'La', 'Ce', 'Gd', 'Pt', 'Au', 'Ac', 'Th', 'Pa', 'U', 'Np', 'Cm']),
    );
    expect(exceptions).not.toContain('Fe');
    expect(exceptions).not.toContain('Zn');
  });
});
