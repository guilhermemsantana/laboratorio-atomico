import { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { requestCloud } from '../workers/cloudClient';
import { cloudFragmentShader, cloudVertexShader } from './shaders/cloud';
import { COLORS } from './visualConventions';

interface Props {
  Z: number;
  n: number;
  l: number;
  m: number;
  count: number;
  seed: number;
}

/** Nuvem de pontos amostrada de |ψ|² (cálculo no worker). */
export function OrbitalCloud({ Z, n, l, m, count, seed }: Props) {
  const [points, setPoints] = useState<Float32Array | null>(null);
  const dpr = useThree((s) => s.viewport.dpr);

  useEffect(() => {
    let alive = true;
    requestCloud({ Z, n, l, m, count, seed }).then(
      (p) => alive && setPoints(p),
      (err) => console.error('Falha ao gerar a nuvem eletrônica:', err),
    );
    return () => {
      alive = false;
    };
  }, [Z, n, l, m, count, seed]);

  const geometry = useMemo(() => {
    if (!points) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(points, 3));
    g.computeBoundingSphere();
    return g;
  }, [points]);
  useEffect(() => () => geometry?.dispose(), [geometry]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: cloudVertexShader,
        fragmentShader: cloudFragmentShader,
        uniforms: {
          uColor: { value: new THREE.Color(COLORS.electronCloud) },
          uOpacity: { value: 0.55 },
          uSize: { value: 3.2 },
          uPixelRatio: { value: dpr },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [dpr],
  );
  useEffect(() => () => material.dispose(), [material]);

  if (!geometry) return null;
  return <points geometry={geometry} material={material} />;
}
