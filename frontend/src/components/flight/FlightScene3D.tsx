import { Component, Suspense, useMemo, type ReactNode, type RefObject } from 'react';
import styled from '@emotion/styled';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line, Sky, useGLTF } from '@react-three/drei';
import { ACESFilmicToneMapping, Mesh, Quaternion, Vector3 } from 'three';
import {
  SceneLoadingOverlay,
  SceneSuspenseFallback,
} from '@/components/3d/SceneLoadingOverlay';
import { useSceneLoading } from '@/components/3d/useSceneLoading';
import { StudioEnvironment } from '@/components/3d/StudioEnvironment';
import type { FlightCameraMode, FlightTrainingContent, Vector3Tuple } from './model';
import type { FlightState } from './simulation';
import { AltitudeReference } from './scene/AltitudeReference';
import { FlightDroneModel } from './scene/FlightDroneModel';
import { clampCameraAboveTerrain } from './collision';

const EXAM_FIELD_URL = '/models/flight/flight_exam_field.glb';
const EXAM_FIELD_GROUND_OFFSET = 0;

const Shell = styled.div`
  position: relative;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  height: 100%;
  min-height: 620px;
  overflow: hidden;
  border: 1px solid rgba(225, 236, 243, 0.16);
  border-radius: ${({ theme }) => theme.radii.md};
  background: radial-gradient(circle at 50% 25%, #91b8c7 0%, #517f96 48%, #24485d 100%);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 600px;
  }
`;

const SceneUnavailable = styled.div`
  display: grid;
  width: 100%;
  height: 100%;
  min-height: 620px;
  place-items: center;
  border: 1px solid rgba(225, 236, 243, 0.16);
  border-radius: ${({ theme }) => theme.radii.md};
  background: #102f43;
  color: ${({ theme }) => theme.colors.textInverse};
  font-size: 14px;
`;

function CameraRig({
  stateRef,
  mode,
}: {
  stateRef: RefObject<FlightState>;
  mode: FlightCameraMode;
}) {
  const desired = useMemo(() => new Vector3(), []);
  const target = useMemo(() => new Vector3(), []);
  const orientation = useMemo(() => new Quaternion(), []);

  useFrame(({ camera }, delta) => {
    const state = stateRef.current;
    if (!state) return;
    target.set(...state.position);
    if (mode === 'follow') {
      camera.up.set(0, 1, 0);
      orientation.set(...state.quaternion);
      desired.set(0, 2.05, 4.8).applyQuaternion(orientation).add(target);
      const [safeX, safeY, safeZ] = clampCameraAboveTerrain(desired.x, desired.y, desired.z);
      desired.set(safeX, safeY, safeZ);
      camera.position.lerp(desired, 1 - Math.exp(-3.4 * delta));
      camera.lookAt(target.x, target.y + 0.35, target.z);
    } else if (mode === 'pilot') {
      camera.up.set(0, 1, 0);
      desired.set(-7.8, 3.2, -22.5);
      camera.position.lerp(desired, 1 - Math.exp(-4.5 * delta));
      camera.lookAt(target.x, target.y + 0.3, target.z);
    } else {
      camera.up.set(0, 0, -1);
      desired.set(target.x, target.y + 6.5, target.z + 0.001);
      camera.position.lerp(desired, 1 - Math.exp(-5 * delta));
      camera.lookAt(target.x, 0, target.z);
    }
  });

  return null;
}

function FlightExamField() {
  const { scene } = useGLTF(EXAM_FIELD_URL);
  const field = useMemo(() => {
    const instance = scene.clone(true);
    instance.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
    });
    return instance;
  }, [scene]);

  return (
    <group position={[0, EXAM_FIELD_GROUND_OFFSET, 0]} raycast={() => null}>
      <primitive object={field} dispose={null} />
    </group>
  );
}

