/**
 * Matemática pura da câmera livre (sem React), testável.
 */
import * as THREE from 'three';
import type { QuickView } from '../state/viewStore';

export interface CameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  up: THREE.Vector3;
}

const VIEWS: Record<QuickView, { dir: [number, number, number]; up: [number, number, number] }> = {
  front: { dir: [0, 0, 1], up: [0, 1, 0] },
  top: { dir: [0, 1, 0], up: [0, 0, -1] },
  side: { dir: [1, 0, 0], up: [0, 1, 0] },
};

export function quickViewPose(view: QuickView, target: THREE.Vector3, distance: number): CameraPose {
  const v = VIEWS[view];
  return {
    position: new THREE.Vector3(...v.dir).multiplyScalar(distance).add(target),
    target: target.clone(),
    up: new THREE.Vector3(...v.up),
  };
}

/**
 * Recentralizar: alvo volta ao átomo, a direção de observação é mantida e o
 * "para cima" volta a ser o mais próximo possível do eixo +Y da cena.
 */
export function recenterPose(current: CameraPose, atomPosition: THREE.Vector3): CameraPose {
  const offset = current.position.clone().sub(current.target);
  const distance = offset.length() || 1;
  const dir = offset.normalize();
  const worldUp = Math.abs(dir.y) > 0.999 ? new THREE.Vector3(0, 0, -Math.sign(dir.y)) : new THREE.Vector3(0, 1, 0);
  // Remove a componente de worldUp ao longo da direção de visão.
  const up = worldUp.sub(dir.clone().multiplyScalar(worldUp.dot(dir))).normalize();
  return { position: dir.multiplyScalar(distance).add(atomPosition), target: atomPosition.clone(), up };
}

/** Interpola duas poses; a posição gira em torno do alvo para não "atravessar" o átomo. */
export function interpolatePose(a: CameraPose, b: CameraPose, t: number): CameraPose {
  const target = a.target.clone().lerp(b.target, t);
  const offA = a.position.clone().sub(a.target);
  const offB = b.position.clone().sub(b.target);
  const dist = THREE.MathUtils.lerp(offA.length(), offB.length(), t);
  const qa = new THREE.Quaternion();
  const q = new THREE.Quaternion().setFromUnitVectors(offA.clone().normalize(), offB.clone().normalize());
  const rot = qa.slerp(q, t);
  const dir = offA.normalize().applyQuaternion(rot);
  const up = a.up.clone().lerp(b.up, t);
  if (up.lengthSq() < 1e-6) up.copy(b.up);
  return { position: dir.multiplyScalar(dist).add(target), target, up: up.normalize() };
}

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
