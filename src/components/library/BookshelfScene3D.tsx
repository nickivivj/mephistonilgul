import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import type { Book, Shelf } from '../../types/library';
import { Book3D } from './Book3D';
import { getBookDimensions, getWoodTexture } from './textures';

export interface ShelfGroup {
  shelf: Shelf;
  books: Book[];
}

interface BookshelfScene3DProps {
  groups: ShelfGroup[];
  onOpenBook: (book: Book) => void;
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
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

interface CameraRigProps {
  focusTarget: THREE.Vector3 | null;
  defaultY: number;
  defaultZ: number;
}

function CameraRig({ focusTarget, defaultY, defaultZ }: CameraRigProps) {
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(0, defaultY, defaultZ));

  useFrame((_, delta) => {
    if (!focusTarget) return;
    const speed = Math.min(1, delta * 3.8);
    desiredPos.current.set(
      focusTarget.x * 0.7,
      focusTarget.y + 0.08,
      focusTarget.z + 2.5
    );
    camera.position.lerp(desiredPos.current, speed);
    camera.lookAt(focusTarget);
  });

  return null;
}

interface WoodenBookcaseProps {
  groups: ShelfGroup[];
  hoveredBookId: string | null;
  selectedBookId: string | null;
  onHoverBook: (id: string | null) => void;
  onSelectBook: (book: Book, worldPos: THREE.Vector3) => void;
}