function FlightTrainingMarkers({ content }: { content: FlightTrainingContent }) {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]}>
        <ringGeometry
          args={[content.training.hoverRadius - 0.045, content.training.hoverRadius + 0.045, 64]}
        />
        <meshBasicMaterial color="#f3d35c" transparent opacity={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry
          args={[content.training.landingRadius * 0.45, content.training.landingRadius, 64]}
        />
        <meshBasicMaterial color="#f7faf8" transparent opacity={0.86} />
      </mesh>
      <mesh position={[0, content.training.targetAltitude, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[content.training.hoverRadius, 0.032, 14, 64]} />
        <meshBasicMaterial color="#71d1f0" transparent opacity={0.84} />
      </mesh>
    </>
  );
}

function FlightWorld({
  stateRef,
  state,
  trail,
  cameraMode,
  content,
  motorOutputs,
  onPendingChange,
}: {
  stateRef: RefObject<FlightState>;
  state: FlightState;
  trail: Vector3Tuple[];
  cameraMode: FlightCameraMode;
  content: FlightTrainingContent;
  motorOutputs: readonly number[];
  onPendingChange: (delta: 1 | -1) => void;
}) {
  return (
    <>
      <Sky
        distance={450000}
        sunPosition={[42, 26, 30]}
        inclination={0.48}
        azimuth={0.22}
        turbidity={4.2}
        rayleigh={1.15}
        mieCoefficient={0.004}
        mieDirectionalG={0.8}
      />
      <StudioEnvironment preset="outdoor" />
      <ambientLight intensity={0.34} />
      <hemisphereLight args={['#dff2fa', '#354f34', 0.95]} />
      <directionalLight
        position={[11, 16, 9]}
        intensity={2.45}
        color="#fff6e6"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-camera-far={65}
      />
      <Suspense fallback={<SceneSuspenseFallback onPendingChange={onPendingChange} />}>
        <FlightExamField />
      </Suspense>
      <FlightTrainingMarkers content={content} />
      <AltitudeReference
        aircraftPosition={state.position}
        targetAltitude={content.training.targetAltitude}
        cameraMode={cameraMode}
      />
      {trail.length >= 2 ? (
        <Line
          points={trail}
          color="#f5cf54"
          lineWidth={2.2}
          transparent
          opacity={0.9}
          raycast={() => null}
        />
      ) : null}
      <Suspense fallback={<SceneSuspenseFallback onPendingChange={onPendingChange} />}>
        <FlightDroneModel stateRef={stateRef} motorOutputs={motorOutputs} />
      </Suspense>
      <CameraRig stateRef={stateRef} mode={cameraMode} />
    </>
  );
}

class SceneErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function supportsWebGL() {
  if (typeof window === 'undefined' || !window.WebGLRenderingContext) return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}

interface FlightScene3DProps {
  stateRef: RefObject<FlightState>;
  state: FlightState;
  trail: Vector3Tuple[];
  cameraMode: FlightCameraMode;
  content: FlightTrainingContent;
  motorOutputs: readonly number[];
}

export function FlightScene3D({
  stateRef,
  state,
  trail,
  cameraMode,
  content,
  motorOutputs,
}: FlightScene3DProps) {
  const webgl = useMemo(supportsWebGL, []);
  const { loading: sceneLoading, onPendingChange } = useSceneLoading();
  const unavailable = <SceneUnavailable>真实三维考场暂不可用</SceneUnavailable>;
  if (!webgl) return unavailable;

  return (
    <SceneErrorBoundary fallback={unavailable}>
      <Shell aria-label="无人机实操考试场三维视图">
        <Canvas
          camera={{ position: [5.8, 3.5, 7.2], fov: 46 }}
          dpr={[1, 1.75]}
          gl={{
            antialias: true,
            toneMapping: ACESFilmicToneMapping,
            toneMappingExposure: 1.04,
          }}
          shadows
        >
          <color attach="background" args={['#94bfd1']} />
          <fog attach="fog" args={['#b6d2dc', 28, 74]} />
          <FlightWorld
            stateRef={stateRef}
            state={state}
            trail={trail}
            cameraMode={cameraMode}
            content={content}
            motorOutputs={motorOutputs}
            onPendingChange={onPendingChange}
          />
        </Canvas>
        <SceneLoadingOverlay visible={sceneLoading} label="正在加载实操飞行考场" tone="dark" />
      </Shell>
    </SceneErrorBoundary>
  );
}

useGLTF.preload(EXAM_FIELD_URL);
