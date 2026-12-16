/**
 * Convenções visuais (cores e tamanhos). NADA aqui tem significado físico:
 * partículas não têm cor, e a interface diz isso. Centralizado para que a
 * legenda e a cena usem os mesmos valores.
 */
export const COLORS = {
  background: '#04060c',
  proton: '#ff7b54',
  neutron: '#9fb4cc',
  electronCloud: '#5fc8ff',
  nucleusGlow: '#ffb38a',
} as const;

export { DIDACTIC_NUCLEUS_MAGNIFICATION } from '../state/viewStore';
