import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from 'three';
import {
  SceneLoadingOverlay,
  SceneSuspenseFallback,
} from '@/components/3d/SceneLoadingOverlay';
import { useSceneLoading } from '@/components/3d/useSceneLoading';
import { StudioEnvironment } from '@/components/3d/StudioEnvironment';
import {
  ARENA_GLB_URL,
  ARENA_HALF_L,
  ARENA_HALF_W,
  BALL_RADIUS,
  BLUE_BALL_GLB_URL,
  BLUE_GOAL_CENTER,
  GOAL_CENTER_Y,
  GOAL_INNER_RADIUS,
  GOAL_Z_OFFSET,
  RED_BALL_GLB_URL,
  RED_GOAL_CENTER,
} from './params';
import type { SoccerCameraMode, SoccerDrone, SoccerState } from './types';

function supportsWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return false;
  let ctx: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  try {
    const canvas = document.createElement('canvas');
    ctx = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    return Boolean(ctx);
  } catch {
    return false;
  } finally {
    ctx?.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

class SoccerErrorBoundary extends Component<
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

const FallbackView = (
  <div
    role="img"
    aria-label="无人机足球三维赛场暂不可用"
    style={{
      display: 'grid',
      placeItems: 'center',
      width: '100%',
      height: '100%',
      background: '#060b13',
      color: '#cbd5e1',
      fontSize: 14,
      padding: 24,
      textAlign: 'center',
    }}
  >
    三维赛场渲染暂不可用，请使用下方键盘或虚拟控制器继续模拟。
  </div>
);

interface ArenaHandles {
  goalRedMat: MeshStandardMaterial | null;
  goalBlueMat: MeshStandardMaterial | null;
  centerLineMat: MeshStandardMaterial | null;
  nets: Partial<Record<'west' | 'east' | 'south' | 'north' | 'top', MeshStandardMaterial[]>>;
}

function ArenaMesh({ stateRef }: { stateRef: RefObject<SoccerState> }) {
  const { scene } = useGLTF(ARENA_GLB_URL);
  const { cloned, handles } = useMemo(() => {
    const instance = scene.clone(true);
    const h: ArenaHandles = {
      goalRedMat: null,
      goalBlueMat: null,
      centerLineMat: null,
      nets: {},
    };

    instance.traverse((obj) => {
      if (!(obj instanceof Mesh)) return;
      obj.receiveShadow = true;
      // Clone materials we mutate at runtime so cached GLTF stays clean
      if (obj.name.startsWith('Goal_LED_Red')) {
        const m = (obj.material as MeshStandardMaterial).clone();
        obj.material = m;
        h.goalRedMat = m;
      } else if (obj.name.startsWith('Goal_LED_Blue')) {
        const m = (obj.material as MeshStandardMaterial).clone();
        obj.material = m;
        h.goalBlueMat = m;
      } else if (obj.name.startsWith('Center_LED_Line')) {
        const m = (obj.material as MeshStandardMaterial).clone();
        obj.material = m;
        h.centerLineMat = m;
      } else if (obj.name.startsWith('Skyfence_Net_')) {
        const m = (obj.material as MeshStandardMaterial).clone();
        m.transparent = true;
        m.depthWrite = false;
        m.side = DoubleSide;
        obj.material = m;
        obj.renderOrder = 2;
        const lower = obj.name.toLowerCase();
        const key = lower.includes('west')
          ? 'west'
          : lower.includes('east')
            ? 'east'
            : lower.includes('north')
              ? 'north'
              : lower.includes('south')
                ? 'south'
                : 'top';
        (h.nets[key] ??= []).push(m);
      }
    });
    return { cloned: instance, handles: h };
  }, [scene]);

  useFrame(({ camera, clock }) => {
    const st = stateRef.current;
    const t = clock.getElapsedTime();

    // Fade whichever outer netting wall sits between the camera and the court interior
    const setNetOpacity = (key: keyof ArenaHandles['nets'], value: number) => {
      const list = handles.nets[key];
      if (!list) return;
      for (const m of list) m.opacity = value;
    };
    setNetOpacity('west', camera.position.x < -ARENA_HALF_W + 0.6 ? 0.06 : 0.72);
    setNetOpacity('east', camera.position.x > ARENA_HALF_W - 0.6 ? 0.06 : 0.72);
    setNetOpacity('north', camera.position.z < -ARENA_HALF_L + 0.6 ? 0.06 : 0.72);
    setNetOpacity('south', camera.position.z > ARENA_HALF_L - 0.6 ? 0.06 : 0.72);
    setNetOpacity('top', camera.position.y > 4.1 ? 0.05 : 0.55);

    if (!st) return;

    // Pulse goal LEDs on scoring / foul
    if (handles.goalRedMat) {
      if (st.goalFlash && st.goalFlash.team === 'red') {
        const flash = 0.5 + 0.5 * Math.sin(t * 28);
        const isGoal = st.goalFlash.kind === 'goal';
        handles.goalRedMat.emissive.set(isGoal ? '#10b981' : '#f59e0b');
        handles.goalRedMat.emissiveIntensity = 2.8 + flash * 3.0;
      } else {
        handles.goalRedMat.emissive.set('#ff1433');
        handles.goalRedMat.emissiveIntensity = 2.2;
      }
    }
    if (handles.goalBlueMat) {
      if (st.goalFlash && st.goalFlash.team === 'blue') {
        const flash = 0.5 + 0.5 * Math.sin(t * 28);
        const isGoal = st.goalFlash.kind === 'goal';
        handles.goalBlueMat.emissive.set(isGoal ? '#10b981' : '#f59e0b');
        handles.goalBlueMat.emissiveIntensity = 2.8 + flash * 3.0;
      } else {
        handles.goalBlueMat.emissive.set('#0a84ff');
        handles.goalBlueMat.emissiveIntensity = 2.2;
      }
    }

    // Center offside line pulses amber when either team must clear offside
    if (handles.centerLineMat) {
      if (st.blue.offside || st.red.offside) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 9);
        handles.centerLineMat.emissive.set('#f59e0b');
        handles.centerLineMat.emissiveIntensity = 1.6 + pulse * 1.8;
      } else {
        handles.centerLineMat.emissive.set('#22d3ee');
        handles.centerLineMat.emissiveIntensity = 1.8;
      }
    }
  });

  return <primitive object={cloned} />;
}

