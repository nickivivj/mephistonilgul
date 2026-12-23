import {
  Component,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Html,
  Lightformer,
  OrbitControls,
  RoundedBox,
  Sparkles,
} from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { Book, CharacterOC, MusicRecord, NoteDocument } from '../../types/library';
import { formatReadingTime } from '../../utils/format';
import {
  getBookDimensions,
  getBookSpineTexture,
  getPageEdgeTexture,
} from '../library/textures';
import {
  getAntiqueGlobeTexture,
  getDamaskWallpaperTextures,
  getEngravedBrassPlaqueTexture,
  getEntranceRunnerRugTexture,
  getGrandfatherClockDialTexture,
  getHerringboneFloorTextures,
  getLeatherJournalTexture,
  getLeatherTextures,
  getLondonNightSkyTexture,
  getLondonOilPaintingTexture,
  getMarbleTextures,
  getPersianRugTexture,
  getPinnedParchmentSheetTexture,
  getScorchedChemTableTexture,
  getSoftLightHaloTexture,
  getSoftPaperShadowTexture,
  getSoftSteamPuffTexture,
  getVictorianGalleryArtworkTexture,
  getVictorianNewspaperTexture,
  getVictorianOcPortraitTexture,
  getViolinFHoleTexture,
  getVRBulletHolesTexture,
  getWalnutPbrTextures,
} from './victorianTextures';
import { getRoomZone, type RoomZoneId } from './roomZones';
import { VictorianCharacter3D } from './VictorianCharacter3D';

export type ShelfTierFocus = 'all' | 'long' | 'short';

interface MinimalShopRoom3DProps {
  activeZone: RoomZoneId;
  focusedShelfTier: ShelfTierFocus;
  books: Book[];
  notes: NoteDocument[];
  records: MusicRecord[];
  characters: CharacterOC[];
  isBgmPlaying: boolean;
  selectedOcId: string | null;
  onSelectZone: (zone: RoomZoneId) => void;
  onFocusShelfTier: (tier: ShelfTierFocus) => void;
  onToggleBgm: () => void;
  onOpenBook: (book: Book) => void;
  onOpenNotice: (noteIndex: number) => void;
  onSelectOc: (oc: CharacterOC) => void;
  onWebGLFallback?: () => void;
}

class WebGLErrorBoundary extends Component<
  { children: ReactNode; onError?: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError?.();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

const VICTORIAN_SPINES = ['#2B4236', '#5A2226', '#4A3120', '#243447', '#6E5332'];

function getTypedBookDimensions(book: Book) {
  const base = getBookDimensions(book.id, (book.content ?? '').length);
  const variation = (base.height - 1.34) / 0.24;

  if (book.type === 'long') {
    const chapters = Math.max(1, book.chapterCount || 1);
    const width = Math.min(0.22, 0.088 + (chapters - 1) * 0.011);
    const height = 0.47 + variation * 0.06;
    const depth = 0.35 + variation * 0.03;
    return { width, height, depth };
  }

  const width = 0.046 + variation * 0.016;
  const height = 0.38 + variation * 0.05;
  const depth = 0.3 + variation * 0.025;
  return { width, height, depth };
}

// Strict interior camera clamp bounds (0.5 units inside walls, >= 0.8 above floor, <= 3.65 below 4.15 ceiling)
const CAM_BOUNDS = {
  minX: -3.05,
  maxX: 3.05,
  minY: 0.82,
  maxY: 3.62,
  minZ: -3.35,
  maxZ: 3.35,
};

/**
 * Smooth Hybrid Camera Rig:
 * - In 'overview' (Cửa tiệm): Third-person Follow Camera smoothly tracks character's chest/shoulders
 *   at a balanced 3/4 trailing offset, respects manual OrbitControls rotation, and clamps cleanly inside the 4 walls.
 * - In any specific menu zone: Pauses Follow Camera and smoothly zooms to that 3D object.
 */
function SmoothCameraRig({
  activeZone,
  focusedShelfTier,
  characterPosRef,
}: {
  activeZone: RoomZoneId;
  focusedShelfTier: ShelfTierFocus;
  characterPosRef: MutableRefObject<THREE.Vector3>;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const transitioningRef = useRef(true);
  const isUserOrbitingRef = useRef(false);

  // Zone close-up target vectors
  const desiredPosRef = useRef(new THREE.Vector3(1.1, 2.02, 3.32));
  const desiredTargetRef = useRef(new THREE.Vector3(0.65, 1.11, 1.05));

  // Third-person Follow Camera offset (3/4 trailing angle [0.45, +2.0, +3.35])
  const followOffsetRef = useRef(new THREE.Vector3(0.45, 2.0, 3.35));
  const followTargetTmp = useMemo(() => new THREE.Vector3(), []);
  const followPosTmp = useMemo(() => new THREE.Vector3(), []);
  const prevZoneRef = useRef<RoomZoneId>(activeZone);

  useEffect(() => {
    const returningToOverview =
      activeZone === 'overview' && prevZoneRef.current !== 'overview';
    prevZoneRef.current = activeZone;

    if (activeZone === 'overview') {
      if (returningToOverview) {
        // Restore pleasant 3/4 follow framing when returning from a zoomed menu zone
        followOffsetRef.current.set(0.45, 2.0, 3.35);
      }
      transitioningRef.current = false;
      return;
    }

    if (activeZone === 'bookshelf' && focusedShelfTier === 'long') {
      desiredPosRef.current.set(-1.28, 2.24, -1.82);
      desiredTargetRef.current.set(-3.28, 2.18, -2.06);
    } else if (activeZone === 'bookshelf' && focusedShelfTier === 'short') {
      desiredPosRef.current.set(-1.28, 1.46, -1.82);
      desiredTargetRef.current.set(-3.28, 1.4, -2.06);
    } else {
      const cfg = getRoomZone(activeZone);
      desiredPosRef.current.set(...cfg.cameraPosition);
      desiredTargetRef.current.set(...cfg.cameraTarget);
    }
    transitioningRef.current = true;
  }, [activeZone, focusedShelfTier]);

  useFrame((_, rawDelta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const delta = Math.min(rawDelta, 0.05);

    if (activeZone === 'overview') {
      // === FOLLOW CAMERA MODE (Smooth 0.07 lerp at 60fps) ===
      const charPos = characterPosRef.current;
      const followAlpha = 1 - Math.pow(1 - 0.07, delta * 60);

      followTargetTmp.set(charPos.x, charPos.y + 1.1, charPos.z);
      controls.target.lerp(followTargetTmp, followAlpha);

      if (!isUserOrbitingRef.current) {
        followPosTmp.set(
          THREE.MathUtils.clamp(
            charPos.x + followOffsetRef.current.x,
            CAM_BOUNDS.minX,
            CAM_BOUNDS.maxX
          ),
          THREE.MathUtils.clamp(
            charPos.y + followOffsetRef.current.y,
            CAM_BOUNDS.minY,
            CAM_BOUNDS.maxY
          ),
          THREE.MathUtils.clamp(
            charPos.z + followOffsetRef.current.z,
            CAM_BOUNDS.minZ,
            CAM_BOUNDS.maxZ
          )
        );
        camera.position.lerp(followPosTmp, followAlpha);
      }
    } else if (transitioningRef.current) {
      // === ZONE CLOSE-UP CAMERA TRANSITION ===
      const alpha = 1 - Math.exp(-5.2 * delta);
      camera.position.lerp(desiredPosRef.current, alpha);
      controls.target.lerp(desiredTargetRef.current, alpha);

      if (
        camera.position.distanceTo(desiredPosRef.current) < 0.015 &&
        controls.target.distanceTo(desiredTargetRef.current) < 0.015
      ) {
        camera.position.copy(desiredPosRef.current);
        controls.target.copy(desiredTargetRef.current);
        transitioningRef.current = false;
      }
    }

    controls.update();

    // Strict interior Wall & Floor/Ceiling Clamp (camera NEVER clips outside the 4 walls)
    camera.position.x = THREE.MathUtils.clamp(
      camera.position.x,
      CAM_BOUNDS.minX,
      CAM_BOUNDS.maxX
    );
    camera.position.y = THREE.MathUtils.clamp(
      camera.position.y,
      CAM_BOUNDS.minY,
      CAM_BOUNDS.maxY
    );
    camera.position.z = THREE.MathUtils.clamp(
      camera.position.z,
      CAM_BOUNDS.minZ,
      CAM_BOUNDS.maxZ
    );
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      minDistance={1.15}
      maxDistance={4.8}
      minPolarAngle={Math.PI * 0.26}
      maxPolarAngle={Math.PI * 0.6}
      onStart={() => {
        transitioningRef.current = false;
        isUserOrbitingRef.current = true;
      }}
      onEnd={() => {
        isUserOrbitingRef.current = false;
        if (activeZone === 'overview') {
          // Remember user's chosen orbit angle around the character at a comfortable distance
          const charPos = characterPosRef.current;
          const relX = camera.position.x - charPos.x;
          const relY = THREE.MathUtils.clamp(
            camera.position.y - charPos.y,
            1.25,
            2.75
          );
          const relZ = camera.position.z - charPos.z;
          const horizDist = Math.hypot(relX, relZ);
          if (horizDist > 0.4) {
            const targetDist = THREE.MathUtils.clamp(horizDist, 2.2, 3.8);
            const scale = targetDist / horizDist;
            followOffsetRef.current.set(relX * scale, relY, relZ * scale);
          }
        }
      }}
    />
  );
}

function ZoneHoverTag({
  position,
  label,
  visible,
}: {
  position: [number, number, number];
  label: string;
  visible: boolean;
}) {
  if (!visible) return null;
  return (
    <Html
      position={position}
      center
      zIndexRange={[20, 0]}
      style={{ pointerEvents: 'none' }}
    >
      <div className="animate-popover-in whitespace-nowrap rounded-sm border border-[#C6A468]/60 bg-[#14100D]/88 px-3 py-1 font-display text-sm font-medium tracking-wider text-[#F2E6CE] shadow-lg backdrop-blur-sm">
        {label}
      </div>
    </Html>
  );
}

/**
 * Flickering Victorian Hearth Fire with animated flames + natural sine-wave pointLight
 */
function VictorianFireplace({ position }: { position: [number, number, number] }) {
  const fireLightRef = useRef<THREE.PointLight>(null);
  const fireHaloRef = useRef<THREE.Sprite>(null);
  const flamesGroupRef = useRef<THREE.Group>(null);
  const candleLeftRef = useRef<THREE.Mesh>(null);
  const candleRightRef = useRef<THREE.Mesh>(null);
  const marble = useMemo(() => getMarbleTextures(), []);
  const walnut = useMemo(() => getWalnutPbrTextures(), []);
  const paintingTex = useMemo(() => getLondonOilPaintingTexture(), []);
  const haloTex = useMemo(() => getSoftLightHaloTexture(), []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const flicker =
      Math.sin(t * 6.8) * 0.62 +
      Math.sin(t * 14.3 + 1.3) * 0.36 +
      Math.sin(t * 2.7 + 0.4) * 0.48;

    if (fireLightRef.current) {
      // Natural breathing hearth firelight (intensity + subtle organic position drift)
      fireLightRef.current.intensity = 13.4 + flicker * 1.9;
      fireLightRef.current.position.set(
        Math.sin(t * 4.3) * 0.035,
        0.48 + Math.sin(t * 5.9 + 0.7) * 0.025,
        0.42 + Math.cos(t * 3.7) * 0.02
      );
    }
    if (fireHaloRef.current) {
      const haloScale = 1.08 + flicker * 0.09;
      fireHaloRef.current.scale.set(haloScale * 1.15, haloScale, 1);
    }
    if (flamesGroupRef.current) {
      flamesGroupRef.current.children.forEach((child, idx) => {
        const s = 0.88 + Math.sin(t * (8.5 + idx * 1.9) + idx) * 0.17;
        child.scale.set(1, s, 1);
      });
    }
    // Gentle independent breathing flicker on both mantel candlestick flames
    if (candleLeftRef.current) {
      const c1 = 0.92 + Math.sin(t * 9.4) * 0.12 + Math.sin(t * 16.1) * 0.06;
      candleLeftRef.current.scale.set(1, c1, 1);
      candleLeftRef.current.rotation.z = Math.sin(t * 4.8) * 0.08;
    }
    if (candleRightRef.current) {
      const c2 = 0.92 + Math.sin(t * 8.7 + 2.1) * 0.12 + Math.sin(t * 15.2 + 0.9) * 0.06;
      candleRightRef.current.scale.set(1, c2, 1);
      candleRightRef.current.rotation.z = Math.sin(t * 5.2 + 1.4) * 0.08;
    }
  });

  return (
    <group position={position}>
      {/* Raised Marble Hearth Slab on Floor (y = 0.03 -> zero Z-fighting) */}
      <mesh position={[0, 0.03, 0.28]} castShadow receiveShadow>
        <boxGeometry args={[2.08, 0.06, 0.72]} />
        <meshStandardMaterial
          map={marble.map}
          bumpMap={marble.bumpMap}
          bumpScale={0.008}
          roughnessMap={marble.roughnessMap}
          roughness={0.42}
          metalness={0.08}
        />
      </mesh>

      {/* Deep Dark Brick Firebox Recess */}
      <mesh position={[0, 0.62, -0.04]} receiveShadow>
        <boxGeometry args={[1.18, 1.12, 0.42]} />
        <meshStandardMaterial color="#181210" roughness={0.96} metalness={0} />
      </mesh>

      {/* Left & Right Veined Marble Pilasters */}
      <mesh position={[-0.76, 0.72, 0.12]} castShadow receiveShadow>
        <boxGeometry args={[0.36, 1.38, 0.42]} />
        <meshStandardMaterial
          map={marble.map}
          bumpMap={marble.bumpMap}
          bumpScale={0.01}
          roughnessMap={marble.roughnessMap}
          roughness={0.38}
          metalness={0.08}
        />
      </mesh>
      <mesh position={[0.76, 0.72, 0.12]} castShadow receiveShadow>
        <boxGeometry args={[0.36, 1.38, 0.42]} />
        <meshStandardMaterial
          map={marble.map}
          bumpMap={marble.bumpMap}
          bumpScale={0.01}
          roughnessMap={marble.roughnessMap}
          roughness={0.38}
          metalness={0.08}
        />
      </mesh>
      {/* Marble Frieze Lintel */}
      <mesh position={[0, 1.24, 0.14]} castShadow receiveShadow>
        <boxGeometry args={[1.88, 0.34, 0.44]} />
        <meshStandardMaterial
          map={marble.map}
          bumpMap={marble.bumpMap}
          bumpScale={0.01}
          roughnessMap={marble.roughnessMap}
          roughness={0.38}
          metalness={0.08}
        />
      </mesh>

      {/* Wide Sculpted Mantelpiece Shelf */}
      <mesh position={[0, 1.46, 0.18]} castShadow receiveShadow>
        <boxGeometry args={[2.06, 0.1, 0.52]} />
        <meshStandardMaterial
          map={marble.map}
          roughness={0.35}
          metalness={0.1}
        />
      </mesh>

      {/* Walnut Chimney Breast Paneling up to Ceiling */}
      <mesh position={[0, 2.8, -0.02]} receiveShadow>
        <boxGeometry args={[1.86, 2.6, 0.24]} />
        <meshStandardMaterial
          map={walnut.map}
          bumpMap={walnut.bumpMap}
          bumpScale={0.012}
          roughnessMap={walnut.roughnessMap}
          roughness={0.78}
          metalness={0.06}
        />
      </mesh>

      {/* Gilt Brass-Framed Misty London Oil Painting above Mantel */}
      <group position={[0, 2.48, 0.12]}>
        <mesh castShadow>
          <boxGeometry args={[1.28, 0.96, 0.05]} />
          <meshStandardMaterial color="#B59150" roughness={0.42} metalness={0.65} />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <planeGeometry args={[1.12, 0.8]} />
          <meshStandardMaterial
            map={paintingTex}
            roughness={0.75}
            metalness={0.04}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      </group>

      {/* Mantel Decor: Brass Candlesticks + Glass Chemistry Vials + Brass Spyglass */}
      {[-0.76, 0.76].map((cx, i) => (
        <group key={i} position={[cx, 1.51, 0.2]}>
          <mesh position={[0, 0.02, 0]} castShadow>
            <cylinderGeometry args={[0.055, 0.075, 0.04, 16]} />
            <meshStandardMaterial color="#BA9654" roughness={0.38} metalness={0.7} />
          </mesh>
          <mesh position={[0, 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.016, 0.024, 0.18, 12]} />
            <meshStandardMaterial color="#BA9654" roughness={0.38} metalness={0.7} />
          </mesh>
          <mesh position={[0, 0.26, 0]} castShadow>
            <cylinderGeometry args={[0.018, 0.018, 0.12, 12]} />
            <meshStandardMaterial color="#EFE3C6" roughness={0.85} />
          </mesh>
          <mesh
            ref={i === 0 ? candleLeftRef : candleRightRef}
            position={[0, 0.34, 0]}
          >
            <coneGeometry args={[0.014, 0.045, 10]} />
            <meshStandardMaterial
              color="#FFE2A0"
              emissive="#FFAD42"
              emissiveIntensity={2.6}
              toneMapped={false}
            />
          </mesh>
          {/* Soft Additive Candlelight Halo */}
          <sprite position={[0, 0.35, 0]} scale={[0.24, 0.24, 1]}>
            <spriteMaterial
              map={haloTex}
              color="#FFBE6B"
              transparent
              opacity={0.48}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
        </group>
      ))}

      {/* === CANONICAL 221B MANTELPIECE PROPS: PERSIAN SLIPPER, PIPE RACK & KNIFE-PINNED LETTER === */}

      {/* 1. Holmes's Persian Slipper (stuffed with tobacco) on Left Mantel */}
      <group position={[-0.38, 1.51, 0.25]} rotation={[0, 0.34, 0]}>
        {/* Sole */}
        <mesh position={[0, 0.01, 0]}>
          <boxGeometry args={[0.095, 0.018, 0.22]} />
          <meshStandardMaterial color="#3A1A14" roughness={0.88} />
        </mesh>
        {/* Embroidered Burgundy Slipper Body & Heel Cup */}
        <mesh position={[0, 0.036, 0.02]}>
          <boxGeometry args={[0.088, 0.044, 0.16]} />
          <meshStandardMaterial color="#6E1E26" roughness={0.82} />
        </mesh>
        {/* Characteristic Upturned Pointed Persian Toe */}
        <mesh position={[0, 0.048, -0.095]} rotation={[-0.75, 0, 0]}>
          <coneGeometry args={[0.042, 0.105, 8]} />
          <meshStandardMaterial color="#7C222B" roughness={0.78} />
        </mesh>
        {/* Antique Gold Embroidery Trim Band */}
        <mesh position={[0, 0.056, 0.02]}>
          <boxGeometry args={[0.092, 0.008, 0.155]} />
          <meshStandardMaterial color="#C8A258" roughness={0.42} metalness={0.55} />
        </mesh>
        {/* Dark Shag Tobacco Tucked Inside Slipper */}
        <mesh position={[0, 0.06, 0.045]} scale={[1, 0.55, 1.2]}>
          <sphereGeometry args={[0.034, 8, 6]} />
          <meshStandardMaterial color="#2D1D12" roughness={0.96} />
        </mesh>
      </group>

      {/* 2. Carved Walnut Pipe Rack Holding Two Sherlock Smoking Pipes on Right Mantel */}
      <group position={[0.36, 1.51, 0.22]} rotation={[0, -0.22, 0]}>
        {/* Base & Back Support */}
        <mesh position={[0, 0.01, 0]}>
          <boxGeometry args={[0.24, 0.02, 0.11]} />
          <meshStandardMaterial map={walnut.map} roughness={0.68} />
        </mesh>
        <mesh position={[-0.1, 0.075, -0.02]}>
          <boxGeometry args={[0.018, 0.12, 0.065]} />
          <meshStandardMaterial map={walnut.map} roughness={0.68} />
        </mesh>
        <mesh position={[0.1, 0.075, -0.02]}>
          <boxGeometry args={[0.018, 0.12, 0.065]} />
          <meshStandardMaterial map={walnut.map} roughness={0.68} />
        </mesh>
        {/* Brass Upper Pipe Cradle Bar */}
        <mesh position={[0, 0.115, -0.01]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.007, 0.007, 0.21, 8]} />
          <meshStandardMaterial color="#C6A15A" roughness={0.35} metalness={0.82} />
        </mesh>
        {/* Two Stylized Curved Briar Pipes */}
        {[-0.048, 0.048].map((px, pIdx) => (
          <group key={pIdx} position={[px, 0.048, 0.015]} rotation={[0.15, pIdx === 0 ? 0.12 : -0.1, 0]}>
            {/* Pipe Bowl */}
            <mesh position={[0, 0.004, 0.018]}>
              <cylinderGeometry args={[0.022, 0.017, 0.048, 10]} />
              <meshStandardMaterial color={pIdx === 0 ? '#4D2716' : '#361C12'} roughness={0.56} />
            </mesh>
            {/* Brass Band Collar */}
            <mesh position={[0, 0.018, -0.008]} rotation={[0.6, 0, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.014, 8]} />
              <meshStandardMaterial color="#C8A35A" roughness={0.32} metalness={0.82} />
            </mesh>
            {/* Slender Curved Ebony Stem */}
            <mesh position={[0, 0.062, -0.032]} rotation={[-0.38, 0, 0]}>
              <cylinderGeometry args={[0.0045, 0.007, 0.105, 8]} />
              <meshStandardMaterial color="#181310" roughness={0.42} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 3. Jackknife Pinning an Unanswered Envelope Directly into the Wooden Fireplace Breast */}
      <group position={[0.02, 1.71, 0.112]} rotation={[0, 0, -0.12]}>
        {/* Folded Parchment Envelope */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.21, 0.135, 0.008]} />
          <meshStandardMaterial color="#EFE3C6" roughness={0.92} />
        </mesh>
        {/* Crimson Wax Seal */}
        <mesh position={[0.045, -0.015, 0.006]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.015, 0.016, 0.004, 10]} />
          <meshStandardMaterial color="#8F1D22" roughness={0.45} />
        </mesh>
        {/* Steel Jackknife Blade + Dark Horn Handle Driven into the Wood */}
        <group position={[-0.01, 0.01, 0.005]} rotation={[0.24, 0.18, 0.35]}>
          <mesh position={[0, 0, 0.028]}>
            <boxGeometry args={[0.008, 0.018, 0.06]} />
            <meshStandardMaterial color="#BFC6CC" roughness={0.28} metalness={0.88} />
          </mesh>
          {/* Brass Bolster */}
          <mesh position={[0, 0, 0.064]}>
            <boxGeometry args={[0.014, 0.024, 0.014]} />
            <meshStandardMaterial color="#C6A15A" roughness={0.34} metalness={0.84} />
          </mesh>
          {/* Wood/Horn Jackknife Handle */}
          <mesh position={[0, 0, 0.115]}>
            <boxGeometry args={[0.016, 0.024, 0.092]} />
            <meshStandardMaterial color="#3B2418" roughness={0.62} />
          </mesh>
        </group>
      </group>

      {/* Wrought Brass Fireplace Fender Grate */}
      <group position={[0, 0.14, 0.42]}>
        <mesh castShadow>
          <boxGeometry args={[1.38, 0.026, 0.026]} />
          <meshStandardMaterial color="#B59150" roughness={0.42} metalness={0.72} />
        </mesh>
        {[-0.62, -0.31, 0, 0.31, 0.62].map((fx, i) => (
          <mesh key={i} position={[fx, -0.04, 0]} castShadow>
            <cylinderGeometry args={[0.014, 0.014, 0.12, 8]} />
            <meshStandardMaterial color="#B59150" roughness={0.42} metalness={0.72} />
          </mesh>
        ))}
      </group>

      {/* Charred Firewood Logs & Glowing Ember Bed */}
      <mesh position={[0, 0.11, 0.05]} rotation={[0, 0.2, Math.PI / 2]}>
        <cylinderGeometry args={[0.065, 0.075, 0.62, 10]} />
        <meshStandardMaterial color="#231914" roughness={0.96} />
      </mesh>
      <mesh position={[0.04, 0.16, 0.08]} rotation={[0.15, -0.35, Math.PI / 2]}>
        <cylinderGeometry args={[0.055, 0.06, 0.56, 10]} />
        <meshStandardMaterial color="#1D1410" roughness={0.96} />
      </mesh>
      <mesh position={[0, 0.09, 0.06]}>
        <boxGeometry args={[0.56, 0.04, 0.26]} />
        <meshStandardMaterial
          color="#7A240B"
          emissive="#FF5A14"
          emissiveIntensity={2.2}
          toneMapped={false}
        />
      </mesh>

      {/* Animated 3D Flickering Flames (emissive > 1 for soft Bloom) */}
      <group ref={flamesGroupRef} position={[0, 0.18, 0.06]}>
        <mesh position={[0, 0.16, 0]}>
          <coneGeometry args={[0.13, 0.38, 12]} />
          <meshStandardMaterial
            color="#FFB444"
            emissive="#FF7A1A"
            emissiveIntensity={2.8}
            transparent
            opacity={0.92}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[-0.14, 0.12, 0.03]} rotation={[0, 0, 0.15]}>
          <coneGeometry args={[0.09, 0.28, 10]} />
          <meshStandardMaterial
            color="#FF9A2E"
            emissive="#FF5E12"
            emissiveIntensity={2.5}
            transparent
            opacity={0.88}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0.14, 0.13, -0.02]} rotation={[0, 0, -0.14]}>
          <coneGeometry args={[0.095, 0.3, 10]} />
          <meshStandardMaterial
            color="#FFCC66"
            emissive="#FF881E"
            emissiveIntensity={2.6}
            transparent
            opacity={0.88}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0.02, 0.11, 0.05]}>
          <coneGeometry args={[0.07, 0.22, 10]} />
          <meshStandardMaterial
            color="#FFF0B8"
            emissive="#FFD175"
            emissiveIntensity={3.1}
            transparent
            opacity={0.94}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Soft Pulsing Additive Hearth Fire Bloom Halo */}
      <sprite ref={fireHaloRef} position={[0, 0.36, 0.16]} scale={[1.22, 1.05, 1]}>
        <spriteMaterial
          map={haloTex}
          color="#FF9E44"
          transparent
          opacity={0.34}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Primary Shadow-Casting Warm Firelight (single 512x512 shadow caster for 60 FPS) */}
      <pointLight
        ref={fireLightRef}
        position={[0, 0.48, 0.42]}
        intensity={13.4}
        distance={11.5}
        decay={2}
        color="#FF9E44"
        castShadow
        shadow-mapSize={[512, 512]}
        shadow-bias={-0.0008}
      />
    </group>
  );
}

