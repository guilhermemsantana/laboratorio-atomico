/** Texto da página "Fontes e limitações": o que o simulador simplifica (Fase 1). */
export const LIMITATIONS: { title: string; text: string }[] = [
  {
    title: 'Nuvem eletrônica do hidrogênio',
    text: 'A nuvem 1s é calculada com a função de onda exata do hidrogênio (equação de Schrödinger não relativística, núcleo pontual e de massa infinita). Correções relativísticas, de massa reduzida e de tamanho do núcleo são menores que 0,1 % e invisíveis na tela.',
  },
  {
    title: 'Os pontos não são o elétron',
    text: 'Cada ponto é uma amostra da densidade de probabilidade |ψ|². O elétron não está em nenhum ponto específico nem gira em órbita; a nuvem mostra onde ele é mais provável de ser encontrado numa medição.',
  },
  {
    title: 'O átomo não tem borda',
    text: 'A probabilidade de encontrar o elétron cai exponencialmente com a distância, mas nunca chega a zero. As esferas de 50 %, 90 % e 99 % são calculadas exatamente a partir de |ψ|² e servem de régua visual; a de 90 % é a convenção usual dos livros para o “tamanho” do orbital. Um ou outro ponto pode aparecer além da esfera de 99 %: é esperado (1 % dos pontos).',
  },
  {
    title: 'Núcleo ampliado',
    text: 'No modo didático o núcleo é desenhado 5.000 vezes maior que o real. Em escala real ele seria cerca de 63.000 vezes menor que o raio de Bohr, invisível nesta distância.',
  },
  {
    title: 'Cores, esferas e brilho',
    text: 'Prótons, nêutrons e elétrons não têm cor nem superfície. Esferas, cores e brilho são convenções visuais. A posição dos núcleons dentro do núcleo também é um arranjo de desenho.',
  },
  {
    title: 'Dados ainda parciais nesta fase',
    text: 'Os nomes dos 118 elementos estão embarcados; massas atômicas padrão, isótopos e propriedades completas chegam pelo pipeline de dados (frente E). Enquanto isso, campos sem dado mostram “dado indisponível”. Valores marcados como transcrição manual serão confirmados pelo pipeline.',
  },
];