function SoccerDroneActor({
  droneId,
  initialTeam,
  initialRole,
  stateRef,
  cameraMode,
}: {
  droneId: string;
  initialTeam: 'blue' | 'red';
  initialRole: SoccerDrone['role'];
  stateRef: RefObject<SoccerState>;
  cameraMode: SoccerCameraMode;
}) {
  const url = initialTeam === 'blue' ? BLUE_BALL_GLB_URL : RED_BALL_GLB_URL;
  const { scene } = useGLTF(url);
  const rootRef = useRef<Group>(null);
  const bodyRef = useRef<Group>(null);
  const ribbonRef = useRef<Mesh>(null);
  const dropDiscRef = useRef<Mesh>(null);
  const playerHaloRef = useRef<Mesh>(null);

  const { cloned, props } = useMemo(() => {
    const instance = scene.clone(true);
    const propObjs: Object3D[] = [];
    instance.traverse((obj) => {
      if (/^Prop_/i.test(obj.name)) {
        propObjs.push(obj);
      }
      if (obj instanceof Mesh) {
        obj.castShadow = true;
      }
    });
    return { cloned: instance, props: propObjs };
  }, [scene]);

  useFrame(({ clock }, delta) => {
    const st = stateRef.current;
    const grp = rootRef.current;
    const body = bodyRef.current;
    if (!st || !grp || !body) return;
    const drone = st.drones.find((d) => d.id === droneId);
    if (!drone || !drone.active) {
      grp.visible = false;
      return;
    }

    // Hide player's own cage shell in FPV camera so view is crystal clear
    grp.visible = !(drone.isPlayer && cameraMode === 'fpv');
    grp.position.set(drone.position.x, drone.position.y, drone.position.z);
    body.rotation.set(drone.pitch, drone.heading, drone.roll, 'YXZ');

    // Spin 4 racing 3-blade propellers counter-rotating
    const airborne = drone.position.y > 0.23 || st.phase === 'playing' || st.phase === 'penalty_live';
    const spinRate = airborne ? Math.min(delta, 0.05) * 44 : Math.min(delta, 0.05) * 8;
    props.forEach((p, idx) => {
      p.rotation.y += idx % 2 === 0 ? spinRate : -spinRate;
    });

    // Flutter official Striker identification pennant ribbon!
    if (ribbonRef.current) {
      const t = clock.getElapsedTime();
      const speed = Math.hypot(drone.velocity.x, drone.velocity.z);
      ribbonRef.current.rotation.y = Math.sin(t * (7 + speed * 1.4)) * 0.28;
      ribbonRef.current.rotation.x = Math.min(0.6, speed * 0.08) + Math.sin(t * 11) * 0.08;
    }

    // Ground drop shadow disc directly under drone for instant 3D depth perception
    if (dropDiscRef.current) {
      dropDiscRef.current.position.set(0, -drone.position.y + 0.015, 0);
      const scale = Math.max(0.55, 1.0 - (drone.position.y - 0.2) * 0.08);
      dropDiscRef.current.scale.set(scale, scale, 1);
    }

    if (playerHaloRef.current) {
      playerHaloRef.current.visible = drone.isPlayer;
      const pulse = 1 + 0.08 * Math.sin(clock.getElapsedTime() * 6);
      playerHaloRef.current.scale.set(pulse, pulse, 1);
    }
  });

  const isStriker = initialRole === 'striker';
  const isKeeper = initialRole === 'keeper';
  const teamColor = initialTeam === 'blue' ? '#38bdf8' : '#fb7185';

  return (
    <group ref={rootRef}>
      <group ref={bodyRef}>
        <primitive object={cloned} />

        {/* Official FIDA Striker Identification Halo & Trailing Ribbon Pennant */}
        {isStriker ? (
          <group>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, BALL_RADIUS + 0.045, 0]}>
              <torusGeometry args={[0.14, 0.014, 10, 28]} />
              <meshBasicMaterial color="#fbbf24" />
            </mesh>
            <mesh ref={ribbonRef} position={[0, -BALL_RADIUS - 0.09, 0.04]}>
              <planeGeometry args={[0.065, 0.24]} />
              <meshBasicMaterial color="#fbbf24" side={DoubleSide} />
            </mesh>
          </group>
        ) : null}

        {/* Keeper Shield Accent Ring */}
        {isKeeper ? (
          <mesh rotation={[0, 0, 0]} position={[0, 0, 0]}>
            <torusGeometry args={[BALL_RADIUS + 0.032, 0.01, 8, 28]} />
            <meshBasicMaterial color={teamColor} transparent opacity={0.75} />
          </mesh>
        ) : null}
      </group>

      {/* Player indicator ring right under drone */}
      <mesh ref={playerHaloRef} rotation={[Math.PI / 2, 0, 0]} position={[0, -BALL_RADIUS - 0.02, 0]} visible={false}>
        <ringGeometry args={[0.25, 0.30, 32]} />
        <meshBasicMaterial color="#22d3ee" side={DoubleSide} transparent opacity={0.85} />
      </mesh>

      {/* Diegetic vertical drop-shadow disc directly on court floor for crisp height cue */}
      <mesh ref={dropDiscRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[BALL_RADIUS * 1.05, 20]} />
        <meshBasicMaterial
          color={isStriker ? '#fbbf24' : teamColor}
          transparent
          opacity={isStriker ? 0.38 : 0.22}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function OffsideAndGoalVisuals({ stateRef }: { stateRef: RefObject<SoccerState> }) {
  const blueOffsideRef = useRef<Mesh>(null);
  const redOffsideRef = useRef<Mesh>(null);
  const shockwaveRef = useRef<Mesh>(null);
  const sightlineRef = useRef<Group>(null);
  const guideRingRef = useRef<Mesh>(null);

  useFrame(({ clock }) => {
    const st = stateRef.current;
    if (!st) return;
    const t = clock.getElapsedTime();
    const pulse = 0.5 + 0.5 * Math.sin(t * 7);

    // Highlight attacking half in amber when Blue must retreat behind z = 0!
    if (blueOffsideRef.current) {
      blueOffsideRef.current.visible = st.blue.offside && st.phase === 'playing';
      (blueOffsideRef.current.material as MeshBasicMaterial).opacity = 0.08 + pulse * 0.1;
    }
    if (redOffsideRef.current) {
      redOffsideRef.current.visible = st.red.offside && st.phase === 'playing';
      (redOffsideRef.current.material as MeshBasicMaterial).opacity = 0.08 + pulse * 0.1;
    }

    // Expanding shockwave ring burst out of goal on valid GOAL / FOUL
    if (shockwaveRef.current) {
      if (st.goalFlash && st.goalFlash.remaining > 0) {
        shockwaveRef.current.visible = true;
        const progress = 1 - st.goalFlash.remaining / 1.6;
        const g = st.goalFlash.team === 'blue' ? BLUE_GOAL_CENTER : RED_GOAL_CENTER;
        shockwaveRef.current.position.set(g.x, g.y, g.z);
        const s = 1 + progress * 4.2;
        shockwaveRef.current.scale.set(s, s, 1);
        const mat = shockwaveRef.current.material as MeshBasicMaterial;
        mat.color.set(st.goalFlash.kind === 'goal' ? '#10b981' : '#f59e0b');
        mat.opacity = Math.max(0, (1 - progress) * 0.85);
      } else {
        shockwaveRef.current.visible = false;
      }
    }

    // Subtle 2.20m goal-height reticle floating in front of opponent hoop while attacking
    if (sightlineRef.current && guideRingRef.current) {
      const player = st.drones.find((d) => d.isPlayer && d.active);
      const showGuide =
        Boolean(player) &&
        (st.phase === 'playing' || st.phase === 'penalty_live') &&
        player?.role === 'striker';
      sightlineRef.current.visible = showGuide;
      if (showGuide && player) {
        const targetZ = st.blue.offside ? 0.8 : -GOAL_Z_OFFSET;
        guideRingRef.current.position.set(0, GOAL_CENTER_Y, targetZ);
        const mat = guideRingRef.current.material as MeshBasicMaterial;
        mat.color.set(st.blue.offside ? '#f59e0b' : '#22d3ee');
        const s = 1 + 0.08 * Math.sin(t * 6);
        guideRingRef.current.scale.set(s, s, 1);
      }
    }
  });

  return (
    <>
      <mesh ref={blueOffsideRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, -ARENA_HALF_L / 2]} visible={false}>
        <planeGeometry args={[ARENA_HALF_W * 2 - 0.16, ARENA_HALF_L - 0.12]} />
        <meshBasicMaterial color="#f59e0b" transparent opacity={0.14} depthWrite={false} />
      </mesh>
      <mesh ref={redOffsideRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, ARENA_HALF_L / 2]} visible={false}>
        <planeGeometry args={[ARENA_HALF_W * 2 - 0.16, ARENA_HALF_L - 0.12]} />
        <meshBasicMaterial color="#f43f5e" transparent opacity={0.1} depthWrite={false} />
      </mesh>

      <mesh ref={shockwaveRef} visible={false}>
        <torusGeometry args={[GOAL_INNER_RADIUS + 0.12, 0.035, 10, 48]} />
        <meshBasicMaterial
          color="#10b981"
          transparent
          opacity={0.8}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      <group ref={sightlineRef} visible={false}>
        <mesh ref={guideRingRef}>
          <ringGeometry args={[GOAL_INNER_RADIUS - 0.02, GOAL_INNER_RADIUS + 0.015, 48]} />
          <meshBasicMaterial color="#22d3ee" side={DoubleSide} transparent opacity={0.48} depthWrite={false} />
        </mesh>
      </group>
    </>
  );
}