/**
 * Plush Rounded Victorian Wingback / Chesterfield Armchair (Holmes & Watson Pair)
 * Uses RoundedBox + smooth rolled scroll armrests, tufted leather buttons & tapered walnut legs
 */
function ChesterfieldWingbackChair({
  position,
  rotationY = 0,
  variant = 'burgundy',
}: {
  position: [number, number, number];
  rotationY?: number;
  variant?: 'burgundy' | 'saddle' | 'moss';
}) {
  const leather = useMemo(() => getLeatherTextures(), []);
  const walnut = useMemo(() => getWalnutPbrTextures(), []);

  const palette =
    variant === 'saddle'
      ? { main: '#5A3420', cushion: '#663B24', button: '#2C170D', rough: 0.56 }
      : variant === 'moss'
        ? { main: '#243B31', cushion: '#2B463A', button: '#12201A', rough: 0.68 }
        : { main: '#5E1E24', cushion: '#6B232A', button: '#2B0D10', rough: 0.58 };

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* 4 Tapered Turned Walnut Legs with Brass Ferrules */}
      {[
        [-0.35, 0.14, -0.31],
        [0.35, 0.14, -0.31],
        [-0.35, 0.14, 0.31],
        [0.35, 0.14, 0.31],
      ].map(([lx, ly, lz], i) => (
        <group key={i} position={[lx, ly, lz]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.032, 0.018, 0.28, 12]} />
            <meshStandardMaterial map={walnut.map} roughness={0.66} metalness={0.06} />
          </mesh>
          {/* Brass caster foot */}
          <mesh position={[0, -0.125, 0]}>
            <cylinderGeometry args={[0.019, 0.016, 0.032, 10]} />
            <meshStandardMaterial color="#C6A15A" roughness={0.34} metalness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Rounded Lower Apron Seat Base */}
      <RoundedBox
        args={[0.88, 0.18, 0.8]}
        radius={0.055}
        smoothness={4}
        position={[0, 0.33, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={palette.main}
          bumpMap={leather.bumpMap}
          bumpScale={0.014}
          roughnessMap={leather.roughnessMap}
          roughness={palette.rough}
          metalness={0.05}
        />
      </RoundedBox>

      {/* Soft Plump Pillowed Seat Cushion */}
      <RoundedBox
        args={[0.66, 0.15, 0.68]}
        radius={0.062}
        smoothness={4}
        position={[0, 0.46, 0.03]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={palette.cushion}
          bumpMap={leather.bumpMap}
          bumpScale={0.012}
          roughness={palette.rough - 0.04}
          metalness={0.05}
        />
      </RoundedBox>

      {/* High Contoured Rounded Wingback Backrest */}
      <group position={[0, 0.89, -0.33]} rotation={[-0.12, 0, 0]}>
        <RoundedBox
          args={[0.82, 0.96, 0.18]}
          radius={0.075}
          smoothness={4}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color={palette.main}
            bumpMap={leather.bumpMap}
            bumpScale={0.02}
            roughnessMap={leather.roughnessMap}
            roughness={palette.rough}
            metalness={0.05}
          />
        </RoundedBox>

        {/* Soft Arched Crest Top Rail */}
        <mesh position={[0, 0.46, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.072, 0.072, 0.68, 12]} />
          <meshStandardMaterial color={palette.main} roughness={palette.rough} />
        </mesh>

        {/* Recessed Tufted Leather Buttons on Backrest (Diamond Grid) */}
        {[
          [-0.2, 0.24],
          [0, 0.24],
          [0.2, 0.24],
          [-0.1, 0.07],
          [0.1, 0.07],
          [-0.2, -0.1],
          [0, -0.1],
          [0.2, -0.1],
        ].map(([bx, by], bIdx) => (
          <mesh key={bIdx} position={[bx, by, 0.088]}>
            <sphereGeometry args={[0.014, 8, 8]} />
            <meshStandardMaterial color={palette.button} roughness={0.48} />
          </mesh>
        ))}
      </group>

      {/* Soft Curved Wingback Side Cheeks */}
      {[-0.4, 0.4].map((wx, i) => (
        <RoundedBox
          key={i}
          args={[0.11, 0.62, 0.34]}
          radius={0.045}
          smoothness={3}
          position={[wx, 0.96, -0.18]}
          rotation={[0, i === 0 ? 0.24 : -0.24, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color={palette.main}
            roughness={palette.rough}
            metalness={0.05}
          />
        </RoundedBox>
      ))}

      {/* Rolled Chesterfield Scroll Armrests + Front Brass Tack Trim */}
      {[-0.41, 0.41].map((ax, i) => (
        <group key={i} position={[ax, 0.58, 0.04]}>
          <RoundedBox
            args={[0.15, 0.26, 0.72]}
            radius={0.048}
            smoothness={3}
            position={[0, -0.07, 0]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              color={palette.main}
              roughness={palette.rough}
              metalness={0.05}
            />
          </RoundedBox>
          <mesh
            position={[0, 0.07, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[0.092, 0.092, 0.75, 16]} />
            <meshStandardMaterial
              color={palette.cushion}
              roughness={palette.rough - 0.05}
              metalness={0.05}
            />
          </mesh>
          {/* Rounded Front Scroll End Cap */}
          <mesh position={[0, 0.07, 0.375]} scale={[1, 1, 0.35]}>
            <sphereGeometry args={[0.09, 12, 10]} />
            <meshStandardMaterial color={palette.main} roughness={palette.rough} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Victorian Brass-Horn Gramophone (Click to toggle shop-wide Vinyl BGM!)
 */
function VictorianGramophone({
  isPlaying,
  onToggleBgm,
}: {
  isPlaying: boolean;
  onToggleBgm: () => void;
}) {
  const platterRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const walnut = useMemo(() => getWalnutPbrTextures(), []);

  // Flared acoustic brass horn sculpted with LatheGeometry
  const hornGeometry = useMemo(() => {
    const points = [
      new THREE.Vector2(0.018, 0.0),
      new THREE.Vector2(0.028, 0.08),
      new THREE.Vector2(0.048, 0.18),
      new THREE.Vector2(0.088, 0.28),
      new THREE.Vector2(0.155, 0.38),
      new THREE.Vector2(0.245, 0.46),
    ];
    return new THREE.LatheGeometry(points, 28);
  }, []);

  useFrame((_, delta) => {
    if (platterRef.current && isPlaying) {
      platterRef.current.rotation.y -= delta * 1.35;
    }
  });

  return (
    <group
      position={[-0.14, 0.92, 0.02]}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onToggleBgm();
      }}
    >
      {/* Carved Octagonal Walnut Plinth */}
      <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.26, 0.14, 8]} />
        <meshStandardMaterial
          map={walnut.map}
          bumpMap={walnut.bumpMap}
          bumpScale={0.01}
          roughness={0.65}
          metalness={0.06}
        />
      </mesh>
      {/* Brass corner trim */}
      <mesh position={[0, 0.145, 0]}>
        <cylinderGeometry args={[0.23, 0.23, 0.012, 8]} />
        <meshStandardMaterial color="#B89452" roughness={0.38} metalness={0.72} />
      </mesh>

      {/* Spinning Black Vinyl Record on Brass Platter */}
      <group ref={platterRef} position={[0, 0.16, 0]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.17, 0.17, 0.012, 32]} />
          <meshStandardMaterial color="#141312" roughness={0.36} metalness={0.22} />
        </mesh>
        <mesh position={[0, 0.008, 0]}>
          <cylinderGeometry args={[0.056, 0.056, 0.004, 20]} />
          <meshStandardMaterial color="#8F2E28" roughness={0.78} />
        </mesh>
        <mesh position={[0.03, 0.012, 0]}>
          <boxGeometry args={[0.02, 0.002, 0.006]} />
          <meshStandardMaterial color="#E6D2A2" />
        </mesh>
      </group>

      {/* Brass Support Bracket & Flared Golden Acoustic Horn */}
      <mesh position={[-0.17, 0.25, -0.14]} rotation={[0.22, 0, -0.18]} castShadow>
        <cylinderGeometry args={[0.018, 0.022, 0.22, 12]} />
        <meshStandardMaterial color="#C6A15A" roughness={0.32} metalness={0.82} />
      </mesh>
      <mesh
        geometry={hornGeometry}
        position={[-0.16, 0.34, -0.12]}
        rotation={[0.92, 0.35, -0.25]}
        castShadow
      >
        <meshStandardMaterial
          color="#CCA65C"
          roughness={0.28}
          metalness={0.86}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Reproducer Arm resting on vinyl */}
      <mesh
        position={[-0.06, 0.185, -0.05]}
        rotation={[0, isPlaying ? 0.45 : 0.1, 0]}
        castShadow
      >
        <boxGeometry args={[0.014, 0.014, 0.22]} />
        <meshStandardMaterial color="#C8A35E" roughness={0.34} metalness={0.82} />
      </mesh>

      {hovered && (
        <Html
          position={[0, 0.68, 0.1]}
          center
          zIndexRange={[30, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="animate-popover-in whitespace-nowrap rounded-sm border border-[#C6A468]/70 bg-[#14100D]/92 px-3 py-1 font-display text-sm text-[#F2E6CE] shadow-lg">
            {isPlaying
              ? 'Máy hát Gramophone · Bấm để dừng BGM'
              : 'Máy hát Gramophone · Bấm để bật nhạc nền BGM'}
          </div>
        </Html>
      )}
    </group>
  );
}

/**
 * Large British Sash Window with London Misty Rain Falling Outside + Burgundy Velvet Curtains
 * Strictly separated depth layers (along -X into the room) so ZERO Z-fighting ever occurs:
 *   Wall plane:           local x =  0.000 (world X = 3.570) — wall is ALSO cut open behind window
 *   Night Sky Backdrop:   local x = -0.030 (world X = 3.540, +0.030 proud of wall)
 *   Falling Rain Streaks: local x = -0.046 (world X = 3.524)
 *   Window Glass Pane:    local x = -0.062 (world X = 3.508, +0.032 proud of sky, depthWrite: false)
 *   Wooden Muntins/Frame: local x = -0.095 (world X = 3.475, +0.033 proud of glass)
 *   Velvet Curtains:      local x = -0.195 (world X = 3.375)
 */
function BritishSashWindow({ position }: { position: [number, number, number] }) {
  const rainGroupRef = useRef<THREE.Group>(null);
  const walnut = useMemo(() => getWalnutPbrTextures(), []);
  const nightSkyTex = useMemo(() => getLondonNightSkyTexture(), []);

  const raindrops = useMemo(
    () =>
      Array.from({ length: 20 }).map((_, i) => ({
        z: ((i * 37) % 204) / 100 - 1.02,
        y: ((i * 53) % 224) / 100 - 1.12,
        speed: 1.4 + (i % 5) * 0.28,
        len: 0.11 + (i % 3) * 0.045,
      })),
    []
  );

  useFrame((_, delta) => {
    if (!rainGroupRef.current) return;
    rainGroupRef.current.children.forEach((drop, idx) => {
      const cfg = raindrops[idx];
      drop.position.y -= delta * cfg.speed;
      if (drop.position.y < -1.16) {
        drop.position.y = 1.16;
      }
    });
  });

  return (
    <group position={position}>
      {/* 1. Deep London Night Sky Backdrop (#0D1B2A -> #1B263B with Moon & Fog), +0.03 proud of wall */}
      <mesh position={[-0.03, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[2.28, 2.46]} />
        <meshBasicMaterial
          map={nightSkyTex}
          toneMapped={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      {/* 2. Falling London Rain Streaks cleanly in front of Night Sky */}
      <group ref={rainGroupRef} position={[-0.046, 0, 0]}>
        {raindrops.map((d, i) => (
          <mesh key={i} position={[0, d.y, d.z]} rotation={[0.14, 0, 0]}>
            <boxGeometry args={[0.004, d.len, 0.004]} />
            <meshBasicMaterial
              color="#A9C8E4"
              transparent
              opacity={0.44}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* 3. Window Glass Pane (+0.032 in front of Night Sky, NO transmission artifacts, depthWrite: false) */}
      <mesh position={[-0.062, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[2.24, 2.42]} />
        <meshStandardMaterial
          color="#a8c6d8"
          transparent
          opacity={0.28}
          roughness={0.1}
          metalness={0.14}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>

      {/* 4. 3D Wooden Sash Muntins & Outer Window Casing (+0.033 in front of Glass) */}
      {/* Top Header, Bottom Deep Sill, Left & Right Jambs */}
      <mesh position={[-0.095, 1.24, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.16, 0.11, 2.46]} />
        <meshStandardMaterial map={walnut.map} roughness={0.7} metalness={0.05} />
      </mesh>
      <mesh position={[-0.125, -1.24, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 0.095, 2.54]} />
        <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.05} />
      </mesh>
      {[-1.16, 1.16].map((wz, i) => (
        <mesh key={i} position={[-0.095, 0, wz]} castShadow receiveShadow>
          <boxGeometry args={[0.16, 2.52, 0.11]} />
          <meshStandardMaterial map={walnut.map} roughness={0.7} metalness={0.05} />
        </mesh>
      ))}

      {/* Georgian Divided Wooden Muntin Grid Bars proud of glass */}
      {[-0.38, 0.38].map((mz, i) => (
        <mesh key={i} position={[-0.092, 0, mz]} castShadow>
          <boxGeometry args={[0.045, 2.42, 0.04]} />
          <meshStandardMaterial map={walnut.map} roughness={0.72} metalness={0.04} />
        </mesh>
      ))}
      {[-0.42, 0.06, 0.56].map((my, i) => (
        <mesh key={i} position={[-0.092, my, 0]} castShadow>
          <boxGeometry args={[0.045, i === 1 ? 0.068 : 0.038, 2.26]} />
          <meshStandardMaterial map={walnut.map} roughness={0.72} metalness={0.04} />
        </mesh>
      ))}

      {/* 5. Brass Curtain Rod + Decorative Finials */}
      <mesh position={[-0.21, 1.4, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.018, 0.018, 3.06, 12]} />
        <meshStandardMaterial color="#B89352" roughness={0.35} metalness={0.78} />
      </mesh>
      {[-1.54, 1.54].map((fz, i) => (
        <mesh key={i} position={[-0.21, 1.4, fz]} castShadow>
          <sphereGeometry args={[0.046, 14, 14]} />
          <meshStandardMaterial color="#C6A15B" roughness={0.32} metalness={0.82} />
        </mesh>
      ))}

      {/* 6. Draped Burgundy Velvet Curtains (roughness: 0.85) + Snug Hugging Tie-Backs */}
      {[-1.18, 1.18].map((sideZ, sIdx) => {
        const isLeftSide = sIdx === 0;
        const cinchShiftZ = isLeftSide ? -0.04 : 0.04;
        return (
          <group key={sIdx} position={[-0.21, -0.06, sideZ]}>
            {/* Upper Curtain Drape Folds (above tie-back, tapering gently into cinched waist) */}
            {[-0.14, -0.048, 0.048, 0.14].map((foldZ, fIdx) => (
              <mesh
                key={`top-${fIdx}`}
                position={[
                  fIdx % 2 === 0 ? -0.018 : 0.014,
                  0.58,
                  foldZ * 0.92 + cinchShiftZ * 0.25,
                ]}
                rotation={[foldZ * 0.14, 0, 0]}
                castShadow
                receiveShadow
              >
                <cylinderGeometry args={[0.068, 0.052, 1.66, 14]} />
                <meshStandardMaterial
                  color="#4C121C"
                  roughness={0.85}
                  metalness={0.03}
                />
              </mesh>
            ))}

            {/* Lower Curtain Skirt Folds (flaring gently downward below cinched tie-back) */}
            {[-0.13, -0.045, 0.045, 0.13].map((foldZ, fIdx) => (
              <mesh
                key={`bot-${fIdx}`}
                position={[
                  fIdx % 2 === 0 ? -0.015 : 0.016,
                  -0.86,
                  foldZ * 1.02 + cinchShiftZ * 0.4,
                ]}
                rotation={[-foldZ * 0.12, 0, 0]}
                castShadow
                receiveShadow
              >
                <cylinderGeometry args={[0.05, 0.078, 1.24, 14]} />
                <meshStandardMaterial
                  color="#48101A"
                  roughness={0.85}
                  metalness={0.03}
                />
              </mesh>
            ))}

            {/* Snug Gold Braided Tie-Back Collar Hugging the Cinched Curtain Waist */}
            <group position={[0.01, -0.24, cinchShiftZ * 0.35]}>
              {/* Elliptical collar tightly encircling the 4 velvet folds */}
              <mesh rotation={[Math.PI / 2, 0, 0]} scale={[0.56, 1.14, 1]} castShadow>
                <torusGeometry args={[0.165, 0.016, 10, 24]} />
                <meshStandardMaterial
                  color="#C8A258"
                  roughness={0.44}
                  metalness={0.62}
                />
              </mesh>
              {/* Small Gold Tie-Back Knot & Hanging Tassel on Inner Edge */}
              <mesh position={[-0.088, -0.01, isLeftSide ? 0.155 : -0.155]} castShadow>
                <sphereGeometry args={[0.024, 12, 12]} />
                <meshStandardMaterial
                  color="#D2AC62"
                  roughness={0.38}
                  metalness={0.68}
                />
              </mesh>
              <mesh position={[-0.088, -0.09, isLeftSide ? 0.165 : -0.165]} castShadow>
                <coneGeometry args={[0.022, 0.13, 12]} />
                <meshStandardMaterial
                  color="#B89149"
                  roughness={0.62}
                  metalness={0.35}
                />
              </mesh>
            </group>
          </group>
        );
      })}

      {/* Cool Grey-Blue London Rain Rim Light (#7E9BB8) Contrasting with Warm Hearth & Sconce */}
      <directionalLight
        position={[3.2, 1.8, 0.2]}
        intensity={1.32}
        color="#7E9BB8"
      />
      <pointLight
        position={[-0.45, 0.3, 0]}
        intensity={4.5}
        distance={8.6}
        decay={2}
        color="#7E9BB8"
      />
    </group>
  );
}

/**
 * Victorian Grandfather Clock with Arched Brass-Trimmed Crown, Circular Ivory Dial & Dark-Glass Pendulum Case
 */
function GrandfatherClock({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  const pendulumRef = useRef<THREE.Group>(null);
  const walnut = useMemo(() => getWalnutPbrTextures(), []);
  const dialTex = useMemo(() => getGrandfatherClockDialTexture(), []);

  useFrame((state) => {
    if (pendulumRef.current) {
      pendulumRef.current.rotation.z =
        Math.sin(state.clock.elapsedTime * 2.1) * 0.11;
    }
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Stepped Molded Pedestal Base */}
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <boxGeometry args={[0.6, 0.1, 0.42]} />
        <meshStandardMaterial map={walnut.map} roughness={0.7} metalness={0.06} />
      </mesh>
      <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.54, 0.5, 0.36]} />
        <meshStandardMaterial map={walnut.map} roughness={0.72} metalness={0.06} />
      </mesh>
      <mesh position={[0, 0.61, 0]}>
        <boxGeometry args={[0.58, 0.05, 0.4]} />
        <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.06} />
      </mesh>

      {/* Tall Waist Case with Recessed Dark Pendulum Cavity */}
      {/* Back & Side Walls of Waist Case */}
      <mesh position={[0, 1.19, -0.07]} castShadow receiveShadow>
        <boxGeometry args={[0.44, 1.14, 0.2]} />
        <meshStandardMaterial map={walnut.map} roughness={0.72} metalness={0.06} />
      </mesh>
      <mesh position={[-0.19, 1.19, 0.08]} receiveShadow>
        <boxGeometry args={[0.06, 1.14, 0.14]} />
        <meshStandardMaterial map={walnut.map} roughness={0.72} metalness={0.06} />
      </mesh>
      <mesh position={[0.19, 1.19, 0.08]} receiveShadow>
        <boxGeometry args={[0.06, 1.14, 0.14]} />
        <meshStandardMaterial map={walnut.map} roughness={0.72} metalness={0.06} />
      </mesh>
      {/* Dark Interior Backing Behind Pendulum */}
      <mesh position={[0, 1.19, 0.036]}>
        <planeGeometry args={[0.32, 1.04]} />
        <meshStandardMaterial color="#120C08" roughness={0.95} />
      </mesh>

      {/* Swinging Brass Pendulum Inside Cavity */}
      <group ref={pendulumRef} position={[0, 1.62, 0.085]}>
        <mesh position={[0, -0.34, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 0.68, 8]} />
          <meshStandardMaterial color="#C8A45E" roughness={0.3} metalness={0.84} />
        </mesh>
        <mesh position={[0, -0.68, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.072, 0.072, 0.018, 20]} />
          <meshStandardMaterial color="#DBB86E" roughness={0.24} metalness={0.88} />
        </mesh>
      </group>

      {/* Dark Tinted Glass Door Pane + Slim Walnut Frame in Front of Pendulum */}
      <mesh position={[0, 1.19, 0.142]}>
        <planeGeometry args={[0.32, 1.04]} />
        <meshStandardMaterial
          color="#0C1116"
          transparent
          opacity={0.34}
          roughness={0.14}
          metalness={0.28}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 1.72, 0.148]}>
        <boxGeometry args={[0.36, 0.032, 0.022]} />
        <meshStandardMaterial map={walnut.map} roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.66, 0.148]}>
        <boxGeometry args={[0.36, 0.032, 0.022]} />
        <meshStandardMaterial map={walnut.map} roughness={0.68} />
      </mesh>
      {/* Tiny Brass Keyhole Escutcheon on Waist Door */}
      <mesh position={[0.155, 1.24, 0.155]}>
        <boxGeometry args={[0.016, 0.042, 0.008]} />
        <meshStandardMaterial color="#C6A15A" roughness={0.32} metalness={0.84} />
      </mesh>

      {/* Clock Hood + Arched Domed Crown with Brass Arch Trim */}
      <mesh position={[0, 1.98, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.52, 0.44, 0.36]} />
        <meshStandardMaterial map={walnut.map} roughness={0.7} metalness={0.06} />
      </mesh>
      {/* Fluted Side Hood Columns */}
      {[-0.24, 0.24].map((cx, i) => (
        <mesh key={i} position={[cx, 1.98, 0.16]}>
          <cylinderGeometry args={[0.024, 0.024, 0.44, 10]} />
          <meshStandardMaterial map={walnut.map} roughness={0.64} metalness={0.08} />
        </mesh>
      ))}
      {/* Curved Domed Arch Crown (Half-Cylinder Arch) */}
      <mesh position={[0, 2.2, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.26, 0.26, 0.36, 20, 1, false, 0, Math.PI]} />
        <meshStandardMaterial map={walnut.map} roughness={0.66} metalness={0.06} />
      </mesh>
      {/* Gleaming Curved Brass Arch Trim Molding */}
      <mesh position={[0, 2.2, 0.184]}>
        <torusGeometry args={[0.258, 0.014, 10, 24, Math.PI]} />
        <meshStandardMaterial color="#CFA95E" roughness={0.28} metalness={0.86} />
      </mesh>
      {/* Crown Brass Finial Spire & Side Rosettes */}
      <mesh position={[0, 2.5, 0.02]}>
        <cylinderGeometry args={[0.014, 0.022, 0.075, 10]} />
        <meshStandardMaterial color="#C8A35A" roughness={0.3} metalness={0.85} />
      </mesh>
      <mesh position={[0, 2.55, 0.02]}>
        <sphereGeometry args={[0.032, 12, 12]} />
        <meshStandardMaterial color="#D8B66E" roughness={0.26} metalness={0.88} />
      </mesh>

      {/* Circular Ivory Roman Numeral Clock Face + Brass Bezel Ring */}
      <mesh position={[0, 2.02, 0.188]}>
        <circleGeometry args={[0.192, 32]} />
        <meshStandardMaterial
          map={dialTex}
          roughness={0.65}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
      <mesh position={[0, 2.02, 0.192]}>
        <torusGeometry args={[0.196, 0.013, 10, 32]} />
        <meshStandardMaterial color="#CFA95E" roughness={0.28} metalness={0.86} />
      </mesh>
    </group>
  );
}

/**
 * Antique Floor Globe in Brass Meridian Cradle
 */
function AntiqueGlobe({ position }: { position: [number, number, number] }) {
  const globeTex = useMemo(() => getAntiqueGlobeTexture(), []);
  const walnut = useMemo(() => getWalnutPbrTextures(), []);

  return (
    <group position={position}>
      {/* Walnut Tripod Stand */}
      <mesh position={[0, 0.34, 0]} castShadow>
        <cylinderGeometry args={[0.032, 0.045, 0.68, 12]} />
        <meshStandardMaterial map={walnut.map} roughness={0.72} metalness={0.06} />
      </mesh>
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.25, 0.06, 16]} />
        <meshStandardMaterial map={walnut.map} roughness={0.72} metalness={0.06} />
      </mesh>
      {/* Brass Meridian Ring */}
      <mesh position={[0, 0.92, 0]} rotation={[0, 0.35, 0.25]} castShadow>
        <torusGeometry args={[0.255, 0.012, 10, 32]} />
        <meshStandardMaterial color="#C6A15A" roughness={0.34} metalness={0.82} />
      </mesh>
      {/* Antique Cartographic Sphere */}
      <mesh position={[0, 0.92, 0]} rotation={[0.25, 1.1, 0]} castShadow receiveShadow>
        <sphereGeometry args={[0.23, 28, 24]} />
        <meshStandardMaterial map={globeTex} roughness={0.62} metalness={0.08} />
      </mesh>
    </group>
  );
}

/**
 * Low-Poly Stylized Victorian Coat Rack (Hat, Dark Greatcoat & Walking Cane/Umbrella)
 */
function VictorianCoatRack({ position }: { position: [number, number, number] }) {
  const walnut = useMemo(() => getWalnutPbrTextures(), []);

  return (
    <group position={position}>
      {/* 4 Splayed Walnut Tripod/Quad Feet */}
      {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang, i) => (
        <mesh
          key={i}
          position={[Math.cos(ang) * 0.14, 0.08, Math.sin(ang) * 0.14]}
          rotation={[Math.sin(ang) * 0.55, 0, -Math.cos(ang) * 0.55]}
          receiveShadow
        >
          <cylinderGeometry args={[0.02, 0.028, 0.32, 8]} />
          <meshStandardMaterial map={walnut.map} roughness={0.7} metalness={0.06} />
        </mesh>
      ))}

      {/* Central Turned Walnut Column */}
      <mesh position={[0, 0.94, 0]} receiveShadow>
        <cylinderGeometry args={[0.028, 0.038, 1.76, 12]} />
        <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.06} />
      </mesh>
      {/* Brass Finial Crown Cap */}
      <mesh position={[0, 1.85, 0]}>
        <sphereGeometry args={[0.038, 12, 10]} />
        <meshStandardMaterial color="#C8A258" roughness={0.32} metalness={0.84} />
      </mesh>

      {/* Lower Brass Umbrella / Cane Holder Ring */}
      <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.17, 0.009, 8, 20]} />
        <meshStandardMaterial color="#C49E56" roughness={0.34} metalness={0.82} />
      </mesh>
      {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang, i) => (
        <mesh
          key={`sp-${i}`}
          position={[Math.cos(ang) * 0.085, 0.56, Math.sin(ang) * 0.085]}
          rotation={[0, -ang, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.006, 0.006, 0.17, 6]} />
          <meshStandardMaterial color="#BA9450" roughness={0.36} metalness={0.8} />
        </mesh>
      ))}

      {/* 4 Upper Brass Coat Hooks */}
      {[0.3, 1.85, 3.4, 4.95].map((ang, i) => (
        <group key={`hk-${i}`} position={[0, 1.72, 0]} rotation={[0, ang, 0]}>
          <mesh position={[0.08, 0.03, 0]} rotation={[0, 0, -0.65]}>
            <cylinderGeometry args={[0.007, 0.009, 0.16, 8]} />
            <meshStandardMaterial color="#C6A15A" roughness={0.32} metalness={0.84} />
          </mesh>
          <mesh position={[0.14, 0.09, 0]}>
            <sphereGeometry args={[0.014, 8, 8]} />
            <meshStandardMaterial color="#D4B068" roughness={0.28} metalness={0.86} />
          </mesh>
        </group>
      ))}

      {/* Dark Charcoal Victorian Hat (Bowler / Deerstalker) Perched on Hook */}
      <group position={[0.15, 1.84, -0.05]} rotation={[0.18, 0.4, -0.35]}>
        {/* Brim */}
        <mesh position={[0, 0, 0]} scale={[1.15, 0.18, 1]}>
          <cylinderGeometry args={[0.145, 0.15, 0.04, 16]} />
          <meshStandardMaterial color="#252321" roughness={0.9} />
        </mesh>
        {/* Rounded Crown */}
        <mesh position={[0, 0.065, 0]}>
          <sphereGeometry args={[0.105, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
          <meshStandardMaterial color="#2C2926" roughness={0.88} />
        </mesh>
        {/* Subtle Ribbon Hatband */}
        <mesh position={[0, 0.024, 0]}>
          <cylinderGeometry args={[0.106, 0.108, 0.022, 16]} />
          <meshStandardMaterial color="#4A2120" roughness={0.82} />
        </mesh>
      </group>

      {/* Draped Dark Wool Victorian Greatcoat / Cape Hanging on Left Hook */}
      <group position={[-0.13, 1.24, -0.04]} rotation={[0.04, 0.25, 0.06]}>
        {/* Coat Collar & Shoulder Yoke */}
        <mesh position={[0.01, 0.44, 0]}>
          <cylinderGeometry args={[0.065, 0.13, 0.16, 12]} />
          <meshStandardMaterial color="#1C2126" roughness={0.92} />
        </mesh>
        {/* Long Draped Coat Torso & Skirt */}
        <mesh position={[-0.01, -0.04, 0]} scale={[1.05, 1, 0.72]}>
          <cylinderGeometry args={[0.12, 0.175, 0.88, 12]} />
          <meshStandardMaterial color="#181D22" roughness={0.92} />
        </mesh>
        {/* Hanging Sleeve Fold */}
        <mesh position={[-0.085, 0.08, 0.04]} rotation={[0.05, 0, 0.14]}>
          <cylinderGeometry args={[0.042, 0.036, 0.56, 10]} />
          <meshStandardMaterial color="#20262C" roughness={0.9} />
        </mesh>
      </group>

      {/* Long Victorian Walking Cane / Umbrella Resting in Lower Brass Ring */}
      <group position={[0.11, 0.48, 0.09]} rotation={[0.14, 0.2, -0.11]}>
        {/* Dark Ebony Cane / Rolled Umbrella Shaft */}
        <mesh position={[0, 0, 0]}>
          <cylinderGeometry args={[0.013, 0.01, 0.94, 10]} />
          <meshStandardMaterial color="#1F1815" roughness={0.62} />
        </mesh>
        {/* Rolled Dark Umbrella Canopy Sleeve */}
        <mesh position={[0, -0.04, 0]}>
          <cylinderGeometry args={[0.024, 0.014, 0.56, 10]} />
          <meshStandardMaterial color="#232B27" roughness={0.88} />
        </mesh>
        {/* Brass Ferrule Tip */}
        <mesh position={[0, -0.47, 0]}>
          <cylinderGeometry args={[0.009, 0.006, 0.06, 8]} />
          <meshStandardMaterial color="#C8A258" roughness={0.32} metalness={0.84} />
        </mesh>
        {/* Curved Brass Crook Handle */}
        <mesh position={[0.036, 0.47, 0]} rotation={[0, 0, 0]}>
          <torusGeometry args={[0.036, 0.011, 8, 16, Math.PI]} />
          <meshStandardMaterial color="#CFA95E" roughness={0.28} metalness={0.86} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Victorian Brass Wall Sconce Casting Warm Gaslamp Light over the Entrance Corner
 */
function BrassWallSconce({
  position,
  rotationY = Math.PI,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  const haloTex = useMemo(() => getSoftLightHaloTexture(), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Ornate Oval Brass Wall Backplate */}
      <mesh position={[0, 0, 0.012]} scale={[0.72, 1.35, 1]}>
        <cylinderGeometry args={[0.072, 0.078, 0.022, 16]} />
        <meshStandardMaterial color="#C6A056" roughness={0.32} metalness={0.84} />
      </mesh>
      {/* Curved Brass Sconce Arm */}
      <mesh position={[0, -0.02, 0.095]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.011, 0.013, 0.16, 8]} />
        <meshStandardMaterial color="#BA934B" roughness={0.34} metalness={0.84} />
      </mesh>
      <mesh position={[0, 0.025, 0.165]}>
        <cylinderGeometry args={[0.012, 0.012, 0.09, 8]} />
        <meshStandardMaterial color="#C8A258" roughness={0.3} metalness={0.86} />
      </mesh>
      {/* Glowing Frosted Amber Tulip Glass Shade */}
      <mesh position={[0, 0.11, 0.165]}>
        <cylinderGeometry args={[0.068, 0.038, 0.125, 14, 1, true]} />
        <meshStandardMaterial
          color="#FFE3B0"
          emissive="#FFB964"
          emissiveIntensity={1.95}
          roughness={0.32}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.1, 0.165]}>
        <sphereGeometry args={[0.028, 10, 10]} />
        <meshStandardMaterial
          color="#FFF3D4"
          emissive="#FFD085"
          emissiveIntensity={2.6}
          toneMapped={false}
        />
      </mesh>
      {/* Soft Cinematic Warm Gaslamp Glow Halo */}
      <sprite position={[0, 0.11, 0.19]} scale={[0.62, 0.62, 1]}>
        <spriteMaterial
          map={haloTex}
          color="#FFB65C"
          transparent
          opacity={0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
      {/* Warm Unshadowed Corner Fill Light (Wider Soft Spread onto Damask Wall & Leather Trunk) */}
      <pointLight
        position={[0, 0.02, 0.36]}
        intensity={6.6}
        distance={6.8}
        decay={1.8}
        color="#FFAE58"
      />
    </group>
  );
}

