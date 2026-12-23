import { useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { Book } from '../../types/library';
import { formatReadingTime } from '../../utils/format';
import { getBookSpineTexture, getPageEdgeTexture } from './textures';

interface Book3DProps {
  book: Book;
  shelfName: string;
  position: [number, number, number];
  dimensions: { width: number; height: number; depth: number };
  leanZ?: number;
  isHovered: boolean;
  isSelected: boolean;
  onHover: (bookId: string | null) => void;
  onSelect: (book: Book, worldPos: THREE.Vector3) => void;
}

export function Book3D({
  book,
  shelfName,
  position,
  dimensions,
  leanZ = 0,
  isHovered,
  isSelected,
  onHover,
  onSelect,
}: Book3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { width, height, depth } = dimensions;

  const spineTexture = useMemo(
    () =>
      getBookSpineTexture(
        book.title,
        book.spineColor || '#2c3e50',
        book.spineTextColor || '#f8fafc'
      ),
    [book.title, book.spineColor, book.spineTextColor]
  );

  const pageEdgeTexture = useMemo(() => getPageEdgeTexture(), []);

  // Multi-material array for BoxGeometry: [+X right, -X left, +Y top, -Y bottom, +Z front(spine), -Z back(fore-edge)]
  const materials = useMemo(() => {
    const coverMat = new THREE.MeshStandardMaterial({
      color: book.spineColor || '#2c3e50',
      roughness: 0.72,
      metalness: 0.06,
    });
    const spineMat = new THREE.MeshStandardMaterial({
      map: spineTexture,
      roughness: 0.65,
      metalness: 0.08,
    });
    const pagesMat = new THREE.MeshStandardMaterial({
      map: pageEdgeTexture,
      color: '#f3ead8',
      roughness: 0.9,
      metalness: 0.0,
    });

    return [coverMat, coverMat, pagesMat, pagesMat, spineMat, pagesMat];
  }, [book.spineColor, spineTexture, pageEdgeTexture]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const speed = Math.min(1, delta * 7.5);

    const targetZ = isSelected
      ? position[2] + 0.95
      : isHovered
        ? position[2] + 0.34
        : position[2];
    const targetY = isSelected
      ? position[1] + 0.08
      : isHovered
        ? position[1] + 0.03
        : position[1];
    const targetRotX = isSelected ? 0.1 : isHovered ? 0.045 : 0;
    const targetRotZ = isHovered || isSelected ? 0 : leanZ;

    groupRef.current.position.z = THREE.MathUtils.lerp(
      groupRef.current.position.z,
      targetZ,
      speed
    );
    groupRef.current.position.y = THREE.MathUtils.lerp(
      groupRef.current.position.y,
      targetY,
      speed
    );
    groupRef.current.rotation.x = THREE.MathUtils.lerp(
      groupRef.current.rotation.x,
      targetRotX,
      speed
    );
    groupRef.current.rotation.z = THREE.MathUtils.lerp(
      groupRef.current.rotation.z,
      targetRotZ,
      speed
    );
  });

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = 'pointer';
    onHover(book.id);
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = 'auto';
    onHover(null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const worldPos = new THREE.Vector3();
    groupRef.current?.getWorldPosition(worldPos);
    onSelect(book, worldPos);
  };

  return (
    <group
      ref={groupRef}
      position={[position[0], position[1], position[2]]}
      rotation={[0, 0, leanZ]}
    >
      <mesh
        castShadow
        receiveShadow
        material={materials}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        <boxGeometry args={[width, height, depth]} />
      </mesh>

      {/* Subtle warm top highlight rim when hovered */}
      {isHovered && !isSelected && (
        <Html
          position={[0, height / 2 + 0.28, depth / 2 + 0.1]}
          center
          distanceFactor={8}
          zIndexRange={[30, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="animate-popover-in w-56 rounded-xl border border-amber-200/25 bg-[#1b1510]/92 px-3.5 py-2.5 text-left text-amber-50 shadow-2xl backdrop-blur-md">
            <p className="font-serif text-[13.5px] font-semibold leading-snug text-amber-50">
              {book.title}
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-amber-100/15 pt-1.5 text-[10.5px] text-amber-200/80">
              <span className="truncate">{shelfName}</span>
              <span className="shrink-0 font-medium text-amber-300">
                {formatReadingTime(book.content)}
              </span>
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}