function SoccerCameraRig({
  stateRef,
  cameraMode,
}: {
  stateRef: RefObject<SoccerState>;
  cameraMode: SoccerCameraMode;
}) {
  const desiredPos = useMemo(() => new Vector3(), []);
  const desiredLook = useMemo(() => new Vector3(), []);
  const currentLook = useRef(new Vector3(0, 2.0, -3.5));

  useFrame(({ camera, clock }, delta) => {
    const st = stateRef.current;
    if (!st) return;
    const t = clock.getElapsedTime();
    const player =
      st.drones.find((d) => d.isPlayer && d.active) ??
      st.drones.find((d) => d.team === 'blue' && d.role === 'striker') ??
      st.drones[0];

    if (st.phase === 'briefing') {
      // Dramatic slow orbit framing the full 16m arena & suspended goals
      desiredPos.set(Math.sin(t * 0.18) * 8.6, 4.9, Math.cos(t * 0.18) * 11.4);
      desiredLook.set(0, 1.9, 0);
    } else if (cameraMode === 'broadcast') {
      const focusZ = player ? player.position.z * 0.35 : 0;
      desiredPos.set(-8.6, 4.6, focusZ + 2.8);
      desiredLook.set(0, 2.0, focusZ - 0.8);
    } else if (cameraMode === 'tactical') {
      desiredPos.set(0, 13.8, 0.25);
      desiredLook.set(0, 0, 0);
    } else if (cameraMode === 'fpv' && player) {
      const fx = -Math.sin(player.heading);
      const fz = -Math.cos(player.heading);
      desiredPos.set(player.position.x + fx * 0.08, player.position.y + 0.04, player.position.z + fz * 0.08);
      desiredLook.set(player.position.x + fx * 5.0, player.position.y, player.position.z + fz * 5.0);
    } else if (player) {
      // Default CHASE camera: slightly behind & above player, always keeping heading + opponent goal framed cleanly
      const bx = Math.sin(player.heading);
      const bz = Math.cos(player.heading);
      const dist = 3.25;
      const height = 1.05;
      desiredPos.set(
        Math.max(-ARENA_HALF_W + 0.35, Math.min(ARENA_HALF_W - 0.35, player.position.x + bx * dist)),
        Math.max(0.55, Math.min(4.15, player.position.y + height)),
        Math.max(-ARENA_HALF_L + 0.35, Math.min(ARENA_HALF_L - 0.35, player.position.z + bz * dist))
      );
      desiredLook.set(
        player.position.x - bx * 2.4,
        Math.max(1.2, Math.min(3.2, player.position.y + 0.05)),
        player.position.z - bz * 2.4
      );
    }

    const alpha = cameraMode === 'fpv' ? 1 - Math.exp(-22 * delta) : 1 - Math.exp(-6.5 * delta);
    camera.position.lerp(desiredPos, alpha);
    currentLook.current.lerp(desiredLook, alpha);
    camera.lookAt(currentLook.current);
  });

  return null;
}