/**
 * Wispy Animated Steam Rising Gently from the Hot Porcelain Teacup on the Tea Table
 */
function TeacupSteam3D({ position }: { position: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null);
  const steamTex = useMemo(() => getSoftSteamPuffTexture(), []);
  const puffs = useMemo(
    () => [
      { phase: 0.0, sway: 0.018, speed: 0.26 },
      { phase: 0.22, sway: -0.022, speed: 0.24 },
      { phase: 0.45, sway: 0.015, speed: 0.28 },
      { phase: 0.68, sway: -0.016, speed: 0.25 },
      { phase: 0.86, sway: 0.02, speed: 0.27 },
    ],
    []
  );

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.children.forEach((child, idx) => {
      const cfg = puffs[idx];
      if (!cfg) return;
      const p = (t * cfg.speed + cfg.phase) % 1;
      child.position.y = p * 0.34;
      child.position.x = Math.sin(p * Math.PI * 2 + idx) * cfg.sway * (0.4 + p);
      child.position.z = Math.cos(p * Math.PI * 1.5 + idx) * cfg.sway * 0.6 * p;
      const s = 0.045 + p * 0.11;
      child.scale.set(s, s * 1.25, 1);
      const mat = (child as THREE.Sprite).material as THREE.SpriteMaterial;
      // Smooth fade-in then graceful dissolve
      mat.opacity = Math.sin(p * Math.PI) * 0.26;
    });
  });

  return (
    <group ref={groupRef} position={position}>
      {puffs.map((_, idx) => (
        <sprite key={idx}>
          <spriteMaterial
            map={steamTex}
            color="#F2E8D5"
            transparent
            opacity={0.18}
            depthWrite={false}
          />
        </sprite>
      ))}
    </group>
  );
}

