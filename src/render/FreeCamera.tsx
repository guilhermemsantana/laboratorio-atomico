/**
 * Câmera livre: TrackballControls (rotação em qualquer eixo, sem travar nos
 * polos) + recentralizar, vistas rápidas, rotação automática e ajuste dinâmico
 * dos planos de recorte (preparando o "mergulho" até os quarks na Fase 3).
 */
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { TrackballControls } from '@react-three/drei';
import * as THREE from 'three';
import type { TrackballControls as TrackballImpl } from 'three-stdlib';
import { focusedAtom } from '../scene/derived';
import { useSceneStore } from '../state/sceneStore';
import { useUiStore } from '../state/uiStore';
import { useViewStore } from '../state/viewStore';
import { easeInOutCubic, interpolatePose, quickViewPose, recenterPose, type CameraPose } from './cameraMath';

const TRANSITION_SECONDS = 0.9;
const AUTO_ROTATE_RAD_PER_S = 0.35;

export function FreeCamera() {
  const controlsRef = useRef<TrackballImpl>(null);
  const getThree = useThree((s) => s.get);
  const command = useViewStore((s) => s.cameraCommand);
  const autoRotate = useViewStore((s) => s.autoRotate);
  const transition = useRef<{ from: CameraPose; to: CameraPose; t: number } | null>(null);
  const lastReport = useRef(0);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!command || !controls) return;
    const camera = getThree().camera;
    const scene = useSceneStore.getState().scene;
    const atom = focusedAtom(scene);
    const atomPos = new THREE.Vector3(...(atom?.position ?? [0, 0, 0]));
    const from: CameraPose = { position: camera.position.clone(), target: controls.target.clone(), up: camera.up.clone() };
    const distance = from.position.distanceTo(from.target);
    const to = command.kind === 'recenter' ? recenterPose(from, atomPos) : quickViewPose(command.view, atomPos, distance);
    transition.current = { from, to, t: 0 };
    controls.enabled = false;
  }, [command, getThree]);

  useFrame((state, dt) => {
    const camera = state.camera as THREE.PerspectiveCamera;
    const size = state.size;
    const controls = controlsRef.current;
    if (!controls) return;

    const tr = transition.current;
    if (tr) {
      tr.t = Math.min(1, tr.t + dt / TRANSITION_SECONDS);
      const pose = interpolatePose(tr.from, tr.to, easeInOutCubic(tr.t));
      camera.position.copy(pose.position);
      camera.up.copy(pose.up);
      controls.target.copy(pose.target);
      camera.lookAt(pose.target);
      if (tr.t >= 1) {
        transition.current = null;
        controls.enabled = true;
      }
    } else if (autoRotate) {
      // TrackballControls não tem rotação automática: giramos a câmera em torno do alvo, no eixo "para cima" atual.
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(camera.up.clone().normalize(), AUTO_ROTATE_RAD_PER_S * dt);
      camera.position.copy(controls.target).add(offset);
      camera.lookAt(controls.target);
    }

    // Planos de recorte proporcionais à distância: mantém precisão do zoom no núcleo ao átomo inteiro.
    const distance = camera.position.distanceTo(controls.target);
    const near = Math.max(distance / 2000, 1e-7);
    const far = distance * 50 + 100;
    if (Math.abs(camera.near - near) / near > 0.05 || camera.far !== far) {
      camera.near = near;
      camera.far = far;
      camera.updateProjectionMatrix();
    }

    // Escala na tela: pixels por a₀ na distância do alvo.
    const pxPerBohr = size.height / (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    const ui = useUiStore.getState();
    if (Math.abs(ui.pixelsPerBohr - pxPerBohr) / pxPerBohr > 0.01) ui.setPixelsPerBohr(pxPerBohr);

    const now = performance.now();
    if (now - lastReport.current > 300) {
      lastReport.current = now;
      useViewStore.getState().reportCamera({
        position: camera.position.toArray() as [number, number, number],
        target: controls.target.toArray() as [number, number, number],
        up: camera.up.toArray() as [number, number, number],
        zoom: camera.zoom,
      });
    }
  });

  return (
    <TrackballControls
      ref={controlsRef}
      makeDefault
      rotateSpeed={2.5}
      zoomSpeed={1.2}
      panSpeed={0.6}
      staticMoving={false}
      dynamicDampingFactor={0.12}
      minDistance={0.25}
      maxDistance={300}
    />
  );
}
