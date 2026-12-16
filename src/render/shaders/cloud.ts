/**
 * Shader da nuvem de pontos. Cada ponto é uma amostra de |ψ|²: a DENSIDADE de
 * pontos é o dado físico; o brilho aditivo só ajuda a ver essa densidade.
 */
export const cloudVertexShader = /* glsl */ `
  uniform float uSize;
  uniform float uPixelRatio;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    // Tamanho cresce um pouco ao aproximar, com limite para não virar borrão.
    gl_PointSize = clamp(uSize * uPixelRatio * (8.0 / -mv.z), 1.5 * uPixelRatio, 6.0 * uPixelRatio);
  }
`;

export const cloudFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c) * 4.0;
    if (d > 1.0) discard;
    float a = (1.0 - d) * uOpacity;
    gl_FragColor = vec4(uColor * a, a);
  }
`;