/**
 * Classic Dark-Framed Victorian Gallery Portrait / Engraving for Museum Wall Depth
 */
function VictorianWallPicture3D({
  position,
  rotationY = Math.PI,
  size = [0.46, 0.58],
  variant = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
  size?: [number, number];
  variant?: number;
}) {
  const [w, h] = size;
  const artTex = useMemo(
    () => getVictorianGalleryArtworkTexture(variant),
    [variant]
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Outer Dark Carved Walnut & Aged Brass Frame */}
      <mesh receiveShadow>
        <boxGeometry args={[w, h, 0.032]} />
        <meshStandardMaterial color="#2C1D14" roughness={0.68} metalness={0.08} />
      </mesh>
      {/* Inner Antique Gilt Brass Fillet Trim */}
      <mesh position={[0, 0, 0.012]}>
        <boxGeometry args={[w - 0.048, h - 0.048, 0.014]} />
        <meshStandardMaterial color="#A8864A" roughness={0.42} metalness={0.68} />
      </mesh>
      {/* Dark Moody Artwork Canvas */}
      <mesh position={[0, 0, 0.022]}>
        <planeGeometry args={[w - 0.072, h - 0.072]} />
        <meshStandardMaterial
          map={artTex}
          roughness={0.78}
          metalness={0.04}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
    </group>
  );
}

/**
 * Sculpted Figure-8 Stradivarius Violin built with THREE.Shape + ExtrudeGeometry (bevelEnabled)
 * Includes carved f-holes CanvasTexture, ebony fingerboard, bridge, tailpiece, chinrest, scroll & 4 metal strings
 */
function SherlockViolin({
  position,
  rotation = [-0.26, 0.58, 0.12],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const fHoleTex = useMemo(() => getViolinFHoleTexture(), []);

  // Classic symmetrical figure-8 violin silhouette with pinched C-bout waist
  const bodyGeometry = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.02);
    // Right half: bottom curve -> lower bout -> C-bout waist -> upper bout -> neck root
    s.bezierCurveTo(0.085, 0.02, 0.128, 0.072, 0.122, 0.145);
    s.bezierCurveTo(0.118, 0.195, 0.068, 0.21, 0.066, 0.248); // C-bout waist pinch
    s.bezierCurveTo(0.068, 0.285, 0.106, 0.302, 0.102, 0.352);
    s.bezierCurveTo(0.098, 0.402, 0.056, 0.43, 0, 0.432);
    // Left half mirrored back down to bottom button
    s.bezierCurveTo(-0.056, 0.43, -0.098, 0.402, -0.102, 0.352);
    s.bezierCurveTo(-0.106, 0.302, -0.068, 0.285, -0.066, 0.248);
    s.bezierCurveTo(-0.068, 0.21, -0.118, 0.195, -0.122, 0.145);
    s.bezierCurveTo(-0.128, 0.072, -0.085, 0.02, 0, 0.02);

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.044,
      bevelEnabled: true,
      bevelThickness: 0.011,
      bevelSize: 0.009,
      bevelSegments: 3,
      curveSegments: 18,
    });
    // Center along Z so front soundboard faces +Z cleanly
    geo.translate(0, 0, -0.022);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      bodyGeometry.dispose();
    };
  }, [bodyGeometry]);

  return (
    <group position={position} rotation={rotation}>
      {/* Extruded Figure-8 Warm Varnished Mahogany/Spruce Violin Body */}
      <mesh geometry={bodyGeometry} receiveShadow>
        <meshStandardMaterial
          color="#7E3316"
          roughness={0.34}
          metalness={0.08}
        />
      </mesh>

      {/* Paired Classic Carved F-Holes on Front Soundboard */}
      <mesh position={[0, 0.232, 0.0345]}>
        <planeGeometry args={[0.155, 0.14]} />
        <meshBasicMaterial
          map={fHoleTex}
          transparent
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      {/* Ebony End Button, Tailpiece & Contoured Chinrest */}
      <mesh position={[0, 0.015, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.016, 8]} />
        <meshStandardMaterial color="#15110E" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.115, 0.038]} rotation={[0.05, 0, 0]}>
        <boxGeometry args={[0.034, 0.115, 0.011]} />
        <meshStandardMaterial color="#16120F" roughness={0.38} />
      </mesh>
      <mesh position={[-0.062, 0.082, 0.036]} scale={[1.18, 0.82, 0.45]}>
        <sphereGeometry args={[0.036, 12, 8]} />
        <meshStandardMaterial color="#1D1612" roughness={0.44} />
      </mesh>

      {/* Pale Carved Maple Bridge */}
      <mesh position={[0, 0.214, 0.044]}>
        <boxGeometry args={[0.048, 0.014, 0.022]} />
        <meshStandardMaterial color="#DFC390" roughness={0.76} />
      </mesh>

      {/* Maple Neck & Long Glossy Ebony Fingerboard */}
      <mesh position={[0, 0.54, 0.004]}>
        <boxGeometry args={[0.024, 0.24, 0.024]} />
        <meshStandardMaterial color="#9A592E" roughness={0.54} />
      </mesh>
      <mesh position={[0, 0.47, 0.034]} rotation={[-0.02, 0, 0]}>
        <boxGeometry args={[0.029, 0.36, 0.01]} />
        <meshStandardMaterial color="#14110E" roughness={0.36} />
      </mesh>

      {/* Pegbox, Carved Scroll Head & 4 Ebony Tuning Pegs */}
      <mesh position={[0, 0.685, 0.002]} rotation={[-0.12, 0, 0]}>
        <boxGeometry args={[0.024, 0.085, 0.022]} />
        <meshStandardMaterial color="#652812" roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.742, 0.006]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.016, 0.0085, 8, 14]} />
        <meshStandardMaterial color="#652812" roughness={0.42} />
      </mesh>
      {[0.655, 0.675, 0.695, 0.715].map((py, i) => (
        <mesh
          key={i}
          position={[i % 2 === 0 ? -0.026 : 0.026, py, 0.002]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.0045, 0.0035, 0.032, 6]} />
          <meshStandardMaterial color="#16120F" roughness={0.42} />
        </mesh>
      ))}

      {/* 4 Fine Metallic Strings Running from Tailpiece over Bridge to Pegbox */}
      {[-0.0105, -0.0035, 0.0035, 0.0105].map((sx, i) => (
        <mesh key={i} position={[sx, 0.405, 0.049]}>
          <boxGeometry args={[0.0016, 0.51, 0.0016]} />
          <meshStandardMaterial color="#E6DCC4" roughness={0.26} metalness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Pernambuco Violin Bow resting flat & naturally on the Tea Table beside the Magnifying Glass
 */
function SherlockViolinBow({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Warm Pernambuco Bow Stick */}
      <mesh position={[0, 0.008, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.0038, 0.0052, 0.54, 8]} />
        <meshStandardMaterial color="#632915" roughness={0.46} />
      </mesh>
      {/* Horsehair Ribbon */}
      <mesh position={[0, 0.003, 0.011]}>
        <boxGeometry args={[0.5, 0.0022, 0.0055]} />
        <meshStandardMaterial color="#F2EBD8" roughness={0.84} />
      </mesh>
      {/* Ebony Frog & Brass Ferrule */}
      <mesh position={[-0.22, 0.007, 0.005]}>
        <boxGeometry args={[0.042, 0.012, 0.014]} />
        <meshStandardMaterial color="#181310" roughness={0.42} />
      </mesh>
      <mesh position={[-0.275, 0.008, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.0055, 0.0055, 0.016, 8]} />
        <meshStandardMaterial color="#CFA95E" roughness={0.3} metalness={0.85} />
      </mesh>
    </group>
  );
}

/**
 * Vintage Leather Travel Trunk with Brass Straps & Metal Clasps (under Coat Rack)
 */
function VintageLeatherTrunk({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  const leather = useMemo(() => getLeatherTextures(), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Main Rubbed Leather Chest Body */}
      <RoundedBox
        args={[0.84, 0.4, 0.44]}
        radius={0.025}
        smoothness={3}
        position={[0, 0.21, 0]}
        receiveShadow
      >
        <meshStandardMaterial
          color="#4A2918"
          bumpMap={leather.bumpMap}
          bumpScale={0.01}
          roughness={0.68}
          metalness={0.06}
        />
      </RoundedBox>
      {/* Slightly Domed Hinged Trunk Lid */}
      <RoundedBox
        args={[0.86, 0.09, 0.46]}
        radius={0.028}
        smoothness={3}
        position={[0, 0.44, 0]}
        receiveShadow
      >
        <meshStandardMaterial color="#54301D" roughness={0.64} metalness={0.06} />
      </RoundedBox>

      {/* Two Vertical Leather & Brass Reinforcement Straps */}
      {[-0.24, 0.24].map((sx, i) => (
        <group key={i} position={[sx, 0.25, 0]}>
          <mesh>
            <boxGeometry args={[0.055, 0.49, 0.47]} />
            <meshStandardMaterial color="#2C170D" roughness={0.74} />
          </mesh>
          {/* Brass Buckle on Front Face */}
          <mesh position={[0, -0.02, -0.238]}>
            <boxGeometry args={[0.068, 0.055, 0.014]} />
            <meshStandardMaterial color="#C8A258" roughness={0.32} metalness={0.84} />
          </mesh>
        </group>
      ))}

      {/* Central Brass Lock Plate & Keyhole Hasp */}
      <mesh position={[0, 0.37, -0.232]}>
        <boxGeometry args={[0.085, 0.095, 0.016]} />
        <meshStandardMaterial color="#CFA95E" roughness={0.28} metalness={0.86} />
      </mesh>
      <mesh position={[0, 0.36, -0.242]}>
        <boxGeometry args={[0.012, 0.024, 0.008]} />
        <meshStandardMaterial color="#140D09" roughness={0.95} />
      </mesh>

      {/* 8 Brass Corner Guard Protectors */}
      {[-0.42, 0.42].map((cx) =>
        [-0.22, 0.22].map((cz) => (
          <mesh
            key={`${cx}-${cz}`}
            position={[cx, 0.45, cz]}
          >
            <boxGeometry args={[0.055, 0.06, 0.055]} />
            <meshStandardMaterial color="#C49D54" roughness={0.34} metalness={0.84} />
          </mesh>
        ))
      )}
    </group>
  );
}

/**
 * Low Victorian Wooden Sideboard Cabinet (Entrance Corner: Brass Letter Tray + Envelopes + Antique Globe)
 */
function EntranceLowSideboard({
  position,
  rotationY = Math.PI / 2,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  const walnut = useMemo(() => getWalnutPbrTextures(), []);
  const globeTex = useMemo(() => getAntiqueGlobeTexture(), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Main Walnut Cabinet Carcass */}
      <mesh position={[0, 0.4, 0]} receiveShadow>
        <boxGeometry args={[0.82, 0.68, 0.4]} />
        <meshStandardMaterial map={walnut.map} roughness={0.72} metalness={0.06} />
      </mesh>
      {/* Overhanging Molded Top Slab (top at y = 0.78) */}
      <mesh position={[0, 0.76, 0.01]} receiveShadow>
        <boxGeometry args={[0.88, 0.045, 0.44]} />
        <meshStandardMaterial map={walnut.map} roughness={0.64} metalness={0.08} />
      </mesh>
      {/* 4 Short Turned Feet */}
      {[
        [-0.36, 0.03, -0.15],
        [0.36, 0.03, -0.15],
        [-0.36, 0.03, 0.15],
        [0.36, 0.03, 0.15],
      ].map(([fx, fy, fz], i) => (
        <mesh key={i} position={[fx, fy, fz]}>
          <cylinderGeometry args={[0.025, 0.018, 0.06, 8]} />
          <meshStandardMaterial map={walnut.map} roughness={0.72} />
        </mesh>
      ))}
      {/* 2 Recessed Front Cabinet Door Panels + Brass Knobs */}
      {[-0.2, 0.2].map((dx, i) => (
        <group key={i} position={[dx, 0.4, 0.204]}>
          <mesh>
            <boxGeometry args={[0.34, 0.52, 0.016]} />
            <meshStandardMaterial color="#251711" roughness={0.76} />
          </mesh>
          <mesh position={[i === 0 ? 0.12 : -0.12, 0.02, 0.018]}>
            <sphereGeometry args={[0.014, 10, 10]} />
            <meshStandardMaterial color="#CFA95E" roughness={0.3} metalness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Tabletop Brass Letter Tray + Vintage Envelopes (Left Side) */}
      <group position={[-0.18, 0.79, 0.02]}>
        <mesh>
          <boxGeometry args={[0.3, 0.02, 0.22]} />
          <meshStandardMaterial color="#BF9952" roughness={0.36} metalness={0.8} />
        </mesh>
        <mesh position={[-0.02, 0.016, 0.01]} rotation={[0, 0.12, 0]}>
          <boxGeometry args={[0.2, 0.01, 0.13]} />
          <meshStandardMaterial color="#EFE3C6" roughness={0.92} />
        </mesh>
        <mesh position={[0.02, 0.025, -0.02]} rotation={[0, -0.18, 0]}>
          <boxGeometry args={[0.19, 0.008, 0.12]} />
          <meshStandardMaterial color="#E6D6B4" roughness={0.92} />
        </mesh>
        <mesh position={[0.02, 0.031, -0.02]}>
          <cylinderGeometry args={[0.016, 0.018, 0.005, 12]} />
          <meshStandardMaterial color="#8F1D22" roughness={0.44} />
        </mesh>
      </group>

      {/* Tabletop Antique Brass-Meridian Globe (Right Side) */}
      <group position={[0.21, 0.785, -0.02]}>
        <mesh position={[0, 0.018, 0]}>
          <cylinderGeometry args={[0.085, 0.1, 0.032, 14]} />
          <meshStandardMaterial map={walnut.map} roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.095, 0]}>
          <cylinderGeometry args={[0.014, 0.02, 0.13, 10]} />
          <meshStandardMaterial color="#C6A15A" roughness={0.34} metalness={0.82} />
        </mesh>
        <mesh position={[0, 0.24, 0]} rotation={[0, 0.4, 0.28]}>
          <torusGeometry args={[0.132, 0.008, 8, 24]} />
          <meshStandardMaterial color="#CFA95E" roughness={0.3} metalness={0.85} />
        </mesh>
        <mesh position={[0, 0.24, 0]} rotation={[0.22, 1.35, 0]}>
          <sphereGeometry args={[0.118, 22, 18]} />
          <meshStandardMaterial map={globeTex} roughness={0.6} metalness={0.08} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Dedicated Victorian Chemistry Table (Separate from Desk)
 * Scorched dark oak top, 6-tube rack, glowing amber & moss flasks, brass spirit lamp, open notebook & hanging reagent shelf
 */
function VictorianChemistryTable({
  position,
  rotationY = -Math.PI / 2,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  const walnut = useMemo(() => getWalnutPbrTextures(), []);
  const scorchedTop = useMemo(() => getScorchedChemTableTexture(), []);
  const journalTex = useMemo(() => getLeatherJournalTexture(), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Dark Scorched & Acid-Stained Oak Workbench Top (y = 0.80) */}
      <mesh position={[0, 0.8, 0]} receiveShadow>
        <boxGeometry args={[1.5, 0.055, 0.6]} />
        <meshStandardMaterial
          map={scorchedTop}
          bumpMap={walnut.bumpMap}
          bumpScale={0.01}
          roughness={0.76}
          metalness={0.05}
        />
      </mesh>
      {/* Lower Apron Frame & Cross-Shelf */}
      <mesh position={[0, 0.72, 0]}>
        <boxGeometry args={[1.38, 0.1, 0.5]} />
        <meshStandardMaterial map={walnut.map} roughness={0.74} />
      </mesh>
      <mesh position={[0, 0.22, 0]} receiveShadow>
        <boxGeometry args={[1.36, 0.032, 0.46]} />
        <meshStandardMaterial map={walnut.map} roughness={0.76} />
      </mesh>
      {/* 4 Sturdy Turned Workbench Legs */}
      {[
        [-0.66, 0.39, -0.23],
        [0.66, 0.39, -0.23],
        [-0.66, 0.39, 0.23],
        [0.66, 0.39, 0.23],
      ].map(([lx, ly, lz], i) => (
        <mesh key={i} position={[lx, ly, lz]}>
          <boxGeometry args={[0.06, 0.78, 0.06]} />
          <meshStandardMaterial map={walnut.map} roughness={0.74} />
        </mesh>
      ))}
      {/* Extra Reagent Jug & Crate on Lower Shelf */}
      <mesh position={[-0.42, 0.34, 0]}>
        <cylinderGeometry args={[0.068, 0.078, 0.2, 12]} />
        <meshStandardMaterial color="#6B3B16" roughness={0.28} transparent opacity={0.82} />
      </mesh>
      <mesh position={[0.38, 0.31, 0]}>
        <boxGeometry args={[0.32, 0.16, 0.24]} />
        <meshStandardMaterial map={walnut.map} roughness={0.82} />
      </mesh>

      {/* === 1. WOODEN TEST TUBE RACK WITH 6 GLASS REAGENT TUBES === */}
      <group position={[-0.46, 0.828, -0.06]} rotation={[0, 0.12, 0]}>
        <mesh position={[0, 0.008, 0]}>
          <boxGeometry args={[0.3, 0.016, 0.062]} />
          <meshStandardMaterial map={walnut.map} roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.095, 0]}>
          <boxGeometry args={[0.3, 0.012, 0.052]} />
          <meshStandardMaterial map={walnut.map} roughness={0.72} />
        </mesh>
        {[-0.135, 0.135].map((rx, i) => (
          <mesh key={i} position={[rx, 0.052, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 0.09, 8]} />
            <meshStandardMaterial color="#B8914B" roughness={0.36} metalness={0.78} />
          </mesh>
        ))}
        {[
          { x: -0.1, liq: '#C67B28', h: 0.068 },
          { x: -0.06, liq: '#2E7856', h: 0.082 },
          { x: -0.02, liq: '#8B2632', h: 0.052 },
          { x: 0.02, liq: '#38648C', h: 0.074 },
          { x: 0.06, liq: '#B89A2C', h: 0.06 },
          { x: 0.1, liq: '#3E6E4A', h: 0.048 },
        ].map((tube, tIdx) => (
          <group key={tIdx} position={[tube.x, 0.016, 0]}>
            <mesh position={[0, 0.07, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.14, 10]} />
              <meshStandardMaterial
                color="#DCE9E7"
                roughness={0.14}
                metalness={0.18}
                transparent
                opacity={0.44}
              />
            </mesh>
            <mesh position={[0, tube.h / 2 + 0.005, 0]}>
              <cylinderGeometry args={[0.0076, 0.0076, tube.h, 8]} />
              <meshStandardMaterial
                color={tube.liq}
                emissive={tube.liq}
                emissiveIntensity={0.38}
                roughness={0.22}
                transparent
                opacity={0.86}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* === 2. GLOWING AMBER & MOSS-GREEN ERLENMEYER & FLORENCE FLASKS === */}
      {/* Large Amber Erlenmeyer Conical Flask */}
      <group position={[-0.08, 0.828, -0.08]}>
        <mesh position={[0, 0.056, 0]}>
          <coneGeometry args={[0.062, 0.112, 14]} />
          <meshStandardMaterial
            color="#D98B2B"
            emissive="#C87218"
            emissiveIntensity={0.45}
            roughness={0.14}
            metalness={0.18}
            transparent
            opacity={0.74}
          />
        </mesh>
        <mesh position={[0, 0.132, 0]}>
          <cylinderGeometry args={[0.016, 0.019, 0.056, 10]} />
          <meshStandardMaterial color="#DFCCA8" roughness={0.14} transparent opacity={0.48} />
        </mesh>
      </group>

      {/* Moss-Green Round-Bottom Florence Flask */}
      <group position={[0.06, 0.828, -0.14]}>
        <mesh position={[0, 0.052, 0]}>
          <sphereGeometry args={[0.054, 14, 12]} />
          <meshStandardMaterial
            color="#2E7553"
            emissive="#1E6B44"
            emissiveIntensity={0.42}
            roughness={0.14}
            metalness={0.18}
            transparent
            opacity={0.76}
          />
        </mesh>
        <mesh position={[0, 0.128, 0]}>
          <cylinderGeometry args={[0.014, 0.016, 0.068, 10]} />
          <meshStandardMaterial color="#B5D4C2" roughness={0.14} transparent opacity={0.48} />
        </mesh>
      </group>

      {/* Small Amber Reagent Bottle with Cork Stopper */}
      <group position={[0.16, 0.828, -0.04]}>
        <mesh position={[0, 0.042, 0]}>
          <boxGeometry args={[0.054, 0.084, 0.054]} />
          <meshStandardMaterial
            color="#9B5218"
            emissive="#7A380C"
            emissiveIntensity={0.28}
            roughness={0.18}
            transparent
            opacity={0.82}
          />
        </mesh>
        <mesh position={[0, 0.095, 0]}>
          <cylinderGeometry args={[0.012, 0.014, 0.022, 8]} />
          <meshStandardMaterial color="#9B5218" roughness={0.18} transparent opacity={0.8} />
        </mesh>
        <mesh position={[0, 0.112, 0]}>
          <cylinderGeometry args={[0.011, 0.009, 0.018, 8]} />
          <meshStandardMaterial color="#A88255" roughness={0.92} />
        </mesh>
      </group>

      {/* === 3. BRASS SPIRIT LAMP (ĐÈN CỒN ĐỒNG) WITH SOFT BLUE-AMBER FLAME === */}
      <group position={[-0.14, 0.828, 0.12]}>
        {/* Faceted Brass Alcohol Reservoir */}
        <mesh position={[0, 0.036, 0]}>
          <cylinderGeometry args={[0.042, 0.054, 0.072, 14]} />
          <meshStandardMaterial color="#CCA55A" roughness={0.3} metalness={0.86} />
        </mesh>
        {/* Brass Wick Collar */}
        <mesh position={[0, 0.082, 0]}>
          <cylinderGeometry args={[0.014, 0.02, 0.024, 10]} />
          <meshStandardMaterial color="#D6B268" roughness={0.26} metalness={0.88} />
        </mesh>
        {/* Small Glowing Spirit Lamp Flame (Blue-Amber Tip) */}
        <mesh position={[0, 0.106, 0]}>
          <coneGeometry args={[0.011, 0.036, 10]} />
          <meshStandardMaterial
            color="#FFE6A8"
            emissive="#FFAD42"
            emissiveIntensity={2.6}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0.098, 0]}>
          <sphereGeometry args={[0.009, 8, 8]} />
          <meshStandardMaterial
            color="#7CC2FF"
            emissive="#4CA4FF"
            emissiveIntensity={2.2}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* === 4. OPEN LAB NOTEBOOK === */}
      <mesh position={[0.45, 0.838, 0.06]} rotation={[0, -0.18, 0]}>
        <boxGeometry args={[0.36, 0.018, 0.26]} />
        <meshStandardMaterial map={journalTex} roughness={0.9} />
      </mesh>

      {/* === 5. HANGING WOODEN REAGENT SHELF ON WALL ABOVE CHEMISTRY TABLE === */}
      <group position={[0, 1.66, -0.22]}>
        <mesh receiveShadow>
          <boxGeometry args={[1.18, 0.038, 0.18]} />
          <meshStandardMaterial map={walnut.map} roughness={0.72} metalness={0.05} />
        </mesh>
        {/* Two Carved Wall Brackets */}
        {[-0.44, 0.44].map((bx, i) => (
          <mesh key={i} position={[bx, -0.075, -0.04]}>
            <boxGeometry args={[0.032, 0.13, 0.1]} />
            <meshStandardMaterial map={walnut.map} roughness={0.74} />
          </mesh>
        ))}
        {/* 6 Dark Apothecary Bottles on Hanging Shelf */}
        {[
          { x: -0.42, col: '#5C3114', h: 0.14, r: 0.032 },
          { x: -0.26, col: '#1C3F30', h: 0.17, r: 0.036 },
          { x: -0.08, col: '#1A2B48', h: 0.13, r: 0.028 },
          { x: 0.08, col: '#6E3C16', h: 0.16, r: 0.034 },
          { x: 0.25, col: '#4A1922', h: 0.14, r: 0.03 },
          { x: 0.42, col: '#224536', h: 0.15, r: 0.032 },
        ].map((btl, bIdx) => (
          <group key={bIdx} position={[btl.x, 0.02, 0]}>
            <mesh position={[0, btl.h / 2, 0]}>
              <cylinderGeometry args={[btl.r, btl.r, btl.h, 10]} />
              <meshStandardMaterial
                color={btl.col}
                roughness={0.22}
                metalness={0.18}
                transparent
                opacity={0.86}
              />
            </mesh>
            <mesh position={[0, btl.h + 0.016, 0]}>
              <cylinderGeometry args={[btl.r * 0.42, btl.r * 0.48, 0.026, 8]} />
              <meshStandardMaterial color={btl.col} roughness={0.22} transparent opacity={0.84} />
            </mesh>
            <mesh position={[0, btl.h + 0.034, 0]}>
              <cylinderGeometry args={[btl.r * 0.36, btl.r * 0.32, 0.016, 8]} />
              <meshStandardMaterial color="#9E7B52" roughness={0.92} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/**
 * Cord-Tied Vintage Book Stack
 */
function CordTiedBookStack({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.025, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.32, 0.05, 0.22]} />
        <meshStandardMaterial color="#582125" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.072, 0]} rotation={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.29, 0.044, 0.21]} />
        <meshStandardMaterial color="#273D32" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.114, 0]} rotation={[0, -0.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.26, 0.04, 0.19]} />
        <meshStandardMaterial color="#6D5031" roughness={0.82} />
      </mesh>
      {/* Twine cord tied around book stack */}
      <mesh position={[0, 0.068, 0]}>
        <boxGeometry args={[0.014, 0.145, 0.23]} />
        <meshStandardMaterial color="#C9B48B" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.068, 0]}>
        <boxGeometry args={[0.33, 0.145, 0.014]} />
        <meshStandardMaterial color="#C9B48B" roughness={0.95} />
      </mesh>
    </group>
  );
}

