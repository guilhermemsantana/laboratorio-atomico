/**
 * Selos de natureza (docs/ARCHITECTURE.md, seção 8.1): todo valor e todo
 * elemento visual diz o que é. A interface não mostra algo sem um selo.
 */
export type Nature = 'measured' | 'exact' | 'approximation' | 'convention' | 'historical';

export const NATURE_LABEL: Record<Nature, string> = {
  measured: 'Dado medido',
  exact: 'Cálculo exato',
  approximation: 'Aproximação',
  convention: 'Convenção visual',
  historical: 'Modelo histórico',
};

export const NATURE_DESCRIPTION: Record<Nature, string> = {
  measured: 'Valor vindo de uma fonte científica, citada.',
  exact: 'Resultado exato da teoria para este caso.',
  approximation: 'Modelo simplificado; o texto diz o que foi ignorado.',
  convention: 'Escolha de desenho, sem significado físico (cor, tamanho, forma).',
  historical: 'Modelo superado, mostrado por interesse histórico.',
};
