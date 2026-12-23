import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { RoomZoneId } from './roomZones';

interface VictorianCharacter3DProps {
  activeZone: RoomZoneId;
  clickTarget: { x: number; z: number; id: number } | null;
  characterPosRef: MutableRefObject<THREE.Vector3>;
  onUserManualMove?: () => void;
}

interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// Strict interior walkable bounds inside the 4 Victorian walls
const ROOM_BOUNDS = {
  minX: -2.95,
  maxX: 2.95,
  minZ: -2.85,
  maxZ: 3.18,
};

// Furniture collision footprints (with character radius padding ~0.30)
const FURNITURE_OBSTACLES: ObstacleBox[] = [
  // Floor-to-ceiling bookcase along left wall (x = -3.28, z = -1.45, width 2.9 -> z in [-2.9, 0.0])
  { minX: -3.65, maxX: -2.62, minZ: -3.15, maxZ: 0.25 },
  // Fireplace hearth slab (x = 0, z = -3.72)
  { minX: -1.32, maxX: 1.32, minZ: -3.95, maxZ: -2.72 },
  // Antique globe (x = -1.08, z = -3.22)
  { minX: -1.48, maxX: -0.7, minZ: -3.65, maxZ: -2.82 },
  // Gramophone & record credenza (x = -2.05, z = -3.38)
  { minX: -2.95, maxX: -1.15, minZ: -3.95, maxZ: -2.78 },
  // Letter console table (x = 1.92, z = -3.38)
  { minX: 1.15, maxX: 2.68, minZ: -3.95, maxZ: -2.8 },
  // Grandfather clock (x = 3.02, z = -3.38)
  { minX: 2.52, maxX: 3.65, minZ: -3.95, maxZ: -2.85 },
  // Holmes & Watson pair of armchairs + center tea table (x in [-1.4, 1.4], z in [-1.95, -0.7])
  { minX: -1.42, maxX: 1.38, minZ: -1.96, maxZ: -0.68 },
  // Antique pedestal desk & study chair near right window (x = 2.25, z = 0.35)
  { minX: 1.12, maxX: 3.55, minZ: -0.78, maxZ: 1.48 },
  // Dedicated Chemistry Table along right wall forward of desk (x = 3.16, z = 2.38)
  { minX: 2.52, maxX: 3.65, minZ: 1.48, maxZ: 3.35 },
  // Entrance corner: Coat Rack, Vintage Leather Trunk & Low Sideboard
  { minX: -3.65, maxX: -1.42, minZ: 2.08, maxZ: 3.95 },
];

// Curated standing spots beside each of the 7 zones (so character walks up nicely without blocking the camera)
const ZONE_STAND_POINTS: Record<
  RoomZoneId,
  { x: number; z: number; faceX: number; faceZ: number }
> = {
  overview: { x: 0.65, z: 1.05, faceX: 0.0, faceZ: -3.4 },
  bookshelf: { x: -2.18, z: -0.48, faceX: -3.3, faceZ: -1.45 },
  vinyl: { x: -2.42, z: -2.38, faceX: -2.05, faceZ: -3.38 },
  regulars: { x: -2.35, z: 2.28, faceX: -3.53, faceZ: 1.45 },
  queue: { x: 0.92, z: 1.42, faceX: 2.25, faceZ: 0.35 },
  mailbox: { x: 1.08, z: -2.48, faceX: 1.92, faceZ: -3.38 },
  notices: { x: 1.08, z: -2.48, faceX: 1.92, faceZ: -3.72 },
};

/**
 * Clamp a point inside room walls and slide cleanly out of furniture obstacles
 */