/**
 * Victorian Brass Chandelier suspended from Coffered Ceiling
 */
function VictorianChandelier() {
  return (
    <group position={[0, 3.25, -0.25]}>
      {/* Ceiling Medallion & Brass Chain */}
      <mesh position={[0, 0.84, 0]}>
        <cylinderGeometry args={[0.18, 0.14, 0.06, 20]} />
        <meshStandardMaterial color="#B59150" roughness={0.42} metalness={0.72} />
      </mesh>
      <mesh position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.016, 0.016, 0.78, 10]} />
        <meshStandardMaterial color="#9E7B42" roughness={0.42} metalness={0.75} />
      </mesh>
      {/* Central Brass Hub */}
      <mesh position={[0, 0.02, 0]} castShadow>
        <sphereGeometry args={[0.09, 16, 16]} />
        <meshStandardMaterial color="#C29C56" roughness={0.35} metalness={0.82} />
      </mesh>
      {/* 4 Sweeping Brass Arms + Glowing Frosted Amber Glass Globes */}
      {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang, i) => (
        <group key={i} rotation={[0, ang + Math.PI / 4, 0]}>
          <mesh position={[0.24, 0.04, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, 0.46, 8]} />
            <meshStandardMaterial color="#BA9450" roughness={0.35} metalness={0.8} />
          </mesh>
          <mesh position={[0.46, 0.11, 0]}>
            <sphereGeometry args={[0.082, 16, 16]} />
            <meshStandardMaterial
              color="#FFE6B8"
              emissive="#FFC678"
              emissiveIntensity={2.3}
              roughness={0.3}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      <pointLight
        position={[0, -0.1, 0]}
        intensity={13.5}
        distance={14}
        decay={2}
        color="#FFC880"
      />
    </group>
  );
}

/**
 * Engraved Brass Shelf Plaque
 */
function BrassShelfPlaque3D({
  label,
  position,
  isFocused,
  onClick,
}: {
  label: string;
  position: [number, number, number];
  isFocused: boolean;
  onClick: () => void;
}) {
  const tex = useMemo(
    () => getEngravedBrassPlaqueTexture(label, isFocused),
    [label, isFocused]
  );

  return (
    <group
      position={position}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        document.body.style.cursor = 'auto';
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (e.delta > 5) return;
        onClick();
      }}
    >
      <mesh castShadow>
        <boxGeometry args={[0.48, 0.095, 0.016]} />
        <meshStandardMaterial color="#B5904F" roughness={0.38} metalness={0.78} />
      </mesh>
      <mesh position={[0, 0, 0.011]}>
        <planeGeometry args={[0.45, 0.084]} />
        <meshStandardMaterial
          map={tex}
          roughness={0.44}
          metalness={0.62}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
    </group>
  );
}

/**
 * Individual Interactive Book on Victorian Walnut Bookcase
 * - Stops pointer/click propagation so interacting with a book NEVER bubbles to the bookshelf frame
 * - Hover smoothly pulls the book forward along +Z, switches cursor to pointer, and shows book title tooltip
 * - Click directly opens /book/:slug without triggering the bookshelf catalog modal
 */