function SoccerWorld({
  state,
  stateRef,
  cameraMode,
  onPendingChange,
}: {
  state: SoccerState;
  stateRef: RefObject<SoccerState>;
  cameraMode: SoccerCameraMode;
  onPendingChange: (delta: 1 | -1) => void;
}) {
  return (
    <>
      <color attach="background" args={['#060b14']} />
      <fog attach="fog" args={['#060b14', 22, 48]} />
      <ambientLight intensity={0.72} color="#dcebff" />
      <directionalLight position={[-6, 12, 8]} intensity={1.65} color="#f1f7ff" castShadow />
      <pointLight position={[0, 3.8, -6.0]} intensity={14} distance={14} color="#ff4d6d" />
      <pointLight position={[0, 3.8, 6.0]} intensity={14} distance={14} color="#38bdf8" />
      <pointLight position={[0, 4.1, 0]} intensity={12} distance={16} color="#e2f2ff" />
      <StudioEnvironment preset="studio" />

      <Suspense fallback={<SceneSuspenseFallback onPendingChange={onPendingChange} />}>
        <ArenaMesh stateRef={stateRef} />
        {state.drones.map((drone) => (
          <SoccerDroneActor
            key={drone.id}
            droneId={drone.id}
            initialTeam={drone.team}
            initialRole={drone.role}
            stateRef={stateRef}
            cameraMode={cameraMode}
          />
        ))}
      </Suspense>

      <OffsideAndGoalVisuals stateRef={stateRef} />
      <SoccerCameraRig stateRef={stateRef} cameraMode={cameraMode} />
      <OrbitControls enablePan={false} enableZoom={false} enableRotate={false} />
    </>
  );
}

export function SoccerScene3D({
  state,
  stateRef,
  cameraMode,
}: {
  state: SoccerState;
  stateRef: RefObject<SoccerState>;
  cameraMode: SoccerCameraMode;
}) {
  const { loading: sceneLoading, onPendingChange } = useSceneLoading();
  const webglAvailable = useMemo(supportsWebGL, []);
  useEffect(() => {
    useGLTF.preload(ARENA_GLB_URL);
    useGLTF.preload(BLUE_BALL_GLB_URL);
    useGLTF.preload(RED_BALL_GLB_URL);
  }, []);

  if (!webglAvailable) return FallbackView;

  return (
    <SoccerErrorBoundary fallback={FallbackView}>
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        <Canvas
          shadows
          dpr={[1, 1.5]}
          gl={{ antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.12 }}
          camera={{ position: [-7.5, 4.6, 10.2], fov: 48, near: 0.1, far: 100 }}
        >
          <SoccerWorld
            state={state}
            stateRef={stateRef}
            cameraMode={cameraMode}
            onPendingChange={onPendingChange}
          />
        </Canvas>
        <SceneLoadingOverlay visible={sceneLoading} label="正在加载无人机足球赛场" tone="dark" />
      </div>
    </SoccerErrorBoundary>
  );
}