export function resolveWalkablePosition(x: number, z: number): [number, number] {
  let nx = THREE.MathUtils.clamp(x, ROOM_BOUNDS.minX, ROOM_BOUNDS.maxX);
  let nz = THREE.MathUtils.clamp(z, ROOM_BOUNDS.minZ, ROOM_BOUNDS.maxZ);

  for (let pass = 0; pass < 2; pass += 1) {
    for (const obs of FURNITURE_OBSTACLES) {
      if (nx > obs.minX && nx < obs.maxX && nz > obs.minZ && nz < obs.maxZ) {
        const dLeft = Math.abs(nx - obs.minX);
        const dRight = Math.abs(obs.maxX - nx);
        const dFront = Math.abs(nz - obs.minZ);
        const dBack = Math.abs(obs.maxZ - nz);
        const minD = Math.min(dLeft, dRight, dFront, dBack);

        if (minD === dLeft) nx = obs.minX;
        else if (minD === dRight) nx = obs.maxX;
        else if (minD === dFront) nz = obs.minZ;
        else nz = obs.maxZ;
      }
    }
    nx = THREE.MathUtils.clamp(nx, ROOM_BOUNDS.minX, ROOM_BOUNDS.maxX);
    nz = THREE.MathUtils.clamp(nz, ROOM_BOUNDS.minZ, ROOM_BOUNDS.maxZ);
  }

  return [nx, nz];
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

export function VictorianCharacter3D({
  activeZone,
  clickTarget,
  characterPosRef,
  onUserManualMove,
}: VictorianCharacter3DProps) {
  const { camera } = useThree();
  const activeZoneRef = useRef<RoomZoneId>(activeZone);
  const onUserManualMoveRef = useRef(onUserManualMove);
  activeZoneRef.current = activeZone;
  onUserManualMoveRef.current = onUserManualMove;

  // Articulated rig refs
  const rootRef = useRef<THREE.Group>(null);
  const bodyBounceRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const scarfTailRef = useRef<THREE.Mesh>(null);
  const markerRef = useRef<THREE.Mesh>(null);

  // Movement & animation state refs (zero React re-renders inside useFrame)
  const posRef = useRef(new THREE.Vector2(0.65, 1.05));
  const yawRef = useRef<number>(Math.PI);
  const targetPosRef = useRef<THREE.Vector2 | null>(null);
  const arrivalFaceAngleRef = useRef<number | null>(null);
  const walkPhaseRef = useRef<number>(0);
  const walkBlendRef = useRef<number>(0);
  const keysRef = useRef<Record<string, boolean>>({});
  const showMarkerRef = useRef<boolean>(false);
  const lastZoneRef = useRef<RoomZoneId>(activeZone);

  // Reusable vectors for camera-relative WASD
  const forwardVec = useMemo(() => new THREE.Vector3(), []);
  const rightVec = useMemo(() => new THREE.Vector3(), []);
  const moveVec = useMemo(() => new THREE.Vector3(), []);

  // Keyboard listener for WASD / Arrow Keys (ignored when typing in inputs/textareas)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      const code = e.code;
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        keysRef.current[code] = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    const onBlur = () => {
      keysRef.current = {};
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Trigger walk when user clicks a point on the floor
  useEffect(() => {
    if (!clickTarget) return;
    const [wx, wz] = resolveWalkablePosition(clickTarget.x, clickTarget.z);
    targetPosRef.current = new THREE.Vector2(wx, wz);
    arrivalFaceAngleRef.current = null;
    showMarkerRef.current = true;
  }, [clickTarget]);

  // Trigger walk toward the selected zone when activeZone changes via Menu or 3D click
  useEffect(() => {
    if (lastZoneRef.current === activeZone) return;
    lastZoneRef.current = activeZone;

    const spot = ZONE_STAND_POINTS[activeZone];
    if (!spot) return;
    const [wx, wz] = resolveWalkablePosition(spot.x, spot.z);
    targetPosRef.current = new THREE.Vector2(wx, wz);
    arrivalFaceAngleRef.current = Math.atan2(spot.faceX - wx, spot.faceZ - wz);
    showMarkerRef.current = false;
  }, [activeZone]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const keys = keysRef.current;

    // 1. Check WASD / Arrow keyboard movement (camera-relative on XZ plane)
    const forwardInput =
      (keys.KeyW || keys.ArrowUp ? 1 : 0) -
      (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const rightInput =
      (keys.KeyD || keys.ArrowRight ? 1 : 0) -
      (keys.KeyA || keys.ArrowLeft ? 1 : 0);

    let isMoving = false;
    const walkSpeed = 1.68;

    if (forwardInput !== 0 || rightInput !== 0) {
      // Manual WASD cancels auto-walk destination and re-enables Follow Camera if zoomed on a menu zone
      targetPosRef.current = null;
      arrivalFaceAngleRef.current = null;
      showMarkerRef.current = false;
      if (activeZoneRef.current !== 'overview') {
        lastZoneRef.current = 'overview';
        onUserManualMoveRef.current?.();
      }

      camera.getWorldDirection(forwardVec);
      forwardVec.y = 0;
      if (forwardVec.lengthSq() < 0.0001) forwardVec.set(0, 0, -1);
      forwardVec.normalize();

      rightVec.set(-forwardVec.z, 0, forwardVec.x).normalize();

      moveVec
        .set(0, 0, 0)
        .addScaledVector(forwardVec, forwardInput)
        .addScaledVector(rightVec, rightInput);

      if (moveVec.lengthSq() > 0.0001) {
        moveVec.normalize();
        const prevX = posRef.current.x;
        const prevZ = posRef.current.y;
        const [nextX, nextZ] = resolveWalkablePosition(
          prevX + moveVec.x * walkSpeed * delta,
          prevZ + moveVec.z * walkSpeed * delta
        );

        posRef.current.set(nextX, nextZ);

        const desiredYaw = Math.atan2(moveVec.x, moveVec.z);
        yawRef.current = lerpAngle(
          yawRef.current,
          desiredYaw,
          1 - Math.exp(-10 * delta)
        );

        const movedDist = Math.hypot(nextX - prevX, nextZ - prevZ);
        isMoving = movedDist > 0.0008;
      }
    } else if (targetPosRef.current) {
      // 2. Point-and-click or Zone menu auto-walk
      const dx = targetPosRef.current.x - posRef.current.x;
      const dz = targetPosRef.current.y - posRef.current.y;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.06) {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        const step = Math.min(dist, walkSpeed * delta);

        const prevX = posRef.current.x;
        const prevZ = posRef.current.y;
        const [nextX, nextZ] = resolveWalkablePosition(
          prevX + dirX * step,
          prevZ + dirZ * step
        );

        posRef.current.set(nextX, nextZ);

        const desiredYaw = Math.atan2(dirX, dirZ);
        yawRef.current = lerpAngle(
          yawRef.current,
          desiredYaw,
          1 - Math.exp(-9.5 * delta)
        );

        const actualStep = Math.hypot(nextX - prevX, nextZ - prevZ);
        if (actualStep < 0.0006 && dist > 0.12) {
          // Blocked directly against furniture — stop cleanly instead of walking in place
          targetPosRef.current = null;
          showMarkerRef.current = false;
          isMoving = false;
        } else {
          isMoving = true;
        }
      } else {
        // Arrived cleanly at target
        posRef.current.set(targetPosRef.current.x, targetPosRef.current.y);
        targetPosRef.current = null;
        showMarkerRef.current = false;
        isMoving = false;
      }
    } else if (arrivalFaceAngleRef.current !== null) {
      // Smoothly turn to face the zone object upon arrival
      yawRef.current = lerpAngle(
        yawRef.current,
        arrivalFaceAngleRef.current,
        1 - Math.exp(-5.5 * delta)
      );
    }

    // Apply world transform (standing cleanly on floor y = 0.01) & sync shared Follow Camera ref
    characterPosRef.current.set(posRef.current.x, 0.01, posRef.current.y);
    if (rootRef.current) {
      rootRef.current.position.set(posRef.current.x, 0.01, posRef.current.y);
      rootRef.current.rotation.y = yawRef.current;
    }

    // Update subtle brass floor destination ring when point-and-click walking
    if (markerRef.current) {
      if (showMarkerRef.current && targetPosRef.current) {
        markerRef.current.visible = true;
        markerRef.current.position.set(
          targetPosRef.current.x,
          0.032,
          targetPosRef.current.y
        );
        const pulse = 0.92 + Math.sin(t * 6.5) * 0.14;
        markerRef.current.scale.set(pulse, pulse, 1);
      } else {
        markerRef.current.visible = false;
      }
    }

    // 3. Blend smoothly between Idle and Walk procedural animations
    const targetBlend = isMoving ? 1 : 0;
    walkBlendRef.current = THREE.MathUtils.lerp(
      walkBlendRef.current,
      targetBlend,
      1 - Math.exp(-10 * delta)
    );
    const blend = walkBlendRef.current;

    if (blend > 0.01) {
      walkPhaseRef.current += delta * 8.4;
    }
    const phase = walkPhaseRef.current;
    const swing = Math.sin(phase) * blend;

    // Gentle Idle breathing + Walking vertical bob
    const idleBreath = Math.sin(t * 2.1);
    const walkBob = Math.abs(Math.sin(phase)) * 0.032 * blend;

    if (bodyBounceRef.current) {
      bodyBounceRef.current.position.y = walkBob;
      // Subtle forward lean while walking + tiny side sway
      bodyBounceRef.current.rotation.x = 0.055 * blend;
      bodyBounceRef.current.rotation.z = Math.sin(phase) * 0.024 * blend;
    }

    if (torsoRef.current) {
      const breathScale = 1 + idleBreath * 0.014 * (1 - blend * 0.6);
      torsoRef.current.scale.set(breathScale, 1 + idleBreath * 0.01, breathScale);
      torsoRef.current.position.y = 0.98 + idleBreath * 0.006 * (1 - blend);
    }

    // Articulated Hip Legs swinging opposite each other
    if (leftLegRef.current && rightLegRef.current) {
      leftLegRef.current.rotation.x = swing * 0.52;
      rightLegRef.current.rotation.x = -swing * 0.52;
    }

    // Articulated Shoulder Arms counter-swinging opposite legs + subtle idle relax
    if (leftArmRef.current && rightArmRef.current) {
      leftArmRef.current.rotation.x = -swing * 0.48;
      rightArmRef.current.rotation.x = swing * 0.48;
      leftArmRef.current.rotation.z = 0.08 + idleBreath * 0.014 * (1 - blend);
      rightArmRef.current.rotation.z = -0.08 - idleBreath * 0.014 * (1 - blend);
    }

    // Scarf tail gentle flutter when walking
    if (scarfTailRef.current) {
      scarfTailRef.current.rotation.x =
        0.14 + Math.sin(phase * 1.1) * 0.1 * blend + idleBreath * 0.015;
    }

    // Head subtle curious look-around in Idle, centered & steady while Walking
    if (headRef.current) {
      const idleLookY = Math.sin(t * 0.58) * 0.24 + Math.sin(t * 0.23) * 0.08;
      const idleTiltZ = Math.sin(t * 0.42) * 0.04;
      const idleNodX = Math.sin(t * 0.85) * 0.03;

      headRef.current.rotation.y = idleLookY * (1 - blend * 0.85);
      headRef.current.rotation.z = idleTiltZ * (1 - blend);
      headRef.current.rotation.x = idleNodX * (1 - blend) - 0.03 * blend;
    }
  });

  return (
    <>
      {/* Subtle Pulsing Brass Destination Ring on Floor when Point-and-Click Walking */}
      <mesh
        ref={markerRef}
        visible={false}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.032, 0]}
      >
        <ringGeometry args={[0.14, 0.2, 28]} />
        <meshBasicMaterial
          color="#D8B36A"
          transparent
          opacity={0.72}
          depthWrite={false}
        />
      </mesh>

      {/* Stylized Victorian 221B Character Root (standing cleanly on y = 0.01) */}
      <group ref={rootRef} position={[0.65, 0.01, 1.05]} rotation={[0, Math.PI, 0]}>
        <group ref={bodyBounceRef}>
          {/* === ARTICULATED LEGS & VICTORIAN BOOTS (Hip Pivot at y = 0.66) === */}
          {/* Left Leg */}
          <group ref={leftLegRef} position={[-0.095, 0.66, 0]}>
            {/* Tailored Dark Charcoal-Brown Trouser Leg */}
            <mesh position={[0, -0.27, 0]} castShadow receiveShadow>
              <capsuleGeometry args={[0.058, 0.4, 8, 14]} />
              <meshStandardMaterial color="#27211D" roughness={0.88} metalness={0.04} />
            </mesh>
            {/* Victorian Leather Ankle Boot */}
            <mesh position={[0, -0.57, 0.015]} castShadow receiveShadow>
              <cylinderGeometry args={[0.056, 0.062, 0.14, 12]} />
              <meshStandardMaterial color="#1F1510" roughness={0.54} metalness={0.08} />
            </mesh>
            <mesh position={[0, -0.625, 0.055]} castShadow receiveShadow>
              <boxGeometry args={[0.105, 0.065, 0.175]} />
              <meshStandardMaterial color="#1D130E" roughness={0.5} metalness={0.08} />
            </mesh>
          </group>

          {/* Right Leg */}
          <group ref={rightLegRef} position={[0.095, 0.66, 0]}>
            <mesh position={[0, -0.27, 0]} castShadow receiveShadow>
              <capsuleGeometry args={[0.058, 0.4, 8, 14]} />
              <meshStandardMaterial color="#27211D" roughness={0.88} metalness={0.04} />
            </mesh>
            <mesh position={[0, -0.57, 0.015]} castShadow receiveShadow>
              <cylinderGeometry args={[0.056, 0.062, 0.14, 12]} />
              <meshStandardMaterial color="#1F1510" roughness={0.54} metalness={0.08} />
            </mesh>
            <mesh position={[0, -0.625, 0.055]} castShadow receiveShadow>
              <boxGeometry args={[0.105, 0.065, 0.175]} />
              <meshStandardMaterial color="#1D130E" roughness={0.5} metalness={0.08} />
            </mesh>
          </group>

          {/* === TORSO, LONG TRENCH COAT, INVERNESS CAPE & BURGUNDY SCARF === */}
          <group ref={torsoRef} position={[0, 0.98, 0]}>
            {/* Long Flared Victorian Saddle-Brown Trench Coat Body */}
            <mesh position={[0, -0.1, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.155, 0.275, 0.84, 18]} />
              <meshStandardMaterial color="#6A482F" roughness={0.86} metalness={0.03} />
            </mesh>

            {/* Upper Chest & Tailored Coat Collar */}
            <mesh position={[0, 0.21, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.148, 0.175, 0.28, 18]} />
              <meshStandardMaterial color="#6F4C32" roughness={0.85} metalness={0.03} />
            </mesh>

            {/* Iconic Sherlock Inverness Shoulder Capelet */}
            <mesh position={[0, 0.24, -0.01]} castShadow receiveShadow>
              <cylinderGeometry args={[0.155, 0.255, 0.25, 18]} />
              <meshStandardMaterial color="#583B26" roughness={0.88} metalness={0.03} />
            </mesh>

            {/* Dark Leather Waist Belt + Small Brass Buckle */}
            <mesh position={[0, 0.01, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.184, 0.188, 0.052, 18]} />
              <meshStandardMaterial color="#2C1C13" roughness={0.62} metalness={0.08} />
            </mesh>
            <mesh position={[0, 0.01, 0.188]} castShadow>
              <boxGeometry args={[0.055, 0.048, 0.016]} />
              <meshStandardMaterial color="#C8A25A" roughness={0.34} metalness={0.82} />
            </mesh>

            {/* Double-Breasted Antique Brass Coat Buttons */}
            {[
              [-0.052, 0.12],
              [0.052, 0.12],
              [-0.055, -0.11],
              [0.055, -0.11],
            ].map(([bx, by], i) => (
              <mesh key={i} position={[bx, by, 0.172]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 0.01, 10]} />
                <meshStandardMaterial color="#C6A058" roughness={0.35} metalness={0.8} />
              </mesh>
            ))}

            {/* Burgundy Wool Scarf Wrapped Around Neck + Draped Front Tail */}
            <mesh position={[0, 0.34, 0.01]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
              <torusGeometry args={[0.115, 0.042, 12, 22]} />
              <meshStandardMaterial color="#6D1E28" roughness={0.92} metalness={0.02} />
            </mesh>
            <mesh
              ref={scarfTailRef}
              position={[0.055, 0.17, 0.155]}
              rotation={[0.14, 0.08, -0.06]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.082, 0.28, 0.028]} />
              <meshStandardMaterial color="#6D1E28" roughness={0.92} metalness={0.02} />
            </mesh>
          </group>

          {/* === ARTICULATED ARMS (Shoulder Pivots at y = 1.24) === */}
          {/* Left Arm */}
          <group ref={leftArmRef} position={[-0.225, 1.24, 0]}>
            <mesh position={[0, -0.22, 0]} castShadow receiveShadow>
              <capsuleGeometry args={[0.052, 0.34, 8, 12]} />
              <meshStandardMaterial color="#65442D" roughness={0.86} metalness={0.03} />
            </mesh>
            {/* Dark Coat Cuff */}
            <mesh position={[0, -0.41, 0]} castShadow>
              <cylinderGeometry args={[0.054, 0.052, 0.05, 12]} />
              <meshStandardMaterial color="#4A3120" roughness={0.82} />
            </mesh>
            {/* Stylized Hand */}
            <mesh position={[0, -0.47, 0.01]} castShadow receiveShadow>
              <sphereGeometry args={[0.044, 12, 12]} />
              <meshStandardMaterial color="#E5C8AC" roughness={0.78} />
            </mesh>
          </group>

          {/* Right Arm */}
          <group ref={rightArmRef} position={[0.225, 1.24, 0]}>
            <mesh position={[0, -0.22, 0]} castShadow receiveShadow>
              <capsuleGeometry args={[0.052, 0.34, 8, 12]} />
              <meshStandardMaterial color="#65442D" roughness={0.86} metalness={0.03} />
            </mesh>
            <mesh position={[0, -0.41, 0]} castShadow>
              <cylinderGeometry args={[0.054, 0.052, 0.05, 12]} />
              <meshStandardMaterial color="#4A3120" roughness={0.82} />
            </mesh>
            <mesh position={[0, -0.47, 0.01]} castShadow receiveShadow>
              <sphereGeometry args={[0.044, 12, 12]} />
              <meshStandardMaterial color="#E5C8AC" roughness={0.78} />
            </mesh>
          </group>

          {/* === HEAD, HAIR & VICTORIAN DEERSTALKER HAT (Neck Pivot at y = 1.36) === */}
          <group ref={headRef} position={[0, 1.36, 0]}>
            {/* Neck */}
            <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.052, 0.058, 0.09, 12]} />
              <meshStandardMaterial color="#DFC0A3" roughness={0.8} />
            </mesh>

            {/* Stylized Soft-Sculpted Head */}
            <mesh position={[0, 0.145, 0.01]} castShadow receiveShadow>
              <sphereGeometry args={[0.132, 20, 18]} />
              <meshStandardMaterial color="#E8CCB0" roughness={0.76} />
            </mesh>

            {/* Minimal Expressive Eyes */}
            {[-0.044, 0.044].map((ex, i) => (
              <mesh key={i} position={[ex, 0.15, 0.128]}>
                <sphereGeometry args={[0.012, 10, 10]} />
                <meshStandardMaterial color="#1E1712" roughness={0.3} />
              </mesh>
            ))}

            {/* Sculpted Dark-Brown Hair Framing Back & Temples */}
            <mesh position={[0, 0.155, -0.028]} castShadow receiveShadow>
              <sphereGeometry args={[0.135, 16, 14]} />
              <meshStandardMaterial color="#2A1E17" roughness={0.88} />
            </mesh>
            <mesh position={[0, 0.085, -0.085]} castShadow receiveShadow>
              <boxGeometry args={[0.16, 0.11, 0.08]} />
              <meshStandardMaterial color="#2A1E17" roughness={0.88} />
            </mesh>

            {/* Classic Sherlock Deerstalker Cap */}
            <group position={[0, 0.23, 0.005]} rotation={[-0.06, 0, 0]}>
              {/* Tweed Crown Dome */}
              <mesh castShadow receiveShadow>
                <sphereGeometry args={[0.142, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
                <meshStandardMaterial color="#5A4837" roughness={0.9} metalness={0.02} />
              </mesh>
              {/* Crown Seam Band */}
              <mesh position={[0, 0.008, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.14, 0.012, 8, 22]} />
                <meshStandardMaterial color="#3F3124" roughness={0.88} />
              </mesh>
              {/* Front & Rear Curved Deerstalker Visor Brims */}
              <mesh position={[0, 0.005, 0.14]} rotation={[0.18, 0, 0]} scale={[1.15, 0.18, 0.92]} castShadow>
                <cylinderGeometry args={[0.095, 0.11, 0.05, 16]} />
                <meshStandardMaterial color="#4B3B2C" roughness={0.88} />
              </mesh>
              <mesh position={[0, 0.008, -0.14]} rotation={[-0.18, 0, 0]} scale={[1.1, 0.18, 0.85]} castShadow>
                <cylinderGeometry args={[0.09, 0.105, 0.05, 16]} />
                <meshStandardMaterial color="#4B3B2C" roughness={0.88} />
              </mesh>
              {/* Upturned Tied Ear-Flaps + Small Top Ribbon Tie */}
              {[-0.12, 0.12].map((fx, i) => (
                <mesh
                  key={i}
                  position={[fx, 0.068, 0]}
                  rotation={[0, 0, i === 0 ? -0.45 : 0.45]}
                  castShadow
                >
                  <boxGeometry args={[0.024, 0.11, 0.095]} />
                  <meshStandardMaterial color="#524131" roughness={0.9} />
                </mesh>
              ))}
              <mesh position={[0, 0.146, 0]} castShadow>
                <sphereGeometry args={[0.018, 10, 10]} />
                <meshStandardMaterial color="#33261B" roughness={0.85} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </>
  );
}