function RoomBook3D({
  book,
  fallbackIndex,
  position,
  dims,
  onOpenBook,
  onHoverChange,
}: {
  book: Book;
  fallbackIndex: number;
  position: [number, number, number];
  dims: { width: number; height: number; depth: number };
  onOpenBook: (book: Book) => void;
  onHoverChange?: (hovered: boolean) => void;
}) {
  const pullRef = useRef<THREE.Group>(null);
  const hoveredRef = useRef(false);
  const [hovered, setHovered] = useState(false);

  const spineColor =
    book.spineColor ||
    VICTORIAN_SPINES[fallbackIndex % VICTORIAN_SPINES.length];
  const spineTextColor = book.spineTextColor || '#EFE2C4';

  const spineTexture = useMemo(
    () => getBookSpineTexture(book.title, spineColor, spineTextColor),
    [book.title, spineColor, spineTextColor]
  );
  const pageEdgeTexture = useMemo(() => getPageEdgeTexture(), []);

  const materials = useMemo(() => {
    const coverMat = new THREE.MeshStandardMaterial({
      color: spineColor,
      roughness: 0.78,
      metalness: 0.06,
    });
    const spineMat = new THREE.MeshStandardMaterial({
      map: spineTexture,
      roughness: 0.72,
      metalness: 0.1,
    });
    const pagesMat = new THREE.MeshStandardMaterial({
      map: pageEdgeTexture,
      color: '#DFD0B0',
      roughness: 0.92,
      metalness: 0,
    });
    return [coverMat, coverMat, pagesMat, pagesMat, spineMat, pagesMat];
  }, [spineColor, spineTexture, pageEdgeTexture]);

  useEffect(() => {
    return () => {
      if (hoveredRef.current) {
        document.body.style.cursor = 'auto';
      }
    };
  }, []);

  useFrame((_, delta) => {
    if (!pullRef.current) return;
    const speed = Math.min(1, delta * 10);
    const targetZ = hoveredRef.current ? 0.13 : 0;
    pullRef.current.position.z = THREE.MathUtils.lerp(
      pullRef.current.position.z,
      targetZ,
      speed
    );
  });

  const typeLabel =
    book.type === 'long'
      ? `Truyện dài · ${book.chapterCount || 1} chương`
      : 'Truyện ngắn';

  return (
    <group position={position}>
      <group ref={pullRef}>
        <mesh
          receiveShadow
          material={materials}
          onPointerOver={(e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            hoveredRef.current = true;
            setHovered(true);
            onHoverChange?.(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={(e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            hoveredRef.current = false;
            setHovered(false);
            onHoverChange?.(false);
            document.body.style.cursor = 'auto';
          }}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            if (e.delta > 5) return;
            if (!book?.slug) return;
            hoveredRef.current = false;
            setHovered(false);
            document.body.style.cursor = 'auto';
            // Defer navigation by 1 tick so R3F finishes dispatching the WebGL pointer event before Canvas unmounts
            window.setTimeout(() => onOpenBook(book), 0);
          }}
        >
          <boxGeometry args={[dims.width, dims.height, dims.depth]} />
        </mesh>

        {hovered && (
          <Html
            position={[0, dims.height / 2 + 0.13, dims.depth / 2 + 0.08]}
            center
            zIndexRange={[30, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <div className="animate-popover-in w-52 border border-[#C6A468]/80 bg-[#181310]/95 px-3 py-2 text-left text-[#F3E8D0] shadow-xl backdrop-blur-sm">
              <p className="font-display text-[15px] font-semibold leading-snug text-[#F6EBD4]">
                {book.title}
              </p>
              <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[#C7B69B]">
                <span className="font-medium text-[#E0C28A]">{typeLabel}</span>
                <span>{formatReadingTime(book.content)}</span>
              </div>
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}

/**
 * Brass-Framed OC Portrait on the Sherlock Evidence Board
 */
function EvidenceBoardPortrait({
  oc,
  index,
  position,
  isInteractive,
  isSelected,
  onSelectOc,
  onZoomToRegulars,
}: {
  oc: CharacterOC;
  index: number;
  position: [number, number, number];
  isInteractive: boolean;
  isSelected: boolean;
  onSelectOc: (oc: CharacterOC) => void;
  onZoomToRegulars: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const portraitTex = useMemo(
    () => getVictorianOcPortraitTexture(oc, index),
    [oc, index]
  );

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const speed = Math.min(1, delta * 9);
    const liftX = isSelected || (hovered && isInteractive) ? 0.045 : 0;
    groupRef.current.position.x = THREE.MathUtils.lerp(
      groupRef.current.position.x,
      position[0] + liftX,
      speed
    );
  });

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={[0, Math.PI / 2, 0]}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (isInteractive) onSelectOc(oc);
        else onZoomToRegulars();
      }}
    >
      {/* Antique Brass Portrait Frame */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.52, 0.62, 0.024]} />
        <meshStandardMaterial
          color={isSelected ? '#DFBE7E' : '#B08D4E'}
          roughness={0.38}
          metalness={0.75}
        />
      </mesh>
      <mesh position={[0, 0, 0.015]}>
        <planeGeometry args={[0.45, 0.55]} />
        <meshStandardMaterial
          map={portraitTex}
          roughness={0.85}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
      {/* Crimson Evidence Pin at top center */}
      <mesh position={[0, 0.28, 0.022]} castShadow>
        <sphereGeometry args={[0.018, 12, 12]} />
        <meshStandardMaterial color="#8F1D22" roughness={0.45} metalness={0.15} />
      </mesh>
    </group>
  );
}

/**
 * Thin Crimson Investigation String linking Evidence Board portraits
 */
function RedEvidenceString({
  from,
  to,
}: {
  from: [number, number, number];
  to: [number, number, number];
}) {
  const geo = useMemo(() => {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const mid = start.clone().lerp(end, 0.5);
    mid.y -= 0.06; // subtle natural gravity sag
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    return new THREE.TubeGeometry(curve, 16, 0.0045, 6, false);
  }, [from, to]);

  return (
    <mesh geometry={geo}>
      <meshStandardMaterial color="#9E1B22" roughness={0.72} metalness={0.05} />
    </mesh>
  );
}

/**
 * High-Detail 3D Victorian 221B Baker Street Entrance Door
 * - Stepped architrave casing, top cornice lintel & floor plinth blocks
 * - True 3D recessed lower wood panels with bolection moldings
 * - Upper 6-pane frosted/stained Victorian glass (meshPhysicalMaterial) with cool hallway light glow
 * - Antique brass escutcheon plate, Victorian lever handle, keyhole & 3 barrel hinges
 */
function VictorianEntranceDoor({
  position,
  rotationY = Math.PI,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  const walnut = useMemo(() => getWalnutPbrTextures(), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* === 1. STEPPED ARCHITRAVE FRAME, LINTEL & FLOOR PLINTH BLOCKS === */}
      <mesh position={[-0.605, 1.41, 0.052]} castShadow receiveShadow>
        <boxGeometry args={[0.045, 2.82, 0.1]} />
        <meshStandardMaterial
          map={walnut.map}
          bumpMap={walnut.bumpMap}
          bumpScale={0.01}
          roughness={0.68}
          metalness={0.06}
        />
      </mesh>
      <mesh position={[0.605, 1.41, 0.052]} castShadow receiveShadow>
        <boxGeometry args={[0.045, 2.82, 0.1]} />
        <meshStandardMaterial
          map={walnut.map}
          bumpMap={walnut.bumpMap}
          bumpScale={0.01}
          roughness={0.68}
          metalness={0.06}
        />
      </mesh>
      <mesh position={[0, 2.805, 0.052]} castShadow receiveShadow>
        <boxGeometry args={[1.26, 0.05, 0.1]} />
        <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.06} />
      </mesh>

      {/* Outer Stepped Architrave Casing (Left & Right, resting on plinth blocks) */}
      <mesh position={[-0.675, 1.54, 0.072]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 2.64, 0.072]} />
        <meshStandardMaterial
          map={walnut.map}
          bumpMap={walnut.bumpMap}
          bumpScale={0.012}
          roughness={0.65}
          metalness={0.06}
        />
      </mesh>
      <mesh position={[0.675, 1.54, 0.072]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 2.64, 0.072]} />
        <meshStandardMaterial
          map={walnut.map}
          bumpMap={walnut.bumpMap}
          bumpScale={0.012}
          roughness={0.65}
          metalness={0.06}
        />
      </mesh>
      {/* Stepped Inner Architrave Fillet Trim */}
      <mesh position={[-0.63, 1.54, 0.095]} castShadow>
        <boxGeometry args={[0.032, 2.64, 0.032]} />
        <meshStandardMaterial color="#3A251B" roughness={0.64} metalness={0.06} />
      </mesh>
      <mesh position={[0.63, 1.54, 0.095]} castShadow>
        <boxGeometry args={[0.032, 2.64, 0.032]} />
        <meshStandardMaterial color="#3A251B" roughness={0.64} metalness={0.06} />
      </mesh>

      {/* 2 Floor-Touching Plinth Blocks at Bottom Corners (y = 0 to 0.22) */}
      {[-0.675, 0.675].map((px, i) => (
        <group key={i} position={[px, 0.11, 0.084]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.155, 0.22, 0.096]} />
            <meshStandardMaterial
              map={walnut.map}
              roughness={0.66}
              metalness={0.06}
            />
          </mesh>
          <mesh position={[0, 0.116, 0.004]} castShadow>
            <boxGeometry args={[0.165, 0.018, 0.104]} />
            <meshStandardMaterial color="#3B261C" roughness={0.62} metalness={0.06} />
          </mesh>
        </group>
      ))}

      {/* Sculpted Victorian Top Frieze & Crown Cornice Lintel */}
      <mesh position={[0, 2.89, 0.078]} castShadow receiveShadow>
        <boxGeometry args={[1.52, 0.12, 0.088]} />
        <meshStandardMaterial map={walnut.map} roughness={0.65} metalness={0.06} />
      </mesh>
      <mesh position={[0, 2.985, 0.105]} castShadow receiveShadow>
        <boxGeometry args={[1.64, 0.075, 0.145]} />
        <meshStandardMaterial map={walnut.map} roughness={0.62} metalness={0.06} />
      </mesh>

      {/* === 2. TRUE 3D MULTI-PART DOOR LEAF (STILES & RAILS) === */}
      <mesh position={[-0.505, 1.4, 0.052]} castShadow receiveShadow>
        <boxGeometry args={[0.16, 2.76, 0.062]} />
        <meshStandardMaterial
          map={walnut.map}
          bumpMap={walnut.bumpMap}
          bumpScale={0.012}
          roughnessMap={walnut.roughnessMap}
          roughness={0.68}
          metalness={0.06}
        />
      </mesh>
      <mesh position={[0.505, 1.4, 0.052]} castShadow receiveShadow>
        <boxGeometry args={[0.16, 2.76, 0.062]} />
        <meshStandardMaterial
          map={walnut.map}
          bumpMap={walnut.bumpMap}
          bumpScale={0.012}
          roughnessMap={walnut.roughnessMap}
          roughness={0.68}
          metalness={0.06}
        />
      </mesh>
      <mesh position={[0, 0.14, 0.052]} castShadow receiveShadow>
        <boxGeometry args={[0.86, 0.24, 0.062]} />
        <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.06} />
      </mesh>
      <mesh position={[0, 1.24, 0.052]} castShadow receiveShadow>
        <boxGeometry args={[0.86, 0.2, 0.062]} />
        <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.06} />
      </mesh>
      <mesh position={[0, 2.68, 0.052]} castShadow receiveShadow>
        <boxGeometry args={[0.86, 0.2, 0.062]} />
        <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.06} />
      </mesh>
      <mesh position={[0, 0.7, 0.052]} castShadow receiveShadow>
        <boxGeometry args={[0.11, 0.88, 0.062]} />
        <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.06} />
      </mesh>

      {/* === 3. TWO LOWER RECESSED WOODEN PANELS WITH MOLDED BEVEL TRIM === */}
      {[-0.24, 0.24].map((panelX, pIdx) => (
        <group key={pIdx} position={[panelX, 0.7, 0]}>
          <mesh position={[0, 0, 0.036]} receiveShadow>
            <boxGeometry args={[0.37, 0.88, 0.022]} />
            <meshStandardMaterial color="#231610" roughness={0.78} metalness={0.04} />
          </mesh>
          <mesh position={[0, 0, 0.054]} castShadow receiveShadow>
            <boxGeometry args={[0.27, 0.72, 0.022]} />
            <meshStandardMaterial
              map={walnut.map}
              bumpMap={walnut.bumpMap}
              bumpScale={0.01}
              roughness={0.64}
              metalness={0.06}
            />
          </mesh>
          <mesh position={[0, 0.425, 0.072]} castShadow>
            <boxGeometry args={[0.365, 0.028, 0.028]} />
            <meshStandardMaterial color="#3E281D" roughness={0.62} metalness={0.06} />
          </mesh>
          <mesh position={[0, -0.425, 0.072]} castShadow>
            <boxGeometry args={[0.365, 0.028, 0.028]} />
            <meshStandardMaterial color="#3E281D" roughness={0.62} metalness={0.06} />
          </mesh>
          <mesh position={[-0.172, 0, 0.072]} castShadow>
            <boxGeometry args={[0.028, 0.85, 0.028]} />
            <meshStandardMaterial color="#3E281D" roughness={0.62} metalness={0.06} />
          </mesh>
          <mesh position={[0.172, 0, 0.072]} castShadow>
            <boxGeometry args={[0.028, 0.85, 0.028]} />
            <meshStandardMaterial color="#3E281D" roughness={0.62} metalness={0.06} />
          </mesh>
        </group>
      ))}

      {/* === 4. UPPER 6-PANE VICTORIAN FROSTED/STAINED GLASS WINDOW === */}
      {/* Cool Misty London Hallway Light Glow behind Glass */}
      <mesh position={[0, 1.96, 0.014]}>
        <planeGeometry args={[0.88, 1.26]} />
        <meshStandardMaterial
          color="#1D3244"
          emissive="#4A7396"
          emissiveIntensity={0.82}
          roughness={0.85}
        />
      </mesh>
      {/* Subtle Warm Amber Stained-Glass Perimeter Accent */}
      <mesh position={[0, 1.96, 0.026]}>
        <planeGeometry args={[0.84, 1.22]} />
        <meshStandardMaterial
          color="#8D6E3E"
          emissive="#6A5129"
          emissiveIntensity={0.35}
          transparent
          opacity={0.32}
          roughness={0.4}
        />
      </mesh>
      {/* Main Frosted Moss-Green / Amber Victorian Glass Pane (lightweight translucent material) */}
      <mesh position={[0, 1.96, 0.048]}>
        <boxGeometry args={[0.85, 1.24, 0.012]} />
        <meshStandardMaterial
          color="#8AA896"
          roughness={0.22}
          transparent
          opacity={0.48}
          metalness={0.18}
          depthWrite={false}
        />
      </mesh>
      {/* Wooden Window Perimeter Bead Molding */}
      <mesh position={[0, 2.575, 0.068]} castShadow>
        <boxGeometry args={[0.86, 0.03, 0.032]} />
        <meshStandardMaterial color="#3D271C" roughness={0.65} />
      </mesh>
      <mesh position={[0, 1.345, 0.068]} castShadow>
        <boxGeometry args={[0.86, 0.03, 0.032]} />
        <meshStandardMaterial color="#3D271C" roughness={0.65} />
      </mesh>
      <mesh position={[-0.418, 1.96, 0.068]} castShadow>
        <boxGeometry args={[0.03, 1.24, 0.032]} />
        <meshStandardMaterial color="#3D271C" roughness={0.65} />
      </mesh>
      <mesh position={[0.418, 1.96, 0.068]} castShadow>
        <boxGeometry args={[0.03, 1.24, 0.032]} />
        <meshStandardMaterial color="#3D271C" roughness={0.65} />
      </mesh>
      {/* 6-Pane Wooden Muntin Grid (1 Vertical + 2 Horizontal Bars) */}
      <mesh position={[0, 1.96, 0.062]} castShadow>
        <boxGeometry args={[0.034, 1.24, 0.036]} />
        <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.05} />
      </mesh>
      {[1.755, 2.165].map((my, i) => (
        <mesh key={i} position={[0, my, 0.062]} castShadow>
          <boxGeometry args={[0.85, 0.032, 0.036]} />
          <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.05} />
        </mesh>
      ))}
      {/* Gentle Cool Hallway Spill Light through the Frosted Panes */}
      <pointLight
        position={[0, 1.96, 0.28]}
        intensity={1.5}
        distance={2.6}
        decay={2}
        color="#8AB4DA"
      />

      {/* === 5. ANTIQUE BRASS HARDWARE (ESCUTCHEON PLATE, HANDLE, KEYHOLE, HINGES) === */}
      <group position={[0.495, 1.24, 0.084]}>
        <mesh castShadow>
          <boxGeometry args={[0.054, 0.24, 0.012]} />
          <meshStandardMaterial color="#C8A25A" roughness={0.32} metalness={0.86} />
        </mesh>
        {[-0.098, 0.098].map((sy, i) => (
          <mesh key={i} position={[0, sy, 0.008]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.005, 0.005, 0.006, 8]} />
            <meshStandardMaterial color="#9E7B3B" roughness={0.38} metalness={0.85} />
          </mesh>
        ))}
        <mesh position={[0, 0.042, 0.014]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.022, 0.018, 16]} />
          <meshStandardMaterial color="#CCA760" roughness={0.28} metalness={0.88} />
        </mesh>
        <mesh position={[0, 0.042, 0.038]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.01, 0.011, 0.045, 12]} />
          <meshStandardMaterial color="#C8A25A" roughness={0.3} metalness={0.88} />
        </mesh>
        <mesh position={[-0.058, 0.042, 0.058]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.011, 0.014, 0.115, 14]} />
          <meshStandardMaterial color="#D4B068" roughness={0.26} metalness={0.88} />
        </mesh>
        <mesh position={[-0.115, 0.042, 0.052]}>
          <sphereGeometry args={[0.014, 12, 12]} />
          <meshStandardMaterial color="#D4B068" roughness={0.26} metalness={0.88} />
        </mesh>
        <mesh position={[0, -0.046, 0.007]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.007, 0.007, 0.005, 12]} />
          <meshStandardMaterial color="#120C08" roughness={0.95} />
        </mesh>
        <mesh position={[0, -0.06, 0.007]}>
          <boxGeometry args={[0.007, 0.024, 0.005]} />
          <meshStandardMaterial color="#120C08" roughness={0.95} />
        </mesh>
      </group>

      {/* 3 Brass Barrel Hinges along Left Hinge Edge */}
      {[0.44, 1.4, 2.38].map((hy, i) => (
        <group key={i} position={[-0.585, hy, 0.088]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.011, 0.011, 0.11, 12]} />
            <meshStandardMaterial color="#C49E56" roughness={0.32} metalness={0.86} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <sphereGeometry args={[0.012, 10, 10]} />
            <meshStandardMaterial color="#D2AD64" roughness={0.28} metalness={0.88} />
          </mesh>
          <mesh position={[0, -0.06, 0]}>
            <sphereGeometry args={[0.012, 10, 10]} />
            <meshStandardMaterial color="#D2AD64" roughness={0.28} metalness={0.88} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Individual 3D Curled Aged Parchment Sheet pinned to the Victorian Damask Wall with a 3D Brass Pushpin
 * - Uses PlaneGeometry(w, h, 12, 16) with vertex Z curl on lower half & bottom corners
 * - Soft feathered drop shadow plane behind the sheet for authentic wall separation
 * - Smooth lerp lift on hover + direct click opens that exact notice in the centered reading modal
 */
function PinnedParchmentNotice3D({
  orderNumber,
  title,
  variant,
  position,
  size,
  tiltZ,
  curlSeed,
  onOpen,
}: {
  orderNumber: number;
  title: string;
  variant: number;
  position: [number, number, number];
  size: [number, number];
  tiltZ: number;
  curlSeed: number;
  onOpen: () => void;
}) {
  const [w, h] = size;
  const liftRef = useRef<THREE.Group>(null);
  const hoveredRef = useRef(false);
  const [hovered, setHovered] = useState(false);

  const sheetTex = useMemo(
    () => getPinnedParchmentSheetTexture(orderNumber, title, variant),
    [orderNumber, title, variant]
  );
  const shadowTex = useMemo(() => getSoftPaperShadowTexture(), []);

  // Curled parchment PlaneGeometry(w, h, 12, 16): pinned near top pushpin, lower half & bottom corners curl gently outward
  const curledGeometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(w, h, 12, 16);
    const pos = geo.attributes.position;
    const halfW = w / 2;
    const halfH = h / 2;

    for (let i = 0; i < pos.count; i += 1) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const nx = vx / halfW; // -1 (left) to +1 (right)
      const ny = vy / halfH; // -1 (bottom) to +1 (top)

      // Top pinned area stays close to wall; lower half lifts gracefully outward
      const downFactor = Math.max(0, (0.48 - ny) / 1.48);
      const cornerFactor = Math.pow(Math.abs(nx), 2.05);

      const lowerLift = Math.pow(downFactor, 1.85) * 0.044;
      const cornerCurl = Math.pow(downFactor, 1.5) * cornerFactor * 0.036;
      const organicRipple = Math.sin(nx * 2.2 + curlSeed) * 0.005 * downFactor;

      pos.setZ(i, lowerLift + cornerCurl + organicRipple);
    }

    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }, [w, h, curlSeed]);

  useEffect(() => {
    return () => {
      curledGeometry.dispose();
    };
  }, [curledGeometry]);

  useEffect(() => {
    return () => {
      if (hoveredRef.current) {
        document.body.style.cursor = 'auto';
      }
    };
  }, []);

  useFrame((_, delta) => {
    if (!liftRef.current) return;
    const speed = Math.min(1, delta * 9);
    const targetZ = hoveredRef.current ? 0.046 : 0;
    const targetRotX = hoveredRef.current ? -0.045 : 0;
    liftRef.current.position.z = THREE.MathUtils.lerp(
      liftRef.current.position.z,
      targetZ,
      speed
    );
    liftRef.current.rotation.x = THREE.MathUtils.lerp(
      liftRef.current.rotation.x,
      targetRotX,
      speed
    );
  });

  const numPrefix = String(orderNumber).padStart(2, '0');

  return (
    <group position={position} rotation={[0, 0, tiltZ]}>
      {/* Soft Drop Shadow Plane tucked gently behind & slightly down-right on the damask wall */}
      <mesh position={[0.024, -0.03, -0.022]} renderOrder={1}>
        <planeGeometry args={[w * 1.15, h * 1.15]} />
        <meshBasicMaterial
          map={shadowTex}
          transparent
          opacity={0.26}
          depthWrite={false}
        />
      </mesh>

      {/* Hover-Lifted Parchment Sheet + 3D Brass Pushpin */}
      <group ref={liftRef}>
        <mesh
          geometry={curledGeometry}
          receiveShadow
          onPointerOver={(e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            hoveredRef.current = true;
            setHovered(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={(e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            hoveredRef.current = false;
            setHovered(false);
            document.body.style.cursor = 'auto';
          }}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            if (e.delta > 5) return;
            hoveredRef.current = false;
            setHovered(false);
            document.body.style.cursor = 'auto';
            onOpen();
          }}
        >
          <meshStandardMaterial
            map={sheetTex}
            side={THREE.DoubleSide}
            roughness={0.9}
            metalness={0.02}
          />
        </mesh>

        {/* 3D Brass Pushpin (Stem + Flanged Collar + Glossy Rounded Tack Head) */}
        <group position={[0, h / 2 - 0.052, 0.002]}>
          {/* Pushpin stem protruding cleanly from parchment */}
          <mesh position={[0, 0, 0.011]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.006, 0.004, 0.022, 10]} />
            <meshStandardMaterial
              color="#B89146"
              metalness={0.85}
              roughness={0.28}
            />
          </mesh>
          {/* Brass neck collar */}
          <mesh position={[0, 0, 0.019]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.013, 0.008, 0.008, 12]} />
            <meshStandardMaterial
              color="#C9A254"
              metalness={0.85}
              roughness={0.25}
            />
          </mesh>
          {/* Glossy spherical brass pin head */}
          <mesh position={[0, 0, 0.026]} scale={[1, 1, 0.65]}>
            <sphereGeometry args={[0.021, 16, 12]} />
            <meshStandardMaterial
              color="#DFBE74"
              metalness={0.85}
              roughness={0.25}
            />
          </mesh>
        </group>

        {hovered && (
          <Html
            position={[0, h / 2 + 0.09, 0.08]}
            center
            zIndexRange={[30, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <div className="animate-popover-in whitespace-nowrap border border-[#C6A468]/80 bg-[#181310]/95 px-3 py-1.5 text-left text-[#F3E8D0] shadow-xl backdrop-blur-sm">
              <p className="font-display text-[14px] font-semibold leading-snug text-[#F6EBD4]">
                <span className="mr-1.5 font-mono text-[11px] text-[#D8B474]">
                  {numPrefix}.
                </span>
                {title}
              </p>
              <p className="mt-0.5 font-sans text-[10px] tracking-wide text-[#C7B69B]">
                Bấm để mở đọc
              </p>
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}

const PINNED_NOTICE_LAYOUTS = [
  {
    fallbackTitle: 'Tuyên bố Miễn trừ Trách nhiệm',
    position: [-0.36, 0.34, 0.034] as [number, number, number],
    size: [0.56, 0.64] as [number, number],
    tiltZ: -0.08,
    curlSeed: 0.4,
  },
  {
    fallbackTitle: 'Nội quy & Bản quyền',
    position: [0.34, 0.24, 0.052] as [number, number, number],
    size: [0.56, 0.64] as [number, number],
    tiltZ: 0.05,
    curlSeed: 1.9,
  },
  {
    fallbackTitle: 'Hướng dẫn giải mã',
    position: [-0.02, -0.39, 0.068] as [number, number, number],
    size: [0.6, 0.56] as [number, number],
    tiltZ: -0.03,
    curlSeed: 3.1,
  },
];

/**
 * Full 221B Baker Street Closed Interior Room
 */
function BakerStreetVictorianRoom({
  activeZone,
  focusedShelfTier,
  books,
  notes,
  records,
  characters,
  isBgmPlaying,
  selectedOcId,
  characterPosRef,
  isMobileViewport,
  onSelectZone,
  onFocusShelfTier,
  onToggleBgm,
  onOpenBook,
  onOpenNotice,
  onSelectOc,
}: Omit<MinimalShopRoom3DProps, 'onWebGLFallback'> & {
  characterPosRef: MutableRefObject<THREE.Vector3>;
  isMobileViewport: boolean;
}) {
  const [hoveredZone, setHoveredZone] = useState<RoomZoneId | null>(null);
  const [walkTarget, setWalkTarget] = useState<{
    x: number;
    z: number;
    id: number;
  } | null>(null);

  const handleFloorClick = (e: ThreeEvent<MouseEvent>) => {
    // Ignore OrbitControls drag gestures (only trigger on clean click)
    if (e.delta > 5) return;
    e.stopPropagation();
    if (activeZone !== 'overview') {
      onSelectZone('overview');
    }
    setWalkTarget({ x: e.point.x, z: e.point.z, id: Date.now() });
  };

  const damask = useMemo(() => getDamaskWallpaperTextures(), []);
  const herringbone = useMemo(() => getHerringboneFloorTextures(), []);
  const walnut = useMemo(() => getWalnutPbrTextures(), []);
  const persianRug = useMemo(() => getPersianRugTexture(), []);
  const entranceRunner = useMemo(() => getEntranceRunnerRugTexture(), []);
  const vrBulletHoles = useMemo(() => getVRBulletHolesTexture(), []);
  const lightHaloTex = useMemo(() => getSoftLightHaloTexture(), []);
  const newspaperTex = useMemo(() => getVictorianNewspaperTexture(), []);
  const journalTex = useMemo(() => getLeatherJournalTexture(), []);

  const isOverview = activeZone === 'overview';

  const makeZoneHandlers = (zone: RoomZoneId) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (isOverview) setHoveredZone(zone);
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHoveredZone((curr) => (curr === zone ? null : curr));
      document.body.style.cursor = 'auto';
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (e.delta > 5) return;
      setHoveredZone(null);
      onSelectZone(zone);
    },
  });

  const { longBooksLayout, shortBooksLayout } = useMemo(() => {
    const placeRow = (list: Book[]) => {
      let cursorX = -1.24;
      const items = list.map((book, idx) => {
        const dims = getTypedBookDimensions(book);
        const x = cursorX + dims.width / 2;
        cursorX += dims.width + 0.018;
        return { book, dims, x, idx };
      });
      return items.filter((item) => item.x < 1.24);
    };

    return {
      longBooksLayout: placeRow(books.filter((b) => b.type === 'long')),
      shortBooksLayout: placeRow(books.filter((b) => b.type !== 'long')),
    };
  }, [books]);

  const handleClickShelfTag = (tier: 'long' | 'short') => {
    if (activeZone !== 'bookshelf') {
      onSelectZone('bookshelf');
      onFocusShelfTier(tier);
      return;
    }
    onFocusShelfTier(focusedShelfTier === tier ? 'all' : tier);
  };

  const displayOcs = characters.slice(0, 4);
  const displayRecords = records.slice(0, 5);
  const LONG_TIER_Y = 1.98;
  const SHORT_TIER_Y = 1.18;

  return (
    <group>
      {/* ==================== ENCLOSED VICTORIAN ARCHITECTURE ==================== */}

      {/* Herringbone Parquet Floor Slab — top strictly at y = 0.000 (Point-and-Click Walkable) */}
      <mesh position={[0, -0.1, 0]} receiveShadow onClick={handleFloorClick}>
        <boxGeometry args={[7.5, 0.2, 8.1]} />
        <meshStandardMaterial
          map={herringbone.map}
          bumpMap={herringbone.bumpMap}
          bumpScale={0.015}
          roughnessMap={herringbone.roughnessMap}
          roughness={0.58}
          metalness={0.06}
        />
      </mesh>

      {/* Ornate Crimson & Gold Persian Rug in Center of Parlor (y = 0.018, Point-and-Click Walkable) */}
      <mesh position={[-0.1, 0.018, -0.75]} receiveShadow onClick={handleFloorClick}>
        <boxGeometry args={[3.4, 0.014, 3.0]} />
        <meshStandardMaterial
          map={persianRug}
          roughness={0.94}
          metalness={0.02}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      {/* Woven Victorian Entrance Hallway Runner Rug Connecting Door to Parlor (y = 0.013, Walkable) */}
      <mesh position={[-0.4, 0.013, 2.48]} receiveShadow onClick={handleFloorClick}>
        <boxGeometry args={[1.16, 0.01, 2.15]} />
        <meshStandardMaterial
          map={entranceRunner}
          roughness={0.94}
          metalness={0.02}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      {/* Stylized 3D Victorian Character (Idle/Walk + Point-and-Click + WASD + Menu Auto-Walk) */}
      <VictorianCharacter3D
        activeZone={activeZone}
        clickTarget={walkTarget}
        characterPosRef={characterPosRef}
        onUserManualMove={() => onSelectZone('overview')}
      />

      {/* High Coffered Dark Walnut Ceiling (y = 4.15 underside) */}
      <group>
        <mesh position={[0, 4.25, 0]} receiveShadow>
          <boxGeometry args={[7.5, 0.2, 8.1]} />
          <meshStandardMaterial map={walnut.map} roughness={0.85} metalness={0.04} />
        </mesh>
        {[-2.8, -1.0, 0.9, 2.8].map((cz, i) => (
          <mesh key={`bz-${i}`} position={[0, 4.04, cz]} castShadow>
            <boxGeometry args={[7.2, 0.2, 0.18]} />
            <meshStandardMaterial map={walnut.map} roughness={0.78} metalness={0.05} />
          </mesh>
        ))}
        {[-1.7, 1.7].map((cx, i) => (
          <mesh key={`bx-${i}`} position={[cx, 4.04, 0]} castShadow>
            <boxGeometry args={[0.18, 0.2, 7.8]} />
            <meshStandardMaterial map={walnut.map} roughness={0.78} metalness={0.05} />
          </mesh>
        ))}
      </group>

      {/* 4 ENCLOSED WALLS — Victorian Damask Wallpaper + 3D Walnut Wainscoting + Crown Molding */}
      {[
        { pos: [0, 0, -3.95] as [number, number, number], rot: 0, len: 7.4, hasDoor: false, hasWindow: false },
        { pos: [0, 0, 3.95] as [number, number, number], rot: Math.PI, len: 7.4, hasDoor: true, hasWindow: false },
        { pos: [-3.65, 0, 0] as [number, number, number], rot: Math.PI / 2, len: 8.0, hasDoor: false, hasWindow: false },
        { pos: [3.65, 0, 0] as [number, number, number], rot: -Math.PI / 2, len: 8.0, hasDoor: false, hasWindow: true },
      ].map((w, idx) => {
        const segments = w.hasDoor
          ? [
              { cx: -2.01, width: 3.3, panels: [-2.85, -1.55] },
              { cx: 2.41, width: 2.5, panels: [1.85, 2.98] },
            ]
          : w.hasWindow
            ? [
                { cx: -2.74, width: 2.44, panels: [-3.25, -2.15] },
                { cx: 2.39, width: 3.14, panels: [1.52, 2.72] },
              ]
            : [
                {
                  cx: 0,
                  width: w.len - 0.08,
                  panels: [-2.4, -1.2, 0, 1.2, 2.4],
                },
              ];

        return (
          <group key={idx} position={w.pos} rotation={[0, w.rot, 0]}>
            {/* Main Damask Wallpaper Wall — split into 4 pieces on Right Wall to leave a TRUE open window hole */}
            {w.hasWindow ? (
              <group>
                {/* Left of Window (localX -4.00 to -1.49) */}
                <mesh position={[-2.745, 2.1, 0]} receiveShadow>
                  <boxGeometry args={[2.51, 4.2, 0.16]} />
                  <meshStandardMaterial
                    map={damask.map}
                    bumpMap={damask.bumpMap}
                    bumpScale={0.015}
                    roughnessMap={damask.roughnessMap}
                    roughness={0.86}
                    metalness={0.05}
                  />
                </mesh>
                {/* Right of Window (localX +0.79 to +4.00) */}
                <mesh position={[2.395, 2.1, 0]} receiveShadow>
                  <boxGeometry args={[3.21, 4.2, 0.16]} />
                  <meshStandardMaterial
                    map={damask.map}
                    bumpMap={damask.bumpMap}
                    bumpScale={0.015}
                    roughnessMap={damask.roughnessMap}
                    roughness={0.86}
                    metalness={0.05}
                  />
                </mesh>
                {/* Below Window Sill (y = 0 to 0.86) */}
                <mesh position={[-0.35, 0.43, 0]} receiveShadow>
                  <boxGeometry args={[2.28, 0.86, 0.16]} />
                  <meshStandardMaterial
                    map={damask.map}
                    bumpMap={damask.bumpMap}
                    bumpScale={0.015}
                    roughnessMap={damask.roughnessMap}
                    roughness={0.86}
                    metalness={0.05}
                  />
                </mesh>
                {/* Above Window Header (y = 3.30 to 4.20) */}
                <mesh position={[-0.35, 3.75, 0]} receiveShadow>
                  <boxGeometry args={[2.28, 0.9, 0.16]} />
                  <meshStandardMaterial
                    map={damask.map}
                    bumpMap={damask.bumpMap}
                    bumpScale={0.015}
                    roughnessMap={damask.roughnessMap}
                    roughness={0.86}
                    metalness={0.05}
                  />
                </mesh>
                {/* Low Walnut Wainscoting Paneling tucked cleanly beneath the y = 0.84 window sill */}
                <mesh position={[-0.35, 0.41, 0.095]} receiveShadow>
                  <boxGeometry args={[2.34, 0.82, 0.03]} />
                  <meshStandardMaterial
                    map={walnut.map}
                    bumpMap={walnut.bumpMap}
                    bumpScale={0.012}
                    roughness={0.72}
                    metalness={0.06}
                  />
                </mesh>
                <mesh position={[-0.35, 0.07, 0.125]} receiveShadow>
                  <boxGeometry args={[2.34, 0.14, 0.05]} />
                  <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.06} />
                </mesh>
              </group>
            ) : (
              <mesh position={[0, 2.1, 0]} receiveShadow>
                <boxGeometry args={[w.len, 4.2, 0.16]} />
                <meshStandardMaterial
                  map={damask.map}
                  bumpMap={damask.bumpMap}
                  bumpScale={0.015}
                  roughnessMap={damask.roughnessMap}
                  roughness={0.86}
                  metalness={0.05}
                />
              </mesh>
            )}

            {/* Split or Continuous Walnut Wainscoting, Baseboard, Chair Rail & Raised Panels */}
            {segments.map((seg, sIdx) => (
              <group key={sIdx}>
                <mesh position={[seg.cx, 0.56, 0.095]} receiveShadow>
                  <boxGeometry args={[seg.width, 1.12, 0.03]} />
                  <meshStandardMaterial
                    map={walnut.map}
                    bumpMap={walnut.bumpMap}
                    bumpScale={0.012}
                    roughnessMap={walnut.roughnessMap}
                    roughness={0.72}
                    metalness={0.06}
                  />
                </mesh>
                <mesh position={[seg.cx, 0.07, 0.125]} receiveShadow>
                  <boxGeometry args={[seg.width, 0.14, 0.05]} />
                  <meshStandardMaterial
                    map={walnut.map}
                    roughness={0.68}
                    metalness={0.06}
                  />
                </mesh>
                <mesh position={[seg.cx, 1.14, 0.13]} castShadow receiveShadow>
                  <boxGeometry args={[seg.width, 0.065, 0.07]} />
                  <meshStandardMaterial
                    map={walnut.map}
                    roughness={0.65}
                    metalness={0.06}
                  />
                </mesh>
                {seg.panels.map((px, pIdx) => (
                  <mesh key={pIdx} position={[px, 0.62, 0.116]}>
                    <boxGeometry args={[0.92, 0.72, 0.018]} />
                    <meshStandardMaterial
                      color="#261812"
                      roughness={0.74}
                      metalness={0.05}
                    />
                  </mesh>
                ))}
              </group>
            ))}

            {/* 3D Crown Molding Cornice at Ceiling */}
            <mesh position={[0, 4.02, 0.14]} castShadow>
              <boxGeometry args={[w.len - 0.08, 0.16, 0.12]} />
              <meshStandardMaterial
                map={walnut.map}
                roughness={0.7}
                metalness={0.06}
              />
            </mesh>
          </group>
        );
      })}

      {/* High-Detail 3D Victorian 221B Entrance Door flush with inner wall face & proud relief */}
      <VictorianEntranceDoor position={[-0.4, 0, 3.87]} rotationY={Math.PI} />

      {/* Iconic Cursive Bullet-Pocked "VR" (Victoria Regina) on Green Damask Wall Opposite the Fireplace */}
      <mesh position={[1.78, 1.98, 3.855]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.92, 0.46]} />
        <meshStandardMaterial
          map={vrBulletHoles}
          transparent
          roughness={0.92}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>

      {/* Classic Dark Victorian Museum Gallery Frames Around the Sconce & VR Wall */}
      <VictorianWallPicture3D
        position={[-2.35, 2.26, 3.855]}
        rotationY={Math.PI}
        size={[0.48, 0.6]}
        variant={0}
      />
      <VictorianWallPicture3D
        position={[0.82, 2.18, 3.855]}
        rotationY={Math.PI}
        size={[0.46, 0.56]}
        variant={1}
      />
      <VictorianWallPicture3D
        position={[2.76, 2.12, 3.855]}
        rotationY={Math.PI}
        size={[0.44, 0.54]}
        variant={2}
      />
      <VictorianWallPicture3D
        position={[0.82, 1.54, 3.855]}
        rotationY={Math.PI}
        size={[0.34, 0.42]}
        variant={0}
      />

      {/* Entrance Corner (Right of Door): Coat Rack + Warm Wall Sconce + Vintage Leather Trunk + Low Sideboard + Floor Books */}
      <VictorianCoatRack position={[-1.78, 0.01, 3.38]} />
      <BrassWallSconce position={[-1.45, 2.22, 3.86]} rotationY={Math.PI} />
      <VintageLeatherTrunk position={[-2.48, 0.01, 3.44]} rotationY={0.04} />
      <EntranceLowSideboard position={[-3.26, 0.01, 2.66]} rotationY={Math.PI / 2} />
      {/* Cord-Tied Floor Book & Newspaper Stacks by Bookshelf Foot & Sideboard */}
      <CordTiedBookStack position={[-2.9, 0.01, 0.28]} rotationY={0.28} />
      <CordTiedBookStack position={[-2.78, 0.01, 2.18]} rotationY={-0.35} />

      {/* Dedicated Victorian Chemistry Table & Hanging Reagent Shelf along Right Wall Near Window */}
      <VictorianChemistryTable position={[3.16, 0.01, 2.38]} rotationY={-Math.PI / 2} />

      {/* Central Brass Victorian Chandelier */}
      <VictorianChandelier />

      {/* Lightweight Golden Dust Motes Drifting Slowly in Warm Hearth & Lamp Light */}
      <Sparkles
        count={isMobileViewport ? 14 : 28}
        scale={[5.4, 2.8, 4.8]}
        position={[0, 1.85, -0.75]}
        size={1.15}
        speed={0.05}
        opacity={0.34}
        color="#FFDDA0"
      />
      {/* Sparse Slow Cool Dust Motes Floating in the Window Shaft */}
      <Sparkles
        count={isMobileViewport ? 8 : 16}
        scale={[1.8, 2.2, 2.4]}
        position={[2.45, 1.95, -0.25]}
        size={1.0}
        speed={0.035}
        opacity={0.3}
        color="#DCE8F4"
      />

      {/* ==================== VICTORIAN FIREPLACE & SHERLOCK HEARTH ==================== */}
      <VictorianFireplace position={[0, 0, -3.72]} />

      {/* Holmes & Watson's Pair of Plush Rounded Wingback Armchairs Facing the Hearth */}
      <ChesterfieldWingbackChair
        position={[-0.92, 0.02, -1.28]}
        rotationY={2.58}
        variant="burgundy"
      />
      <ChesterfieldWingbackChair
        position={[0.88, 0.02, -1.22]}
        rotationY={-2.52}
        variant="saddle"
      />

      {/* Sculpted Figure-8 Stradivarius Violin Leaning Naturally Against Holmes's Burgundy Armchair */}
      <SherlockViolin
        position={[-0.48, 0.02, -1.42]}
        rotation={[-0.24, 0.62, 0.14]}
      />

      {/* Round Tea Table Nestled Between Holmes's & Watson's Chairs */}
      <group position={[-0.02, 0.02, -1.58]}>
        <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.32, 0.32, 0.036, 24]} />
          <meshStandardMaterial map={walnut.map} roughness={0.62} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.27, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.06, 0.54, 14]} />
          <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.06} />
        </mesh>
        <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.2, 0.22, 0.05, 18]} />
          <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.06} />
        </mesh>
        <CordTiedBookStack position={[-0.11, 0.56, -0.1]} rotationY={0.34} />
        {/* Folded Victorian London Newspapers ("THE TIMES") */}
        <mesh position={[0.11, 0.564, -0.07]} rotation={[0, -0.26, 0]} receiveShadow>
          <boxGeometry args={[0.2, 0.01, 0.15]} />
          <meshStandardMaterial map={newspaperTex} roughness={0.92} />
        </mesh>
        <mesh position={[0.1, 0.573, -0.065]} rotation={[0, -0.14, 0]} receiveShadow>
          <boxGeometry args={[0.19, 0.008, 0.14]} />
          <meshStandardMaterial map={newspaperTex} roughness={0.92} />
        </mesh>
        {/* Brass-Rimmed Wooden-Handle Magnifying Glass */}
        <group position={[-0.08, 0.568, 0.14]} rotation={[0, 0.42, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.05, 0.008, 8, 18]} />
            <meshStandardMaterial color="#CFA95E" roughness={0.28} metalness={0.86} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.046, 0.046, 0.005, 16]} />
            <meshStandardMaterial
              color="#DCE8EC"
              roughness={0.1}
              metalness={0.2}
              transparent
              opacity={0.44}
            />
          </mesh>
          <mesh position={[0.102, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.01, 0.012, 0.105, 8]} />
            <meshStandardMaterial color="#3B2316" roughness={0.58} />
          </mesh>
        </group>
        {/* Violin Bow Resting Cleanly Across the Tea Table Beside the Magnifying Glass */}
        <SherlockViolinBow position={[0.02, 0.56, 0.06]} rotationY={-0.36} />
        {/* Porcelain Teacup + Rising Wispy Hot Tea Steam */}
        <mesh position={[0.17, 0.59, 0.11]}>
          <cylinderGeometry args={[0.038, 0.03, 0.062, 14]} />
          <meshStandardMaterial color="#EFE7D5" roughness={0.3} metalness={0.05} />
        </mesh>
        <TeacupSteam3D position={[0.17, 0.625, 0.11]} />
      </group>

      {/* Antique World Globe & Grandfather Clock */}
      <AntiqueGlobe position={[-1.08, 0.01, -3.22]} />
      <GrandfatherClock position={[3.02, 0.01, -3.38]} rotationY={-0.32} />

      {/* Large British Sash Window + London Night Sky + Rain + Burgundy Velvet Curtains on Right Wall */}
      <BritishSashWindow position={[3.57, 2.08, -0.35]} />

      {/* ==================== ZONE 1: KỆ SÁCH (FLOOR-TO-CEILING WALNUT + BRASS LIGHTS) ==================== */}
      <group
        position={[-3.28, 0.01, -1.45]}
        rotation={[0, Math.PI / 2, 0]}
        {...(activeZone !== 'bookshelf' ? makeZoneHandlers('bookshelf') : {})}
      >
        {/* Floor-to-ceiling Dark Walnut Frame */}
        <mesh position={[-1.44, 1.96, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.09, 3.92, 0.56]} />
          <meshStandardMaterial map={walnut.map} roughness={0.7} metalness={0.06} />
        </mesh>
        <mesh position={[1.44, 1.96, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.09, 3.92, 0.56]} />
          <meshStandardMaterial map={walnut.map} roughness={0.7} metalness={0.06} />
        </mesh>
        <mesh position={[0, 1.96, -0.25]} receiveShadow>
          <boxGeometry args={[2.82, 3.88, 0.04]} />
          <meshStandardMaterial map={walnut.map} color="#241711" roughness={0.82} />
        </mesh>
        <mesh position={[0, 3.88, 0.04]} castShadow>
          <boxGeometry args={[3.06, 0.14, 0.64]} />
          <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.06} />
        </mesh>
        <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.92, 0.36, 0.56]} />
          <meshStandardMaterial map={walnut.map} roughness={0.7} metalness={0.06} />
        </mesh>

        {/* Brass Accent Trim + 2 Top Brass Picture Lights */}
        {[-0.72, 0.72].map((lx, i) => (
          <group key={i} position={[lx, 3.74, 0.44]}>
            <mesh position={[0, 0.06, -0.14]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.28, 8]} />
              <meshStandardMaterial color="#C6A15A" roughness={0.34} metalness={0.82} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.028, 0.028, 0.38, 12]} />
              <meshStandardMaterial color="#C6A15A" roughness={0.32} metalness={0.84} />
            </mesh>
            <mesh position={[0, -0.02, 0]}>
              <boxGeometry args={[0.32, 0.012, 0.02]} />
              <meshStandardMaterial
                color="#FFE5B2"
                emissive="#FFC470"
                emissiveIntensity={2.1}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}

        {/* Decorative Top Shelf Row (y = 2.78) */}
        <mesh position={[0, 2.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.8, 0.06, 0.52]} />
          <meshStandardMaterial map={walnut.map} roughness={0.72} metalness={0.06} />
        </mesh>
        <CordTiedBookStack position={[-0.75, 2.78, 0.04]} rotationY={0.1} />
        <CordTiedBookStack position={[0.68, 2.78, 0.04]} rotationY={-0.14} />

        {/* --- UPPER TIER: TRUYỆN DÀI (Engraved Brass Plaque) --- */}
        <mesh position={[0, LONG_TIER_Y - 0.03, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.8, 0.065, 0.53]} />
          <meshStandardMaterial map={walnut.map} roughness={0.7} metalness={0.06} />
        </mesh>
        <BrassShelfPlaque3D
          label="TRUYỆN DÀI"
          position={[-0.95, LONG_TIER_Y - 0.03, 0.278]}
          isFocused={activeZone === 'bookshelf' && focusedShelfTier === 'long'}
          onClick={() => handleClickShelfTag('long')}
        />
        {longBooksLayout.map((item) => (
          <RoomBook3D
            key={item.book.id}
            book={item.book}
            fallbackIndex={item.idx}
            position={[item.x, LONG_TIER_Y + item.dims.height / 2, 0.04]}
            dims={item.dims}
            onOpenBook={onOpenBook}
            onHoverChange={(isBookHovered) => {
              if (isBookHovered) {
                setHoveredZone((curr) => (curr === 'bookshelf' ? null : curr));
              }
            }}
          />
        ))}
        <CordTiedBookStack position={[0.96, LONG_TIER_Y, 0.04]} rotationY={-0.08} />

        {/* --- LOWER TIER: TRUYỆN NGẮN (Engraved Brass Plaque) --- */}
        <mesh position={[0, SHORT_TIER_Y - 0.03, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.8, 0.065, 0.53]} />
          <meshStandardMaterial map={walnut.map} roughness={0.7} metalness={0.06} />
        </mesh>
        <BrassShelfPlaque3D
          label="TRUYỆN NGẮN"
          position={[-0.93, SHORT_TIER_Y - 0.03, 0.278]}
          isFocused={activeZone === 'bookshelf' && focusedShelfTier === 'short'}
          onClick={() => handleClickShelfTag('short')}
        />
        {shortBooksLayout.map((item) => (
          <RoomBook3D
            key={item.book.id}
            book={item.book}
            fallbackIndex={item.idx + 2}
            position={[item.x, SHORT_TIER_Y + item.dims.height / 2, 0.06]}
            dims={item.dims}
            onOpenBook={onOpenBook}
            onHoverChange={(isBookHovered) => {
              if (isBookHovered) {
                setHoveredZone((curr) => (curr === 'bookshelf' ? null : curr));
              }
            }}
          />
        ))}

        {/* Bottom Storage Books & Brass Spyglass */}
        <CordTiedBookStack position={[-0.65, 0.36, 0.05]} rotationY={0.12} />
        <CordTiedBookStack position={[0.55, 0.36, 0.05]} rotationY={-0.1} />

        <ZoneHoverTag
          position={[0, 3.25, 0.35]}
          label="Kệ sách · Thư viện"
          visible={isOverview && hoveredZone === 'bookshelf'}
        />
      </group>

      {/* ==================== ZONE 2: KỆ ĐĨA & VICTORIAN GRAMOPHONE ==================== */}
      <group position={[-2.05, 0.01, -3.38]}>
        <group {...makeZoneHandlers('vinyl')}>
          <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.38, 0.92, 0.52]} />
            <meshStandardMaterial map={walnut.map} roughness={0.72} metalness={0.06} />
          </mesh>
          {/* Recessed dark cubby with upright vinyl records */}
          <mesh position={[0, 0.44, 0.05]} receiveShadow>
            <boxGeometry args={[1.22, 0.62, 0.44]} />
            <meshStandardMaterial color="#1B120D" roughness={0.9} />
          </mesh>
          {displayRecords.map((rec, idx) => (
            <mesh
              key={rec.id}
              position={[-0.48 + idx * 0.095, 0.42, 0.06]}
              rotation={[0, 0, idx === displayRecords.length - 1 ? -0.08 : 0]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.028, 0.5, 0.42]} />
              <meshStandardMaterial
                color={rec.sleeveColor || '#5B4C3B'}
                roughness={0.86}
              />
            </mesh>
          ))}
          {['#5A2327', '#2A4035', '#6E5132', '#263445'].map((col, idx) => (
            <mesh
              key={idx}
              position={[0.14 + idx * 0.08, 0.42, 0.06]}
              rotation={[0, 0, idx === 3 ? -0.1 : 0]}
              castShadow
            >
              <boxGeometry args={[0.026, 0.5, 0.42]} />
              <meshStandardMaterial color={col} roughness={0.86} />
            </mesh>
          ))}
          <ZoneHoverTag
            position={[0.35, 1.38, 0.18]}
            label="Kệ đĩa · Lyrics"
            visible={isOverview && hoveredZone === 'vinyl'}
          />
        </group>

        {/* Independent Victorian Brass-Horn Gramophone (Toggles Shop BGM) */}
        <VictorianGramophone
          isPlaying={isBgmPlaying}
          onToggleBgm={onToggleBgm}
        />
      </group>

      {/* ==================== ZONE 3: KHÁCH QUEN (SHERLOCK EVIDENCE BOARD + RED STRINGS) ==================== */}
      <group
        position={[-3.53, 0, 1.45]}
        {...(activeZone !== 'regulars' ? makeZoneHandlers('regulars') : {})}
      >
        {/* Walnut Evidence Board Frame + Dark Cork/Green Baize Backing */}
        <mesh position={[-0.02, 1.94, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.045, 1.72, 1.84]} />
          <meshStandardMaterial map={walnut.map} roughness={0.72} metalness={0.06} />
        </mesh>
        <mesh position={[0.006, 1.94, 0]} receiveShadow>
          <boxGeometry args={[0.018, 1.56, 1.68]} />
          <meshStandardMaterial color="#3A2D22" roughness={0.94} />
        </mesh>

        {/* Brass-Framed OC Portraits */}
        {displayOcs.map((oc, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const z = col === 0 ? -0.42 : 0.42;
          const y = row === 0 ? 2.3 : 1.54;
          return (
            <EvidenceBoardPortrait
              key={oc.id}
              oc={oc}
              index={idx}
              position={[0.026, y, z]}
              isInteractive={activeZone === 'regulars'}
              isSelected={selectedOcId === oc.id}
              onSelectOc={onSelectOc}
              onZoomToRegulars={() => onSelectZone('regulars')}
            />
          );
        })}

        {/* Delicate Crimson Investigation Strings connecting the OCs */}
        <RedEvidenceString from={[0.048, 2.56, -0.42]} to={[0.048, 2.56, 0.42]} />
        <RedEvidenceString from={[0.048, 2.56, -0.42]} to={[0.048, 1.82, 0.42]} />
        <RedEvidenceString from={[0.048, 2.56, 0.42]} to={[0.048, 1.82, -0.42]} />
        <RedEvidenceString from={[0.048, 1.82, -0.42]} to={[0.048, 1.82, 0.42]} />

        <ZoneHoverTag
          position={[0.22, 2.94, 0]}
          label="Khách quen · Hồ sơ OC"
          visible={isOverview && hoveredZone === 'regulars'}
        />
      </group>

      {/* ==================== ZONE 4: HÀNG ĐỢI (VICTORIAN DESK + EMERALD BANKER LAMP) ==================== */}
      <group
        position={[2.25, 0.01, 0.35]}
        rotation={[0, -Math.PI / 2, 0]}
        {...makeZoneHandlers('queue')}
      >
        {/* Antique Carved Walnut Pedestal Desk */}
        <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.68, 0.06, 0.88]} />
          <meshStandardMaterial
            map={walnut.map}
            bumpMap={walnut.bumpMap}
            bumpScale={0.012}
            roughness={0.62}
            metalness={0.08}
          />
        </mesh>
        {/* Inlaid dark green leather desk blotter pad */}
        <mesh position={[0, 0.814, 0.04]} receiveShadow>
          <boxGeometry args={[1.18, 0.008, 0.62]} />
          <meshStandardMaterial color="#1E352A" roughness={0.78} metalness={0.04} />
        </mesh>
        {/* Left & Right Drawer Pedestals with Brass Pulls */}
        {[-0.6, 0.6].map((dx, i) => (
          <group key={i} position={[dx, 0.38, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.42, 0.74, 0.78]} />
              <meshStandardMaterial map={walnut.map} roughness={0.72} metalness={0.06} />
            </mesh>
            {[0.2, 0, -0.2].map((dy, dIdx) => (
              <mesh key={dIdx} position={[0, dy, 0.4]}>
                <boxGeometry args={[0.12, 0.018, 0.025]} />
                <meshStandardMaterial color="#C6A15A" roughness={0.35} metalness={0.82} />
              </mesh>
            ))}
          </group>
        ))}

        {/* ICONIC EMERALD-GREEN GLASS BANKER'S LAMP */}
        <group position={[-0.56, 0.81, -0.22]}>
          <mesh position={[0, 0.02, 0]} castShadow>
            <cylinderGeometry args={[0.085, 0.1, 0.04, 18]} />
            <meshStandardMaterial color="#C49E56" roughness={0.32} metalness={0.84} />
          </mesh>
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.014, 0.018, 0.32, 12]} />
            <meshStandardMaterial color="#C49E56" roughness={0.32} metalness={0.84} />
          </mesh>
          {/* Glowing Emerald Green Glass Hood */}
          <mesh
            position={[0.03, 0.34, 0.03]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
          >
            <cylinderGeometry args={[0.075, 0.075, 0.24, 16, 1, false, 0, Math.PI]} />
            <meshStandardMaterial
              color="#1A7A4C"
              emissive="#198F54"
              emissiveIntensity={1.65}
              roughness={0.22}
              metalness={0.1}
              toneMapped={false}
            />
          </mesh>
          <pointLight
            position={[0.06, 0.28, 0.08]}
            intensity={6.4}
            distance={5.6}
            decay={2}
            color="#FFB86B"
          />
          {/* Soft Glowing Emerald-Warm Halo around Banker's Lamp Shade */}
          <sprite position={[0.04, 0.34, 0.06]} scale={[0.58, 0.44, 1]}>
            <spriteMaterial
              map={lightHaloTex}
              color="#7ED6A4"
              transparent
              opacity={0.34}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
        </group>

        {/* Open Leather-Bound In-Progress Journal */}
        <mesh
          position={[0.02, 0.828, 0.06]}
          rotation={[0, 0.05, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[0.44, 0.022, 0.32]} />
          <meshStandardMaterial map={journalTex} roughness={0.9} />
        </mesh>

        {/* Sherlock's Brass Magnifying Glass (Kính lúp) */}
        <group position={[-0.3, 0.828, 0.18]} rotation={[0, 0.65, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.065, 0.009, 8, 18]} />
            <meshStandardMaterial color="#CCA55E" roughness={0.3} metalness={0.85} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 0.006, 16]} />
            <meshStandardMaterial
              color="#DCE8EC"
              roughness={0.1}
              metalness={0.2}
              transparent
              opacity={0.42}
            />
          </mesh>
          <mesh position={[0.125, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.011, 0.013, 0.13, 8]} />
            <meshStandardMaterial color="#231610" roughness={0.62} />
          </mesh>
        </group>

        {/* Glass Inkwell + White Quill Feather Pen (Lọ mực & Bút lông ngỗng) */}
        <group position={[0.38, 0.815, -0.14]}>
          <mesh position={[0, 0.032, 0]}>
            <boxGeometry args={[0.075, 0.064, 0.075]} />
            <meshStandardMaterial
              color="#1A1D24"
              roughness={0.18}
              metalness={0.25}
              transparent
              opacity={0.78}
            />
          </mesh>
          <mesh position={[0, 0.072, 0]}>
            <cylinderGeometry args={[0.024, 0.026, 0.024, 10]} />
            <meshStandardMaterial color="#C6A15A" roughness={0.35} metalness={0.82} />
          </mesh>
          {/* Quill shaft + plume */}
          <mesh position={[0.04, 0.17, -0.02]} rotation={[0.12, 0.2, -0.35]}>
            <coneGeometry args={[0.028, 0.24, 8]} />
            <meshStandardMaterial color="#F2EAD6" roughness={0.85} />
          </mesh>
        </group>

        {/* Brass Spyglass Telescope (Ống kính đồng) */}
        <mesh
          position={[0.52, 0.838, 0.16]}
          rotation={[0, -0.45, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.024, 0.032, 0.28, 12]} />
          <meshStandardMaterial color="#C8A25C" roughness={0.3} metalness={0.85} />
        </mesh>

        <CordTiedBookStack position={[0.58, 0.81, -0.2]} rotationY={-0.15} />

        {/* Leather Study Chair tucked at Desk */}
        <group position={[0, 0, 0.68]} rotation={[0, Math.PI + 0.12, 0]}>
          <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.48, 0.06, 0.46]} />
            <meshStandardMaterial color="#4B1D1A" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.84, -0.21]} castShadow receiveShadow>
            <boxGeometry args={[0.46, 0.62, 0.055]} />
            <meshStandardMaterial map={walnut.map} roughness={0.7} />
          </mesh>
          {[
            [-0.2, 0.23, -0.19],
            [0.2, 0.23, -0.19],
            [-0.2, 0.23, 0.19],
            [0.2, 0.23, 0.19],
          ].map(([cx, cy, cz], i) => (
            <mesh key={i} position={[cx, cy, cz]} castShadow>
              <cylinderGeometry args={[0.02, 0.016, 0.46, 10]} />
              <meshStandardMaterial map={walnut.map} roughness={0.7} />
            </mesh>
          ))}
        </group>

        <ZoneHoverTag
          position={[0, 1.38, 0]}
          label="Hàng đợi · Bàn làm việc"
          visible={isOverview && hoveredZone === 'queue'}
        />
      </group>

      {/* ==================== ZONE 5: HÒM THƯ (BRASS LETTER BOX & WAX SEAL TRAY) ==================== */}
      <group position={[1.92, 0.01, -3.38]} {...makeZoneHandlers('mailbox')}>
        {/* Carved Walnut Console Table */}
        <mesh position={[0, 0.84, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.08, 0.05, 0.46]} />
          <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.06} />
        </mesh>
        {[
          [-0.46, 0.42, -0.18],
          [0.46, 0.42, -0.18],
          [-0.46, 0.42, 0.18],
          [0.46, 0.42, 0.18],
        ].map(([lx, ly, lz], i) => (
          <mesh key={i} position={[lx, ly, lz]} castShadow>
            <cylinderGeometry args={[0.024, 0.018, 0.84, 12]} />
            <meshStandardMaterial map={walnut.map} roughness={0.7} metalness={0.06} />
          </mesh>
        ))}

        {/* Brass-Trimmed Walnut Letter Box */}
        <group position={[-0.22, 1.02, -0.02]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.38, 0.3, 0.26]} />
            <meshStandardMaterial map={walnut.map} roughness={0.68} metalness={0.08} />
          </mesh>
          {/* Brass lid trim & mail slot */}
          <mesh position={[0, 0.155, 0]}>
            <boxGeometry args={[0.4, 0.018, 0.28]} />
            <meshStandardMaterial color="#C49F58" roughness={0.34} metalness={0.82} />
          </mesh>
          <mesh position={[0, 0.166, 0]}>
            <boxGeometry args={[0.24, 0.008, 0.032]} />
            <meshStandardMaterial color="#120C08" roughness={0.96} />
          </mesh>
        </group>

        {/* Brass Letter Tray with Crimson Wax-Sealed Parchment Envelopes */}
        <group position={[0.24, 0.88, 0.02]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.36, 0.025, 0.26]} />
            <meshStandardMaterial color="#BD9852" roughness={0.36} metalness={0.78} />
          </mesh>
          {/* Parchment Envelope */}
          <mesh position={[-0.02, 0.022, 0]} rotation={[0, 0.1, 0]} castShadow>
            <boxGeometry args={[0.24, 0.012, 0.16]} />
            <meshStandardMaterial color="#EFE3C6" roughness={0.92} />
          </mesh>
          {/* Crimson Wax Seal on Envelope */}
          <mesh position={[-0.02, 0.031, 0]} rotation={[0, 0, 0]}>
            <cylinderGeometry args={[0.024, 0.026, 0.008, 16]} />
            <meshStandardMaterial color="#8F1D22" roughness={0.42} metalness={0.12} />
          </mesh>
          {/* Brass Wax Stamp Handle */}
          <mesh position={[0.13, 0.055, -0.06]} castShadow>
            <cylinderGeometry args={[0.016, 0.022, 0.085, 12]} />
            <meshStandardMaterial color="#C8A35C" roughness={0.32} metalness={0.82} />
          </mesh>
        </group>

        <ZoneHoverTag
          position={[0, 1.38, 0.15]}
          label="Hòm thư · Dấu sáp đỏ"
          visible={isOverview && hoveredZone === 'mailbox'}
        />
      </group>

      {/* ==================== ZONE 6: NHẮN NHỦ (3 CURLED 3D PARCHMENT SHEETS PINNED ON WALL) ==================== */}
      <group position={[1.88, 2.15, -3.87]}>
        {PINNED_NOTICE_LAYOUTS.map((cfg, idx) => {
          const noteDoc = notes[idx];
          const title = noteDoc?.title?.trim() || cfg.fallbackTitle;
          return (
            <PinnedParchmentNotice3D
              key={noteDoc?.id || `pinned-notice-${idx}`}
              orderNumber={idx + 1}
              title={title}
              variant={idx}
              position={cfg.position}
              size={cfg.size}
              tiltZ={cfg.tiltZ}
              curlSeed={cfg.curlSeed}
              onOpen={() => onOpenNotice(idx)}
            />
          );
        })}
      </group>
    </group>
  );
}