function WoodenBookcase({
  groups,
  hoveredBookId,
  selectedBookId,
  onHoverBook,
  onSelectBook,
}: WoodenBookcaseProps) {
  const woodTexture = useMemo(() => getWoodTexture('walnut'), []);
  const backWoodTexture = useMemo(() => getWoodTexture('back'), []);

  const shelfCount = Math.max(2, groups.length);
  const shelfSpacing = 1.95;
  const boardThickness = 0.12;
  const sideThickness = 0.16;
  const shelfDepth = 1.45;

  // Compute required shelf width so every shelf's books sit comfortably inside
  const shelfLayouts = useMemo(() => {
    let maxRowWidth = 5.4;

    const rows = groups.map((group) => {
      const items = group.books.map((book) => ({
        book,
        dims: getBookDimensions(book.id, book.content.length),
      }));
      const totalWidth =
        items.reduce((sum, item) => sum + item.dims.width + 0.032, 0) + 0.8;
      if (totalWidth > maxRowWidth) {
        maxRowWidth = totalWidth;
      }
      return { shelf: group.shelf, items };
    });

    const innerWidth = Math.min(9.2, maxRowWidth);
    return { rows, innerWidth };
  }, [groups]);

  const innerWidth = shelfLayouts.innerWidth;
  const outerWidth = innerWidth + sideThickness * 2;
  const totalHeight = shelfCount * shelfSpacing + boardThickness * 2;
  const topY = totalHeight / 2;
  const bottomY = -totalHeight / 2;

  return (
    <group position={[0, 0, 0]}>
      {/* Back Panel */}
      <mesh
        position={[0, 0, -shelfDepth / 2 + 0.04]}
        receiveShadow
      >
        <boxGeometry args={[outerWidth - 0.04, totalHeight - 0.04, 0.08]} />
        <meshStandardMaterial
          map={backWoodTexture}
          roughness={0.85}
          metalness={0.04}
        />
      </mesh>

      {/* Left Side Wall */}
      <mesh
        position={[-innerWidth / 2 - sideThickness / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[sideThickness, totalHeight, shelfDepth]} />
        <meshStandardMaterial
          map={woodTexture}
          roughness={0.68}
          metalness={0.05}
        />
      </mesh>

      {/* Right Side Wall */}
      <mesh
        position={[innerWidth / 2 + sideThickness / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[sideThickness, totalHeight, shelfDepth]} />
        <meshStandardMaterial
          map={woodTexture}
          roughness={0.68}
          metalness={0.05}
        />
      </mesh>

      {/* Top Crown Board */}
      <mesh
        position={[0, topY - boardThickness / 2, 0.03]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[outerWidth + 0.14, boardThickness + 0.03, shelfDepth + 0.1]} />
        <meshStandardMaterial
          map={woodTexture}
          roughness={0.62}
          metalness={0.06}
        />
      </mesh>

      {/* Bottom Base Plinth */}
      <mesh
        position={[0, bottomY + boardThickness / 2 - 0.04, 0.02]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[outerWidth + 0.1, boardThickness + 0.08, shelfDepth + 0.08]} />
        <meshStandardMaterial
          map={woodTexture}
          roughness={0.7}
          metalness={0.05}
        />
      </mesh>

      {/* Individual Shelves + Books */}
      {Array.from({ length: shelfCount }).map((_, shelfIdx) => {
        // Top-most shelf is shelfIdx 0 (order 1)
        const shelfTopSurfaceY =
          topY - boardThickness - (shelfIdx + 1) * shelfSpacing + boardThickness;
        const boardCenterY = shelfTopSurfaceY - boardThickness / 2;
        const row = shelfLayouts.rows[shelfIdx];

        // Compute centered-left x placement for books on this shelf
        let cursorX = -innerWidth / 2 + 0.34;
        const placedBooks = (row?.items ?? []).map((item, bIdx, arr) => {
          const x = cursorX + item.dims.width / 2;
          cursorX += item.dims.width + 0.032;
          // Give the last book a gentle natural lean if shelf has extra room
          const hasExtraRoom = cursorX < innerWidth / 2 - 0.5;
          const isLast = bIdx === arr.length - 1 && arr.length >= 2;
          const leanZ = isLast && hasExtraRoom ? -0.055 : 0;

          return {
            ...item,
            x: leanZ !== 0 ? x + 0.05 : x,
            y: shelfTopSurfaceY + item.dims.height / 2,
            z: 0.08 + (shelfDepth / 2 - item.dims.depth / 2) * 0.22,
            leanZ,
          };
        });

        return (
          <group key={row?.shelf.id ?? `empty-shelf-${shelfIdx}`}>
            {/* Horizontal Shelf Plank */}
            {shelfIdx < shelfCount - 1 && (
              <mesh
                position={[0, boardCenterY, 0]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[innerWidth, boardThickness, shelfDepth - 0.02]} />
                <meshStandardMaterial
                  map={woodTexture}
                  roughness={0.66}
                  metalness={0.05}
                />
              </mesh>
            )}

            {/* Subtle warm under-shelf LED accent light strip */}
            <mesh
              position={[
                0,
                shelfTopSurfaceY + shelfSpacing - boardThickness - 0.015,
                0.42,
              ]}
            >
              <boxGeometry args={[innerWidth - 0.5, 0.014, 0.04]} />
              <meshBasicMaterial color="#ffe4b5" transparent opacity={0.55} />
            </mesh>

            {/* Shelf Nameplate on left edge */}
            {row && (
              <Html
                position={[
                  -innerWidth / 2 + 0.14,
                  boardCenterY - 0.01,
                  shelfDepth / 2 + 0.02,
                ]}
                transform
                occlude={false}
                distanceFactor={8.5}
                style={{ pointerEvents: 'none' }}
              >
                <div className="whitespace-nowrap rounded border border-amber-300/25 bg-[#20140c]/90 px-2.5 py-0.5 text-[10px] font-medium tracking-[0.14em] text-amber-200/90 uppercase shadow">
                  {row.shelf.name}
                </div>
              </Html>
            )}

            {/* Books standing on this shelf */}
            {placedBooks.map((placed) => (
              <Book3D
                key={placed.book.id}
                book={placed.book}
                shelfName={row?.shelf.name ?? 'Thư viện'}
                position={[placed.x, placed.y, placed.z]}
                dimensions={placed.dims}
                leanZ={placed.leanZ}
                isHovered={hoveredBookId === placed.book.id}
                isSelected={selectedBookId === placed.book.id}
                onHover={onHoverBook}
                onSelect={onSelectBook}
              />
            ))}
          </group>
        );
      })}
    </group>
  );
}

export function BookshelfScene3D({
  groups,
  onOpenBook,
  onWebGLFallback,
}: BookshelfScene3DProps) {
  const [hoveredBookId, setHoveredBookId] = useState<string | null>(null);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [focusTarget, setFocusTarget] = useState<THREE.Vector3 | null>(null);
  const [transitioning, setTransitioning] = useState(false);

  const shelfCount = Math.max(2, groups.length);
  const defaultCameraZ = Math.min(10.5, 5.8 + shelfCount * 0.85);
  const defaultCameraY = 0.25;

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  const handleSelectBook = (book: Book, worldPos: THREE.Vector3) => {
    if (transitioning) return;
    setSelectedBookId(book.id);
    setFocusTarget(worldPos.clone());
    setTransitioning(true);
    document.body.style.cursor = 'auto';

    window.setTimeout(() => {
      onOpenBook(book);
    }, 520);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#120d09]">
      <WebGLErrorBoundary onError={onWebGLFallback}>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{
            position: [0, defaultCameraY, defaultCameraZ],
            fov: 40,
            near: 0.1,
            far: 60,
          }}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
        >
          <color attach="background" args={['#140f0b']} />
          <fog attach="fog" args={['#140f0b', 11, 24]} />

          {/* Warm Library Lighting */}
          <ambientLight intensity={0.55} color="#ffe0ba" />
          <hemisphereLight args={['#ffe6c4', '#26180f', 0.45]} />

          {/* Main Warm Overhead Key Light with Soft Shadows */}
          <directionalLight
            position={[3.5, 6.5, 6.5]}
            intensity={2.1}
            color="#ffdfae"
            castShadow
            shadow-mapSize-width={2048}
            shadow-mapSize-height={2048}
            shadow-camera-near={1}
            shadow-camera-far={22}
            shadow-camera-left={-7}
            shadow-camera-right={7}
            shadow-camera-top={7}
            shadow-camera-bottom={-7}
            shadow-bias={-0.0005}
            shadow-radius={4}
          />

          {/* Soft Warm Fill Lamp from Left */}
          <pointLight
            position={[-4.5, 2.2, 4.5]}
            intensity={12}
            distance={14}
            decay={2}
            color="#ffc880"
          />

          {/* Subtle Rim Accent from Right */}
          <pointLight
            position={[4.8, -0.8, 3.8]}
            intensity={7}
            distance={12}
            decay={2}
            color="#ffdcb3"
          />

          {/* Ambient Floating Golden Dust Motes */}
          <Sparkles
            count={28}
            scale={[9, 6, 4]}
            size={1.6}
            speed={0.2}
            opacity={0.2}
            color="#ffdfa8"
          />

          {/* The Wooden Bookcase & Books */}
          <WoodenBookcase
            groups={groups}
            hoveredBookId={hoveredBookId}
            selectedBookId={selectedBookId}
            onHoverBook={setHoveredBookId}
            onSelectBook={handleSelectBook}
          />

          {/* Soft Floor Contact Shadow */}
          <ContactShadows
            position={[0, -(shelfCount * 1.95 + 0.24) / 2 - 0.08, 0]}
            opacity={0.55}
            scale={14}
            blur={2.4}
            far={4}
            color="#070402"
          />

          <CameraRig
            focusTarget={focusTarget}
            defaultY={defaultCameraY}
            defaultZ={defaultCameraZ}
          />

          <OrbitControls
            enabled={!transitioning}
            enableDamping
            dampingFactor={0.07}
            enablePan
            minDistance={3.4}
            maxDistance={13.5}
            minAzimuthAngle={-Math.PI / 5}
            maxAzimuthAngle={Math.PI / 5}
            minPolarAngle={Math.PI / 3.2}
            maxPolarAngle={Math.PI / 1.85}
          />
        </Canvas>
      </WebGLErrorBoundary>

      {/* Smooth Cinematic Transition Curtain on Book Click */}
      <div
        className={`pointer-events-none fixed inset-0 z-40 bg-[#f6efe2] transition-opacity duration-500 ${
          transitioning ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
