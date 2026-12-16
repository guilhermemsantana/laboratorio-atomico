import { Canvas } from '@react-three/fiber';
import { Stats } from '@react-three/drei';
import { useSceneStore } from '../state/sceneStore';
import { useUiStore } from '../state/uiStore';
import { DEFAULT_CAMERA, useViewStore } from '../state/viewStore';
import { focusedAtom } from '../scene/derived';
import { AxesView } from './AxesView';
import { AtomView } from './AtomView';
import { FreeCamera } from './FreeCamera';
import { COLORS } from './visualConventions';

export function SceneRoot() {
  const atoms = useSceneStore((s) => s.scene.atoms);
  const showFps = useUiStore((s) => s.showFps);
  const showAxes = useViewStore((s) => s.showAxes);
  const focusPosition = useSceneStore((s) => focusedAtom(s.scene)?.position ?? null);
  return (
    <Canvas
      className="scene-canvas"
      camera={{ position: DEFAULT_CAMERA.position, up: DEFAULT_CAMERA.up, fov: 45, near: 0.01, far: 1000 }}
      dpr={[1, 2]}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
    >
      <color attach="background" args={[COLORS.background]} />
      <ambientLight intensity={0.35} />
      <pointLight position={[3, 4, 5]} intensity={40} />
      <FreeCamera />
      {atoms.map((atom) => (
        <AtomView key={atom.id} atom={atom} />
      ))}
      {/* Eixos do espaço (não giram com o átomo), centrados no átomo em foco, um pouco além da esfera de 99 %. */}
      {showAxes && (
        <group position={focusPosition ?? [0, 0, 0]}>
          <AxesView length={5} />
        </group>
      )}
      {showFps && <Stats className="fps-meter" />}
    </Canvas>
  );
}