export function MinimalShopRoom3D({
  activeZone,
  focusedShelfTier,
  books,
  notes,
  records,
  characters,
  isBgmPlaying,
  selectedOcId,
  onSelectZone,
  onFocusShelfTier,
  onToggleBgm,
  onOpenBook,
  onOpenNotice,
  onSelectOc,
  onWebGLFallback,
}: MinimalShopRoom3DProps) {
  const characterPosRef = useRef(new THREE.Vector3(0.65, 0.01, 1.05));
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768
  );

  useEffect(() => {
    const onResize = () => {
      setIsMobileViewport(window.innerWidth < 768);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      document.body.style.cursor = 'auto';
    };
  }, []);

  return (
    <div className="relative h-full w-full touch-none select-none overflow-hidden bg-[#14100D]">
      <WebGLErrorBoundary onError={onWebGLFallback}>
        <Canvas
          shadows
          dpr={isMobileViewport ? [1, 1.25] : [1, 1.5]}
          camera={{
            position: [1.1, 2.02, 3.32],
            fov: isMobileViewport ? 56 : 48,
            near: 0.5,
            far: 45,
          }}
          gl={{
            antialias: !isMobileViewport,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.06,
          }}
        >
          <color attach="background" args={['#14100D']} />
          <fog attach="fog" args={['#181310', 10.5, 22]} />

          {/* Procedural Indirect Environment (baked once in 1 frame for zero per-frame GPU cost) */}
          <Environment resolution={128} frames={1} environmentIntensity={0.44}>
            <Lightformer
              form="rect"
              intensity={2.4}
              color="#7BA6D4"
              position={[5, 2.2, -0.5]}
              rotation={[0, -Math.PI / 2, 0]}
              scale={[3.5, 3, 1]}
            />
            <Lightformer
              form="circle"
              intensity={2.8}
              color="#FFB668"
              position={[0, 1.2, -4.5]}
              scale={3.2}
            />
            <Lightformer
              form="circle"
              intensity={1.6}
              color="#FFE0AA"
              position={[0, 4.5, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={4}
            />
          </Environment>

          {/* Warm Base Ambient Light (#FFE6C7) Contrasting with Cool Grey-Blue Window Rain & Warm Firelight */}
          <ambientLight intensity={0.34} color="#FFE6C7" />
          <hemisphereLight args={['#B8C8D8', '#2C1C12', 0.28]} />

          <BakerStreetVictorianRoom
            activeZone={activeZone}
            focusedShelfTier={focusedShelfTier}
            books={books}
            notes={notes}
            records={records}
            characters={characters}
            isBgmPlaying={isBgmPlaying}
            selectedOcId={selectedOcId}
            characterPosRef={characterPosRef}
            isMobileViewport={isMobileViewport}
            onSelectZone={onSelectZone}
            onFocusShelfTier={onFocusShelfTier}
            onToggleBgm={onToggleBgm}
            onOpenBook={onOpenBook}
            onOpenNotice={onOpenNotice}
            onSelectOc={onSelectOc}
          />

          {/* Static Baked ContactShadows (frames={1}: rendered once at mount for locked 60 FPS) */}
          <ContactShadows
            position={[0, 0.006, 0]}
            frames={1}
            resolution={256}
            opacity={0.48}
            scale={9.2}
            blur={2.0}
            far={3.6}
            color="#0B0705"
          />

          <SmoothCameraRig
            activeZone={activeZone}
            focusedShelfTier={focusedShelfTier}
            characterPosRef={characterPosRef}
          />
        </Canvas>
      </WebGLErrorBoundary>

      {/* Zero-GPU-Cost Cinematic Film 4-Corner Vignette Overlay */}
      <div
        className="pointer-events-none fixed inset-0 z-10"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 48%, rgba(12, 8, 6, 0.32) 78%, rgba(7, 5, 4, 0.68) 100%)',
        }}
      />
    </div>
  );
}
