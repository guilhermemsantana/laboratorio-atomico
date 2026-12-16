import { Canvas } from '@react-three/fiber';
import { Stats } from '@react-three/drei';
import { useSceneStore } from '../state/sceneStore';
import { useUiStore } from '../state/uiStore';
import { DEFAULT_CAMERA, useViewStore } from '../state/viewStore';
import { focusedAtom, orbitalsToRender } from '../scene/derived';
import { radiusEnclosingProbability } from '../physics/orbitalSampling';
import { AxesView } from './AxesView';
import { AtomView } from './AtomView';
import { FreeCamera } from './FreeCamera';
import { COLORS } from './visualConventions';

export function SceneRoot() {
  const atoms = useSceneStore((s) => s.scene.atoms);
  const showFps = useUiStore((s) => s.showFps);
  const showAxes = useViewStore((s) => s.showAxes);
  const focus = useSceneStore((s) => focusedAtom(s.scene));
  // Raio da esfera de 99 % do orbital desenhado; sem orbital, 99 % do 1s do hidrogênio.
  const boundary = (() => {
    const o = focus ? orbitalsToRender(focus)[0] : undefined;
    return o ? radiusEnclosingProbability(o.n, o.l, o.Z, 0.99) : radiusEnclosingProbability(1, 0, 1, 0.99);
  })();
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
      {/* Eixos do espaço com origem no canto: a esfera de 99 % encosta nos três planos coordenados. */}
      {showAxes && <AxesView atomPosition={focus?.position ?? [0, 0, 0]} boundaryRadius={boundary} />}
      {showFps && <Stats className="fps-meter" />}
    </Canvas>
  );
}
