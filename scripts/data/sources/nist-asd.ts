/**
 * Adaptador: NIST Atomic Spectra Database (SRD 78), formulário de energias de
 * ionização, saída CSV. Daqui vem a configuração do estado fundamental dos
 * átomos neutros (coluna "Ground Shells", Z = 1–108) e dos cátions de carga +1
 * (Z = 2–108), para os íons usarem dado real em vez da regra (decisão D11).
 *
 * Formato da saída (dez/2026): cada célula vem como ="valor" (truque do NIST
 * para o Excel não converter texto); a configuração usa ponto entre subníveis
 * e omite a contagem 1: "[Ar].3d5.4s" significa [Ar] 3d⁵ 4s¹.
 *
 * Termos (decisão D10): dados de referência padrão do NIST têm copyright do
 * governo dos EUA (15 U.S.C. §290e). Embarcamos só este subconjunto, com o
 * aviso de copyright e a citação pedidos pelo NIST.
 */
import type { Source } from '../../../src/data/schema';
import { parseCsv, today } from '../lib';

export const NIST_ASD_IE_URL =
  'https://physics.nist.gov/cgi-bin/ASD/ie.pl?spectra=H-Og&submit=Retrieve+Data&units=1&format=2&order=0' +
  '&at_num_out=on&sp_name_out=on&ion_charge_out=on&el_name_out=on&seq_out=on&shells_out=on&level_out=on' +
  '&ion_conf_out=on&e_out=0&unc_out=on&biblio=on';
export const NIST_ASD_RAW_FILE = 'nist-asd-ionization.csv';
export const NIST_ASD_SOURCE_ID = 'nist-asd';

/**
 * Elementos cuja configuração do NIST tratamos como teórica: sem espectroscopia
 * óptica que a confirme (Md, e de Lr em diante). Classificação deste projeto,
 * explicada em docs/DATA.md.
 */
export const THEORETICAL_CONFIGURATION_Z = (Z: number) => Z === 101 || Z >= 103;

export function nistAsdSource(accessedAt = today()): Source {
  return {
    id: NIST_ASD_SOURCE_ID,
    name: 'NIST Atomic Spectra Database (SRD 78): estados fundamentais e energias de ionização',
    url: 'https://physics.nist.gov/PhysRefData/ASD/ionEnergy.html',
    version: 'ASD, formulário de energias de ionização (saída CSV)',
    license:
      'Dados de referência padrão do NIST, com copyright do governo dos EUA (15 U.S.C. §290e). Subconjunto embarcado para uso pessoal e educativo, com aviso e citação (decisão D10)',
    citation:
      'A. Kramida, Yu. Ralchenko, J. Reader and NIST ASD Team, NIST Atomic Spectra Database, National Institute of Standards and Technology, Gaithersburg, MD',
    accessedAt,
    provenance: 'pipeline',
    notice:
      'Copyright protection on this compilation of data has been secured by the Secretary of the U.S. Department of Commerce on behalf of the United States in the United States and all countries that are parties to the Universal Copyright Convention, pursuant to Section 290(e) of Title 15 of the United States Code. NIST Standard Reference Data 78 (Atomic Spectra Database), © by the U.S. Secretary of Commerce on behalf of the United States of America. All rights reserved.',
  };
}

const unwrap = (s: string | undefined) => (s ?? '').replace(/^="?/, '').replace(/"$/, '').trim();

/**
 * O NIST às vezes usa cerne que não é gás nobre ("[Cd].5p" para o índio, "[Hg].6p" para o tálio).
 * Expandimos para o cerne de gás nobre, que é o formato do esquema.
 */
const NON_NOBLE_CORES: Record<string, string[]> = {
  '[Zn]': ['[Ar]', '3d10', '4s2'],
  '[Cd]': ['[Kr]', '4d10', '5s2'],
  '[Hg]': ['[Xe]', '4f14', '5d10', '6s2'],
};

/** "[Ar].3d5.4s" → "[Ar] 3d5 4s1". Devolve null se algum pedaço não for reconhecido. */
export function normalizeNistConfiguration(raw: string): string | null {
  const parts = raw.trim().split('.').filter(Boolean);
  if (parts.length === 0) return null;
  const out: string[] = [];
  for (const p of parts) {
    if (NON_NOBLE_CORES[p]) out.push(...NON_NOBLE_CORES[p]!);
    else if (/^\[(He|Ne|Ar|Kr|Xe|Rn)\]$/.test(p)) out.push(p);
    else {
      const m = p.match(/^(\d+)([spdfg])(\d*)$/);
      if (!m) return null;
      out.push(`${m[1]}${m[2]}${m[3] || '1'}`);
    }
  }
  return out.join(' ');
}

/** Z → configuração normalizada do átomo neutro (charge = 0) ou do íon de carga +charge. */
export function parseNistGroundConfigurations(csv: string, charge = 0): Map<number, string> {
  const out = new Map<number, string>();
  const wanted = charge === 0 ? '0' : `+${charge}`;
  for (const r of parseCsv(csv)) {
    const Z = Number(unwrap(r['At. num']));
    if (!Number.isInteger(Z) || unwrap(r['Ion Charge']) !== wanted) continue;
    const config = normalizeNistConfiguration(unwrap(r['Ground Shells (a)']));
    if (config) out.set(Z, config);
  }
  return out;
}
