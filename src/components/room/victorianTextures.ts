import * as THREE from 'three';
import { OC_FALLBACK_PALETTES } from '../../data/shopContent';
import type { CharacterOC } from '../../types/library';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

let cachedDamask: PbrTextureSet | null = null;
let cachedHerringbone: PbrTextureSet | null = null;
let cachedWalnut: PbrTextureSet | null = null;
let cachedMarble: PbrTextureSet | null = null;
let cachedLeather: PbrTextureSet | null = null;
let cachedPersianRug: THREE.CanvasTexture | null = null;
let cachedGlobe: THREE.CanvasTexture | null = null;
let cachedGrandfatherDial: THREE.CanvasTexture | null = null;
let cachedOilPainting: THREE.CanvasTexture | null = null;
let cachedLondonNightSky: THREE.CanvasTexture | null = null;
let cachedParchmentNotice: THREE.CanvasTexture | null = null;
let cachedSoftPaperShadow: THREE.CanvasTexture | null = null;
let cachedNewspaper: THREE.CanvasTexture | null = null;
let cachedVRBulletHoles: THREE.CanvasTexture | null = null;
let cachedSoftLightHalo: THREE.CanvasTexture | null = null;
let cachedSoftSteamPuff: THREE.CanvasTexture | null = null;
let cachedScorchedChemTable: THREE.CanvasTexture | null = null;
let cachedEntranceRunner: THREE.CanvasTexture | null = null;
let cachedViolinFholes: THREE.CanvasTexture | null = null;
let cachedLeatherJournal: THREE.CanvasTexture | null = null;
const galleryArtCache = new Map<number, THREE.CanvasTexture>();
const brassPlaqueCache = new Map<string, THREE.CanvasTexture>();
const ocFrameCache = new Map<string, THREE.CanvasTexture>();
const pinnedParchmentCache = new Map<string, THREE.CanvasTexture>();

function makeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1. Victorian Damask Wallpaper PBR (#1E2B24 / #192729)
 */
export function getDamaskWallpaperTextures(): PbrTextureSet {
  if (cachedDamask) return cachedDamask;

  const size = 512;
  const mapC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  mapC.width = bumpC.width = roughC.width = size;
  mapC.height = bumpC.height = roughC.height = size;

  const mCtx = mapC.getContext('2d')!;
  const bCtx = bumpC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;

  // Matte deep Victorian moss-teal base
  mCtx.fillStyle = '#1B2924';
  mCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#DCDCDC'; // matte background
  rCtx.fillRect(0, 0, size, size);

  // Subtle vertical woven wallpaper stripes
  for (let x = 0; x < size; x += 32) {
    mCtx.fillStyle = x % 64 === 0 ? 'rgba(14, 22, 19, 0.35)' : 'rgba(38, 56, 49, 0.25)';
    mCtx.fillRect(x, 0, 14, size);
  }

  // Draw ornate Victorian damask medallion motif on all 3 PBR maps
  const drawMedallion = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    fill: string,
    stroke: string
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;

    // Outer ogee floral frame
    ctx.beginPath();
    ctx.moveTo(0, -86);
    ctx.bezierCurveTo(48, -60, 62, -26, 46, 0);
    ctx.bezierCurveTo(62, 26, 48, 60, 0, 86);
    ctx.bezierCurveTo(-48, 60, -62, 26, -46, 0);
    ctx.bezierCurveTo(-62, -26, -48, -60, 0, -86);
    ctx.closePath();
    ctx.stroke();

    // Inner stylized Victorian fleur-de-lis / acanthus leaves
    ctx.beginPath();
    ctx.moveTo(0, -62);
    ctx.quadraticCurveTo(22, -28, 0, 0);
    ctx.quadraticCurveTo(-22, -28, 0, -62);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 62);
    ctx.quadraticCurveTo(22, 28, 0, 0);
    ctx.quadraticCurveTo(-22, 28, 0, 62);
    ctx.fill();

    // Side curling scrolls
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.bezierCurveTo(dir * 38, -42, dir * 56, 8, dir * 18, 16);
      ctx.bezierCurveTo(dir * 48, 22, dir * 32, 54, 0, 16);
      ctx.closePath();
      ctx.fill();
    }

    // Center diamond rosette
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const centers = [
    [128, 128],
    [384, 128],
    [0, 384],
    [256, 384],
    [512, 384],
  ];

  for (const [cx, cy] of centers) {
    drawMedallion(mCtx, cx, cy, '#263932', '#2E433A');
    drawMedallion(bCtx, cx, cy, '#C8C8C8', '#A0A0A0');
    // Damask velvet/silk motifs slightly smoother (satin contrast against matte wall)
    drawMedallion(rCtx, cx, cy, '#8C8C8C', '#9E9E9E');
  }

  cachedDamask = {
    map: makeTex(mapC, true, 4, 2.2),
    bumpMap: makeTex(bumpC, false, 4, 2.2),
    roughnessMap: makeTex(roughC, false, 4, 2.2),
  };
  return cachedDamask;
}

/**
 * 2. Herringbone Parquet Wood Floor PBR (map + bumpMap + roughnessMap)
 */
export function getHerringboneFloorTextures(): PbrTextureSet {
  if (cachedHerringbone) return cachedHerringbone;

  const size = 1024;
  const mapC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  mapC.width = bumpC.width = roughC.width = size;
  mapC.height = bumpC.height = roughC.height = size;

  const mCtx = mapC.getContext('2d')!;
  const bCtx = bumpC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;

  mCtx.fillStyle = '#2B1B12';
  mCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#C8C8C8';
  rCtx.fillRect(0, 0, size, size);

  const tones = ['#4A3122', '#3F291C', '#543827', '#3B2519', '#4D3323', '#442C1E'];
  const bw = 128;
  const bh = 32;

  for (let row = -4; row < size / bh + 4; row += 1) {
    for (let col = -4; col < size / bw + 4; col += 1) {
      const idx = Math.abs(row * 7 + col * 13);
      const tone = tones[idx % tones.length];
      const roughVal = 92 + (idx % 5) * 14; // waxed parquet satin 0.36..0.58

      // Alternating horizontal & vertical herringbone blocks
      const x = col * bw + (row % 2 === 0 ? 0 : bw / 2);
      const y = row * bh;

      // Color block
      mCtx.fillStyle = tone;
      mCtx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      // Fine grain inside block
      mCtx.fillStyle = 'rgba(22, 12, 7, 0.22)';
      for (let g = 6; g < bh - 6; g += 5) {
        mCtx.fillRect(x + 3, y + g, bw - 6, 1);
      }

      // Bump block (raised plank, dark groove seam)
      bCtx.fillStyle = '#B8B8B8';
      bCtx.fillRect(x + 2, y + 2, bw - 4, bh - 4);

      // Roughness block
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    }
  }

  // Rotate herringbone tile slightly visually via diagonal repeat feel
  cachedHerringbone = {
    map: makeTex(mapC, true, 3, 3.5),
    bumpMap: makeTex(bumpC, false, 3, 3.5),
    roughnessMap: makeTex(roughC, false, 3, 3.5),
  };
  return cachedHerringbone;
}

/**
 * 3. Aged Dark Walnut Wood PBR (#2D1E17)
 */
export function getWalnutPbrTextures(): PbrTextureSet {
  if (cachedWalnut) return cachedWalnut;

  const size = 512;
  const mapC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  mapC.width = bumpC.width = roughC.width = size;
  mapC.height = bumpC.height = roughC.height = size;

  const mCtx = mapC.getContext('2d')!;
  const bCtx = bumpC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;

  mCtx.fillStyle = '#2F1F17';
  mCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#A8A8A8';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const wave =
      Math.sin(y * 0.045) * 0.5 +
      Math.sin(y * 0.13 + 0.8) * 0.3 +
      Math.sin(y * 0.27) * 0.2;
    mCtx.fillStyle = wave > 0.25 ? '#3E2A1F' : wave < -0.25 ? '#22150F' : '#2F1F17';
    mCtx.globalAlpha = 0.35 + Math.abs(wave) * 0.2;
    mCtx.fillRect(0, y, size, 2);

    const bVal = Math.round(128 + wave * 34);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(0, y, size, 2);

    const rVal = Math.round(165 - wave * 28);
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(0, y, size, 2);
  }
  mCtx.globalAlpha = 1;

  cachedWalnut = {
    map: makeTex(mapC, true, 1, 1),
    bumpMap: makeTex(bumpC, false, 1, 1),
    roughnessMap: makeTex(roughC, false, 1, 1),
  };
  return cachedWalnut;
}

/**
 * 4. Veined Black & Charcoal Victorian Fireplace Marble PBR
 */
export function getMarbleTextures(): PbrTextureSet {
  if (cachedMarble) return cachedMarble;

  const size = 512;
  const mapC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  mapC.width = bumpC.width = roughC.width = size;
  mapC.height = bumpC.height = roughC.height = size;

  const mCtx = mapC.getContext('2d')!;
  const bCtx = bumpC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;

  mCtx.fillStyle = '#1D1E20';
  mCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#5C5C5C'; // polished marble satin
  rCtx.fillRect(0, 0, size, size);

  // Subtle grey cloudy stone depth
  for (let i = 0; i < 36; i += 1) {
    const cx = (i * 97) % size;
    const cy = (i * 151) % size;
    const r = 40 + ((i * 29) % 80);
    const g = mCtx.createRadialGradient(cx, cy, 4, cx, cy, r);
    g.addColorStop(0, 'rgba(65, 68, 72, 0.22)');
    g.addColorStop(1, 'rgba(29, 30, 32, 0)');
    mCtx.fillStyle = g;
    mCtx.beginPath();
    mCtx.arc(cx, cy, r, 0, Math.PI * 2);
    mCtx.fill();
  }

  // Calcite & antique gold marble veins
  for (let v = 0; v < 14; v += 1) {
    const isGold = v % 4 === 0;
    mCtx.strokeStyle = isGold
      ? 'rgba(182, 152, 98, 0.35)'
      : 'rgba(205, 208, 212, 0.28)';
    mCtx.lineWidth = isGold ? 1.5 : 2.2;
    bCtx.strokeStyle = '#9C9C9C';
    bCtx.lineWidth = 1.5;

    let x = (v * 67) % size;
    let y = 0;
    mCtx.beginPath();
    bCtx.beginPath();
    mCtx.moveTo(x, y);
    bCtx.moveTo(x, y);
    while (y < size) {
      y += 28;
      x += Math.sin(y * 0.03 + v) * 26 + ((v % 2 === 0 ? 1 : -1) * 8);
      mCtx.lineTo(x, y);
      bCtx.lineTo(x, y);
    }
    mCtx.stroke();
    bCtx.stroke();
  }

  cachedMarble = {
    map: makeTex(mapC, true, 1, 1),
    bumpMap: makeTex(bumpC, false, 1, 1),
    roughnessMap: makeTex(roughC, false, 1, 1),
  };
  return cachedMarble;
}

/**
 * 5. Tufted Oxblood Chesterfield Leather PBR
 */
export function getLeatherTextures(): PbrTextureSet {
  if (cachedLeather) return cachedLeather;

  const size = 512;
  const mapC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  mapC.width = bumpC.width = roughC.width = size;
  mapC.height = bumpC.height = roughC.height = size;

  const mCtx = mapC.getContext('2d')!;
  const bCtx = bumpC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;

  mCtx.fillStyle = '#4B1D1A';
  mCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#B0B0B0';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#8C8C8C'; // semi-matte rubbed leather
  rCtx.fillRect(0, 0, size, size);

  // Diamond Chesterfield tufting grid
  const step = 64;
  for (let y = 0; y <= size; y += step) {
    for (let x = 0; x <= size; x += step) {
      const cx = x + ((y / step) % 2 === 0 ? 0 : step / 2);

      // Soft pillowed sheen in center of diamond
      const g = mCtx.createRadialGradient(cx, y, 4, cx, y, step * 0.65);
      g.addColorStop(0, 'rgba(110, 46, 38, 0.42)');
      g.addColorStop(1, 'rgba(38, 12, 10, 0)');
      mCtx.fillStyle = g;
      mCtx.beginPath();
      mCtx.arc(cx, y, step * 0.65, 0, Math.PI * 2);
      mCtx.fill();

      // Deep button dimple
      mCtx.fillStyle = '#250D0B';
      mCtx.beginPath();
      mCtx.arc(cx, y, 5.5, 0, Math.PI * 2);
      mCtx.fill();

      bCtx.fillStyle = '#282828';
      bCtx.beginPath();
      bCtx.arc(cx, y, 8, 0, Math.PI * 2);
      bCtx.fill();

      // Crease lines
      mCtx.strokeStyle = 'rgba(28, 9, 8, 0.35)';
      mCtx.lineWidth = 2;
      mCtx.beginPath();
      mCtx.moveTo(cx, y);
      mCtx.lineTo(cx + step / 2, y + step);
      mCtx.moveTo(cx, y);
      mCtx.lineTo(cx - step / 2, y + step);
      mCtx.stroke();
    }
  }

  cachedLeather = {
    map: makeTex(mapC, true, 2, 2),
    bumpMap: makeTex(bumpC, false, 2, 2),
    roughnessMap: makeTex(roughC, false, 2, 2),
  };
  return cachedLeather;
}

/**
 * 6. Ornate Crimson & Antique Gold Persian Rug
 */
export function getPersianRugTexture(): THREE.CanvasTexture {
  if (cachedPersianRug) return cachedPersianRug;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Deep crimson field
  ctx.fillStyle = '#5E1B20';
  ctx.fillRect(0, 0, 1024, 1024);

  // Outer multi-band Persian borders (navy, gold, ivory, crimson)
  const borders: Array<[number, string, number]> = [
    [18, '#1B232E', 36],
    [62, '#C29D57', 12],
    [88, '#441317', 30],
    [122, '#D8C295', 8],
    [142, '#1D2927', 22],
  ];
  for (const [inset, color, lw] of borders) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.strokeRect(inset, inset, 1024 - inset * 2, 1024 - inset * 2);
  }

  // Geometric border motifs around perimeter
  ctx.fillStyle = '#C9A45C';
  for (let i = 100; i < 924; i += 44) {
    ctx.fillRect(i, 82, 14, 14);
    ctx.fillRect(i, 928, 14, 14);
    ctx.fillRect(82, i, 14, 14);
    ctx.fillRect(928, i, 14, 14);
  }

  // Central Persian Medallion
  ctx.save();
  ctx.translate(512, 512);
  ctx.fillStyle = '#1B232E';
  ctx.beginPath();
  ctx.moveTo(0, -240);
  ctx.lineTo(185, 0);
  ctx.lineTo(0, 240);
  ctx.lineTo(-185, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#C9A45C';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#732127';
  ctx.beginPath();
  ctx.moveTo(0, -165);
  ctx.lineTo(125, 0);
  ctx.lineTo(0, 165);
  ctx.lineTo(-125, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#DFC793';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#C9A45C';
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1B232E';
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle woven wool texture lines
  ctx.fillStyle = 'rgba(20, 10, 8, 0.12)';
  for (let y = 0; y < 1024; y += 4) {
    ctx.fillRect(0, y, 1024, 1);
  }

  cachedPersianRug = makeTex(canvas, true, 1, 1);
  return cachedPersianRug;
}

/**
 * 7. Engraved Antique Brass Shelf Plaque (TRUYỆN DÀI / TRUYỆN NGẮN)
 */
export function getEngravedBrassPlaqueTexture(
  label: string,
  focused: boolean
): THREE.CanvasTexture {
  const key = `${label}__${focused ? '1' : '0'}`;
  const existing = brassPlaqueCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 128);
  if (focused) {
    grad.addColorStop(0, '#E2C383');
    grad.addColorStop(0.5, '#C7A05B');
    grad.addColorStop(1, '#9E793B');
  } else {
    grad.addColorStop(0, '#B9985A');
    grad.addColorStop(0.5, '#9A7B43');
    grad.addColorStop(1, '#755B2E');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  // Horizontal brushed brass grain
  ctx.fillStyle = 'rgba(255, 245, 215, 0.08)';
  for (let y = 0; y < 128; y += 3) {
    ctx.fillRect(0, y, 512, 1);
  }

  // Engraved recessed border & corner rivets
  ctx.strokeStyle = '#2B1F11';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 108);

  ctx.fillStyle = '#3B2B17';
  for (const [rx, ry] of [
    [28, 64],
    [484, 64],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#1D140B';
  ctx.font = "700 38px 'Inter', system-ui, sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const spaced = label.toUpperCase().split('').join('\u200A');
  ctx.fillText(spaced, 256, 66);

  const tex = makeTex(canvas, true, 1, 1);
  brassPlaqueCache.set(key, tex);
  return tex;
}

/**
 * 8. Antique Sepia World Globe Map
 */
export function getAntiqueGlobeTexture(): THREE.CanvasTexture {
  if (cachedGlobe) return cachedGlobe;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#C9B288';
  ctx.fillRect(0, 0, 512, 256);

  // Latitude / Longitude cartographic lines
  ctx.strokeStyle = 'rgba(74, 54, 34, 0.35)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Stylized vintage landmasses
  ctx.fillStyle = '#7A6242';
  const blobs = [
    [110, 95, 58, 42],
    [145, 165, 36, 48],
    [275, 86, 76, 38],
    [295, 152, 48, 45],
    [395, 102, 62, 44],
    [420, 178, 34, 24],
  ];
  for (const [bx, by, rx, ry] of blobs) {
    ctx.beginPath();
    ctx.ellipse(bx, by, rx, ry, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  cachedGlobe = makeTex(canvas, true, 1, 1);
  return cachedGlobe;
}

/**
 * 9. Victorian Grandfather Clock Circular Ivory Roman Numeral Dial
 */
export function getGrandfatherClockDialTexture(): THREE.CanvasTexture {
  if (cachedGrandfatherDial) return cachedGrandfatherDial;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm aged ivory dial face with gentle radial patina
  const ivoryGrad = ctx.createRadialGradient(256, 256, 40, 256, 256, 256);
  ivoryGrad.addColorStop(0, '#F5ECD4');
  ivoryGrad.addColorStop(0.75, '#EAE0C4');
  ivoryGrad.addColorStop(1, '#D2C19E');
  ctx.fillStyle = ivoryGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Outer brass-tinted chapter ring & fine minute track
  ctx.strokeStyle = '#4A3621';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(256, 256, 236, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(74, 54, 33, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(256, 256, 222, 0, Math.PI * 2);
  ctx.stroke();

  // 60 minute tick marks
  for (let m = 0; m < 60; m += 1) {
    const ang = (m / 60) * Math.PI * 2;
    const isHour = m % 5 === 0;
    const r0 = isHour ? 216 : 223;
    const r1 = 234;
    ctx.strokeStyle = isHour ? '#2B1E12' : 'rgba(60, 44, 28, 0.55)';
    ctx.lineWidth = isHour ? 3.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(256 + Math.sin(ang) * r0, 256 - Math.cos(ang) * r0);
    ctx.lineTo(256 + Math.sin(ang) * r1, 256 - Math.cos(ang) * r1);
    ctx.stroke();
  }

  // Roman numerals
  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#1D140D';
  ctx.font = "700 34px 'Cormorant Garamond', Georgia, serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  romans.forEach((r, i) => {
    const ang = (i / 12) * Math.PI * 2;
    const x = 256 + Math.sin(ang) * 182;
    const y = 256 - Math.cos(ang) * 182;
    ctx.fillText(r, x, y);
  });

  // Subtle London maker's mark
  ctx.fillStyle = '#5E4932';
  ctx.font = "italic 18px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText('LONDON · 221B', 256, 178);

  // Ornate clock hands (~10:10)
  ctx.strokeStyle = '#18110B';
  ctx.lineCap = 'round';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(256, 256);
  ctx.lineTo(166, 200);
  ctx.stroke();

  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(256, 256);
  ctx.lineTo(356, 172);
  ctx.stroke();

  ctx.fillStyle = '#B8924C';
  ctx.beginPath();
  ctx.arc(256, 256, 15, 0, Math.PI * 2);
  ctx.fill();

  cachedGrandfatherDial = makeTex(canvas, true, 1, 1);
  return cachedGrandfatherDial;
}

/**
 * 10. Moody Misty London Thames Victorian Oil Painting (above fireplace)
 */
export function getLondonOilPaintingTexture(): THREE.CanvasTexture {
  if (cachedOilPainting) return cachedOilPainting;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Misty twilight sky
  const sky = ctx.createLinearGradient(0, 0, 0, 240);
  sky.addColorStop(0, '#1B252E');
  sky.addColorStop(0.65, '#3B4244');
  sky.addColorStop(1, '#7D6A52');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 240);

  // Pale moon through London mist
  const moon = ctx.createRadialGradient(340, 96, 8, 340, 96, 68);
  moon.addColorStop(0, 'rgba(246, 232, 198, 0.92)');
  moon.addColorStop(1, 'rgba(246, 232, 198, 0)');
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(340, 96, 68, 0, Math.PI * 2);
  ctx.fill();

  // Victorian silhouette skyline & clock tower
  ctx.fillStyle = '#1B1C1E';
  ctx.fillRect(0, 192, 512, 48);
  ctx.fillRect(80, 140, 34, 60);
  ctx.fillRect(140, 118, 22, 82);
  ctx.beginPath();
  ctx.moveTo(140, 118);
  ctx.lineTo(151, 86);
  ctx.lineTo(162, 118);
  ctx.fill();
  ctx.fillRect(210, 154, 70, 44);
  ctx.fillRect(365, 146, 48, 52);

  // Warm gas-lamp reflections on Thames river
  const water = ctx.createLinearGradient(0, 240, 0, 384);
  water.addColorStop(0, '#2A2F33');
  water.addColorStop(1, '#15181B');
  ctx.fillStyle = water;
  ctx.fillRect(0, 240, 512, 144);

  ctx.fillStyle = 'rgba(232, 184, 108, 0.45)';
  for (let i = 0; i < 12; i += 1) {
    ctx.fillRect(142 + (i % 3) * 4, 248 + i * 9, 18 - i, 2.5);
    ctx.fillRect(330 + (i % 2) * 5, 248 + i * 10, 26 - i * 1.4, 2.5);
  }

  cachedOilPainting = makeTex(canvas, true, 1, 1);
  return cachedOilPainting;
}

/**
 * 11. High-Res Aged Parchment Notice (Nhắn nhủ)
 */
export function getVictorianParchmentNoticeTexture(): THREE.CanvasTexture {
  if (cachedParchmentNotice) return cachedParchmentNotice;

  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E5D5B4';
  ctx.fillRect(0, 0, 768, 1024);

  ctx.strokeStyle = '#BEA980';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, 746, 1002);

  ctx.strokeStyle = '#6B553A';
  ctx.lineWidth = 3;
  ctx.strokeRect(46, 46, 676, 932);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(56, 56, 656, 912);

  ctx.fillStyle = '#5E4932';
  ctx.font = "600 22px 'Inter', sans-serif";
  ctx.textAlign = 'center';
  ctx.fillText('2 2 1 B  ·  M E P H I S T O N I L G U L', 384, 126);

  ctx.fillStyle = '#261A10';
  ctx.font = "600 62px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText('Nhắn Nhủ', 384, 206);

  ctx.fillStyle = '#8B704A';
  ctx.fillRect(160, 248, 448, 2);

  const lines = [
    ['I.', 'Giữ trọn sự yên tĩnh trong thư phòng lúc đọc sách.'],
    ['II.', 'Mọi bản thảo & hồ sơ OC thuộc bản quyền của chủ tiệm.'],
    ['III.', 'Bấm vào máy hát đồng để nghe nhạc nền Vinyl.'],
    ['IV.', 'Gửi thư đóng dấu sáp đỏ nếu có tâm tư muốn chia sẻ.'],
  ];

  ctx.textAlign = 'left';
  let y = 336;
  for (const [num, text] of lines) {
    ctx.fillStyle = '#75332A';
    ctx.font = "600 32px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText(num, 86, y);

    ctx.fillStyle = '#2E2218';
    ctx.font = "500 31px 'Cormorant Garamond', Georgia, serif";
    const words = text.split(' ');
    let cur = '';
    let ly = y;
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > 500) {
        ctx.fillText(cur, 152, ly);
        cur = w;
        ly += 42;
      } else {
        cur = test;
      }
    }
    if (cur) ctx.fillText(cur, 152, ly);
    y = ly + 74;
  }

  cachedParchmentNotice = makeTex(canvas, true, 1, 1);
  return cachedParchmentNotice;
}

/**
 * 12. Open Victorian Leather Manuscript Journal Texture
 */
export function getLeatherJournalTexture(): THREE.CanvasTexture {
  if (cachedLeatherJournal) return cachedLeatherJournal;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#EFE3C6';
  ctx.fillRect(0, 0, 512, 384);

  ctx.fillStyle = '#C7B48E';
  ctx.fillRect(253, 0, 6, 384);

  ctx.strokeStyle = 'rgba(130, 108, 76, 0.28)';
  ctx.lineWidth = 1;
  for (let y = 36; y < 356; y += 22) {
    ctx.beginPath();
    ctx.moveTo(26, y);
    ctx.lineTo(234, y);
    ctx.moveTo(278, y);
    ctx.lineTo(486, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#4B3A29';
  ctx.font = "italic 22px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText('Case Notes · In Progress', 32, 54);
  ctx.fillRect(32, 76, 178, 3);
  ctx.fillRect(32, 98, 156, 3);
  ctx.fillRect(284, 54, 165, 3);
  ctx.fillRect(284, 76, 182, 3);

  cachedLeatherJournal = makeTex(canvas, true, 1, 1);
  return cachedLeatherJournal;
}

/**
 * 13. Brass-Framed Evidence Board OC Portrait Texture
 */
export function getVictorianOcPortraitTexture(
  oc: CharacterOC,
  paletteIndex = 0
): THREE.CanvasTexture {
  const key = `vic_${oc.id}__${oc.name}__${oc.epithet}`;
  const existing = ocFrameCache.get(key);
  if (existing) return existing;

  const pal = OC_FALLBACK_PALETTES[paletteIndex % OC_FALLBACK_PALETTES.length];
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 614;
  const ctx = canvas.getContext('2d')!;

  // Aged sepia dossier card
  ctx.fillStyle = '#EAE0C6';
  ctx.fillRect(0, 0, 512, 614);

  const px = 34;
  const py = 34;
  const pw = 444;
  const ph = 438;
  ctx.fillStyle = pal.bg;
  ctx.fillRect(px, py, pw, ph);

  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();

  // Warm antique vignette wash
  const vig = ctx.createRadialGradient(256, 250, 60, 256, 250, 300);
  vig.addColorStop(0, 'rgba(218, 186, 128, 0.14)');
  vig.addColorStop(1, 'rgba(38, 26, 16, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(px, py, pw, ph);

  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.ellipse(px + pw / 2, py + ph + 24, 152, 168, 0, Math.PI, 0, false);
  ctx.fill();

  ctx.fillStyle = '#EAE0C6';
  ctx.beginPath();
  ctx.moveTo(px + pw / 2 - 36, py + ph - 118);
  ctx.lineTo(px + pw / 2, py + ph - 76);
  ctx.lineTo(px + pw / 2 + 36, py + ph - 118);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#E4D2B8';
  ctx.fillRect(px + pw / 2 - 22, py + 248, 44, 56);

  ctx.fillStyle = pal.hair;
  ctx.beginPath();
  ctx.arc(px + pw / 2, py + 196, 80, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#E8D6BC';
  ctx.beginPath();
  ctx.ellipse(px + pw / 2, py + 208, 60, 70, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.hair;
  ctx.beginPath();
  ctx.arc(px + pw / 2, py + 180, 64, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();

  ctx.fillStyle = '#2B231D';
  ctx.beginPath();
  ctx.arc(px + pw / 2 - 20, py + 212, 4, 0, Math.PI * 2);
  ctx.arc(px + pw / 2 + 20, py + 212, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#9E855A';
  ctx.lineWidth = 3;
  ctx.strokeRect(px, py, pw, ph);

  ctx.fillStyle = '#2A1F16';
  ctx.font = "italic 600 38px 'Cormorant Garamond', Georgia, serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(oc.name, 256, 536);

  if (oc.epithet) {
    ctx.fillStyle = '#6E5A43';
    ctx.font = "500 20px 'Inter', sans-serif";
    ctx.fillText(oc.epithet.slice(0, 26), 256, 576);
  }

  const tex = makeTex(canvas, true, 1, 1);
  ocFrameCache.set(key, tex);
  return tex;
}

/**
 * 14. Misty Victorian London Night Sky Backdrop (#0D1B2A -> #1B263B) with pale moon & fog
 */
export function getLondonNightSkyTexture(): THREE.CanvasTexture {
  if (cachedLondonNightSky) return cachedLondonNightSky;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0, '#0D1B2A');
  skyGrad.addColorStop(0.52, '#1B263B');
  skyGrad.addColorStop(0.84, '#24364B');
  skyGrad.addColorStop(1, '#1A2736');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle night stars in upper London sky
  let seed = 2219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 60; i += 1) {
    const sx = rand() * 512;
    const sy = rand() * 230;
    const sr = 0.6 + rand() * 1.1;
    ctx.fillStyle = `rgba(215, 232, 250, ${(0.18 + rand() * 0.34).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft hazy London full moon + wide misty halo
  const moonX = 356;
  const moonY = 128;
  const halo = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 140);
  halo.addColorStop(0, 'rgba(225, 238, 252, 0.56)');
  halo.addColorStop(0.28, 'rgba(155, 192, 226, 0.24)');
  halo.addColorStop(0.68, 'rgba(95, 134, 172, 0.08)');
  halo.addColorStop(1, 'rgba(13, 27, 42, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = 'rgba(232, 242, 252, 0.88)';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 22, 0, Math.PI * 2);
  ctx.fill();

  // Drifting misty cloud wisps
  for (let i = 0; i < 8; i += 1) {
    const cx = 48 + i * 60;
    const cy = 118 + Math.sin(i * 1.5) * 44;
    const cg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 108);
    cg.addColorStop(0, 'rgba(138, 170, 200, 0.14)');
    cg.addColorStop(1, 'rgba(27, 38, 59, 0)');
    ctx.fillStyle = cg;
    ctx.fillRect(cx - 108, cy - 36, 216, 72);
  }

  // Distant foggy Victorian London chimneys & rooftops silhouette
  ctx.fillStyle = '#0B141E';
  ctx.beginPath();
  ctx.moveTo(0, 512);
  ctx.lineTo(0, 392);
  ctx.lineTo(54, 392);
  ctx.lineTo(74, 366);
  ctx.lineTo(118, 366);
  ctx.lineTo(118, 344);
  ctx.lineTo(132, 344);
  ctx.lineTo(132, 366);
  ctx.lineTo(164, 396);
  ctx.lineTo(222, 396);
  ctx.lineTo(246, 358);
  ctx.lineTo(264, 358);
  ctx.lineTo(264, 332);
  ctx.lineTo(274, 332);
  ctx.lineTo(274, 358);
  ctx.lineTo(318, 386);
  ctx.lineTo(378, 372);
  ctx.lineTo(412, 346);
  ctx.lineTo(446, 378);
  ctx.lineTo(512, 384);
  ctx.lineTo(512, 512);
  ctx.closePath();
  ctx.fill();

  // Soft warm gaslamp reflections far down Baker Street
  const lamps: [number, number][] = [
    [88, 434],
    [192, 448],
    [340, 440],
    [452, 430],
  ];
  lamps.forEach(([lx, ly]) => {
    const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 24);
    lg.addColorStop(0, 'rgba(255, 204, 128, 0.55)');
    lg.addColorStop(0.5, 'rgba(225, 155, 75, 0.16)');
    lg.addColorStop(1, 'rgba(11, 20, 30, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly, 24, 0, Math.PI * 2);
    ctx.fill();
  });

  // Lower London ground fog veil
  const fogGrad = ctx.createLinearGradient(0, 330, 0, 512);
  fogGrad.addColorStop(0, 'rgba(35, 54, 74, 0)');
  fogGrad.addColorStop(0.6, 'rgba(58, 84, 110, 0.22)');
  fogGrad.addColorStop(1, 'rgba(20, 32, 46, 0.45)');
  ctx.fillStyle = fogGrad;
  ctx.fillRect(0, 330, 512, 182);

  cachedLondonNightSky = makeTex(canvas, true, 1, 1);
  return cachedLondonNightSky;
}

/**
 * 15. Individual Aged Pinned Parchment Sheet Texture (for 3D Curled Notice Sheets)
 * Displays clear numbered index (01 / 02 / 03), wrapped title, weathered edges & manuscript lines
 */
export function getPinnedParchmentSheetTexture(
  orderNumber: number,
  title: string,
  variant = 0
): THREE.CanvasTexture {
  const cleanTitle = (title || `Nhắn nhủ 0${orderNumber}`).trim();
  const key = `${orderNumber}__${cleanTitle}__${variant}`;
  const existing = pinnedParchmentCache.get(key);
  if (existing) return existing;

  const w = 512;
  const h = 620;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Distinct warm antique parchment paper bases per sheet
  const palettes = [
    { base: '#ECE0C2', edge: '#CBB68A', stain: 'rgba(154, 118, 68, 0.14)' },
    { base: '#E6D6B2', edge: '#C2AA7B', stain: 'rgba(138, 102, 58, 0.16)' },
    { base: '#EAE0C6', edge: '#C7B286', stain: 'rgba(146, 112, 66, 0.14)' },
  ];
  const pal = palettes[variant % palettes.length];

  // Base aged parchment gradient
  const baseGrad = ctx.createLinearGradient(0, 0, w, h);
  baseGrad.addColorStop(0, pal.base);
  baseGrad.addColorStop(0.55, pal.base);
  baseGrad.addColorStop(1, pal.edge);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Organic aged tea-stain blotches (deterministic per variant)
  let seed = 731 + orderNumber * 197 + variant * 89;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 14; i += 1) {
    const cx = rand() * w;
    const cy = rand() * h;
    const r = 45 + rand() * 115;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    g.addColorStop(0, pal.stain);
    g.addColorStop(1, 'rgba(154, 118, 68, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine paper fiber speckles
  for (let i = 0; i < 420; i += 1) {
    const sx = rand() * w;
    const sy = rand() * h;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(92, 68, 42, 0.08)' : 'rgba(255, 249, 232, 0.16)';
    ctx.fillRect(sx, sy, 1.8, 1.8);
  }

  // Soft weathered darkened paper edges
  const edgeVig = ctx.createRadialGradient(
    w / 2,
    h / 2,
    w * 0.28,
    w / 2,
    h / 2,
    h * 0.66
  );
  edgeVig.addColorStop(0, 'rgba(90, 62, 32, 0)');
  edgeVig.addColorStop(0.78, 'rgba(90, 62, 32, 0.12)');
  edgeVig.addColorStop(1, 'rgba(72, 48, 24, 0.34)');
  ctx.fillStyle = edgeVig;
  ctx.fillRect(0, 0, w, h);

  // Delicate double vintage ink border inset
  ctx.strokeStyle = 'rgba(104, 78, 48, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(22, 22, w - 44, h - 44);
  ctx.strokeStyle = 'rgba(104, 78, 48, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(30, 30, w - 60, h - 60);

  // Subtle dimple shadow under the top-center brass pushpin
  const pinShadow = ctx.createRadialGradient(w / 2, 54, 2, w / 2, 54, 24);
  pinShadow.addColorStop(0, 'rgba(34, 22, 12, 0.45)');
  pinShadow.addColorStop(1, 'rgba(34, 22, 12, 0)');
  ctx.fillStyle = pinShadow;
  ctx.beginPath();
  ctx.arc(w / 2, 54, 24, 0, Math.PI * 2);
  ctx.fill();

  // Numbered index header ("01", "02", "03") in antique crimson ink
  const numStr = String(orderNumber).padStart(2, '0');
  ctx.fillStyle = '#7D2C24';
  ctx.font = "700 44px 'Cormorant Garamond', Georgia, serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numStr, w / 2, 118);

  // Thin ornamental rules flanking the number
  ctx.strokeStyle = 'rgba(125, 44, 36, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(76, 118);
  ctx.lineTo(192, 118);
  ctx.moveTo(320, 118);
  ctx.lineTo(436, 118);
  ctx.stroke();

  // Micro archivist subtitle
  ctx.fillStyle = '#6A543B';
  ctx.font = "600 15px 'Inter', system-ui, sans-serif";
  ctx.fillText('221B · NHẮN NHỦ', w / 2, 160);

  // Crisp wrapped short title of the Firestore note
  ctx.fillStyle = '#20150D';
  ctx.font = "700 40px 'Cormorant Garamond', Georgia, serif";
  const words = cleanTitle.split(/\s+/);
  const titleLines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > w - 104 && line) {
      titleLines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) titleLines.push(line);

  const visibleTitleLines = titleLines.slice(0, 3);
  let ty = 228;
  for (const tl of visibleTitleLines) {
    ctx.fillText(tl, w / 2, ty);
    ty += 48;
  }

  // Ornamental divider rule below title
  const divY = Math.max(336, ty + 8);
  ctx.fillStyle = '#8B6F48';
  ctx.fillRect(110, divY, w - 220, 2);

  // Delicate faux calligraphic manuscript ink lines (gives rich parchment presence)
  let ly = divY + 34;
  const lineWidths = [348, 326, 354, 290, 336, 224];
  ctx.fillStyle = 'rgba(62, 46, 32, 0.34)';
  for (let i = 0; i < lineWidths.length && ly < h - 98; i += 1) {
    const lw = lineWidths[i];
    ctx.fillRect(78, ly, lw, 3.2);
    // Subtle handwritten ink breaks
    ctx.fillStyle = pal.base;
    ctx.fillRect(78 + lw * 0.36, ly - 0.5, 10, 4.2);
    ctx.fillRect(78 + lw * 0.72, ly - 0.5, 8, 4.2);
    ctx.fillStyle = 'rgba(62, 46, 32, 0.34)';
    ly += 24;
  }

  // Bottom whisper hint
  ctx.fillStyle = '#6B5339';
  ctx.font = "italic 22px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText('— Bấm để mở đọc —', w / 2, h - 56);

  const tex = makeTex(canvas, true, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  pinnedParchmentCache.set(key, tex);
  return tex;
}

/**
 * 16. Feathered Soft Drop Shadow Texture for Pinned 3D Parchment Sheets
 */
export function getSoftPaperShadowTexture(): THREE.CanvasTexture {
  if (cachedSoftPaperShadow) return cachedSoftPaperShadow;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.filter = 'blur(18px)';
  ctx.fillStyle = 'rgba(8, 5, 3, 0.92)';
  ctx.fillRect(30, 30, size - 60, size - 60);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  cachedSoftPaperShadow = tex;
  return tex;
}

/**
 * 17. Folded Victorian London Newspaper ("THE TIMES · LONDON")
 */
export function getVictorianNewspaperTexture(): THREE.CanvasTexture {
  if (cachedNewspaper) return cachedNewspaper;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E5DAC2';
  ctx.fillRect(0, 0, 512, 384);

  // Subtle newsprint aging
  const vig = ctx.createRadialGradient(256, 192, 60, 256, 192, 310);
  vig.addColorStop(0, 'rgba(255, 250, 238, 0.14)');
  vig.addColorStop(1, 'rgba(92, 72, 46, 0.22)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 512, 384);

  // Masthead
  ctx.fillStyle = '#1F1914';
  ctx.font = "700 40px 'Cormorant Garamond', Georgia, serif";
  ctx.textAlign = 'center';
  ctx.fillText('THE TIMES', 256, 52);

  ctx.fillStyle = '#534535';
  ctx.font = "600 12px 'Inter', sans-serif";
  ctx.fillText('LONDON · BAKER STREET EDITION · PRICE 3d.', 256, 74);

  // Double horizontal rule
  ctx.fillStyle = '#2B221B';
  ctx.fillRect(28, 86, 456, 3);
  ctx.fillRect(28, 92, 456, 1);

  // 3 Newspaper Print Columns
  const cols = [28, 184, 340];
  const colW = 140;
  for (let c = 0; c < cols.length; c += 1) {
    const cx = cols[c];
    // Column headline
    ctx.fillStyle = '#241C16';
    ctx.fillRect(cx, 108, colW - 8, 9);
    ctx.fillRect(cx, 122, colW * 0.72, 7);

    // Body text lines
    ctx.fillStyle = 'rgba(42, 34, 27, 0.58)';
    for (let y = 144; y < 356; y += 11) {
      const w = (y + c * 17) % 33 === 0 ? colW * 0.68 : colW - 4;
      ctx.fillRect(cx, y, w, 3.2);
    }

    // Column divider rule
    if (c < cols.length - 1) {
      ctx.fillStyle = 'rgba(42, 34, 27, 0.32)';
      ctx.fillRect(cx + colW + 7, 104, 1, 254);
    }
  }

  cachedNewspaper = makeTex(canvas, true, 1, 1);
  return cachedNewspaper;
}

/**
 * 18. Authentic Museum-Style Cursive "VR" (Victoria Regina) Bullet Holes Decal (512x256, Transparent)
 * Flowing slanted Victorian handwritten calligraphy (no dot), tiny jittered revolver holes (1/2 - 1/3 size),
 * deep dark centers with soft feathered pale-ivory chipped plaster & whisper-light gunpowder soot
 */
export function getVRBulletHolesTexture(): THREE.CanvasTexture {
  if (cachedVRBulletHoles) return cachedVRBulletHoles;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  let seed = 1891;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Helper: sample points along a cubic Bezier curve to form natural handwritten cursive strokes
  const sampleCubic = (
    p0: [number, number],
    p1: [number, number],
    p2: [number, number],
    p3: [number, number],
    count: number
  ): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (let i = 0; i < count; i += 1) {
      const t = count === 1 ? 0 : i / (count - 1);
      const mt = 1 - t;
      const x =
        mt * mt * mt * p0[0] +
        3 * mt * mt * t * p1[0] +
        3 * mt * t * t * p2[0] +
        t * t * t * p3[0];
      const y =
        mt * mt * mt * p0[1] +
        3 * mt * mt * t * p1[1] +
        3 * mt * t * t * p2[1] +
        t * t * t * p3[1];
      out.push([x, y]);
    }
    return out;
  };

  // Cursive slanted Victorian "V" & "R" (no period, graceful calligraphic flourishes)
  const strokePoints: Array<[number, number]> = [
    // Cursive 'V': small entry curl -> graceful slanted left downstroke into curved bottom bowl
    ...sampleCubic([76, 78], [94, 52], [114, 54], [122, 92], 5),
    ...sampleCubic([122, 92], [132, 138], [136, 184], [148, 204], 8).slice(1),
    // Cursive 'V': sweeping curved right upstroke flaring outward into delicate top hook
    ...sampleCubic([148, 204], [166, 198], [198, 134], [234, 62], 10).slice(1),
    ...sampleCubic([234, 62], [244, 48], [254, 46], [262, 54], 3).slice(1),

    // Cursive 'R': slanted main spine with small calligraphic base serif hook
    ...sampleCubic([296, 68], [284, 114], [272, 162], [258, 202], 9),
    ...sampleCubic([258, 202], [252, 210], [244, 208], [238, 202], 2).slice(1),
    // Cursive 'R': flowing curved upper loop starting with Victorian entry flourish
    ...sampleCubic([274, 74], [304, 48], [374, 42], [386, 78], 8),
    ...sampleCubic([386, 78], [394, 108], [344, 132], [288, 134], 8).slice(1),
    // Cursive 'R': sweeping curved leg ending in an upward calligraphic tail
    ...sampleCubic([314, 134], [336, 152], [358, 186], [392, 202], 7).slice(1),
    ...sampleCubic([392, 202], [408, 206], [422, 198], [430, 186], 3).slice(1),
  ];

  for (const [rawX, rawY] of strokePoints) {
    // Organic revolver scatter jitter (position, radius & darkness vary naturally)
    const bx = rawX + (rand() - 0.5) * 5.2;
    const by = rawY + (rand() - 0.5) * 5.2;
    const r = 1.9 + rand() * 1.45; // tiny realistic bullet pocks (1/2 - 1/3 old size)
    const intensity = 0.72 + rand() * 0.28;

    // 1. Whisper-soft gunpowder smudge
    const soot = ctx.createRadialGradient(bx, by, r * 0.4, bx, by, r * 3.4);
    soot.addColorStop(0, `rgba(14, 10, 8, ${(0.28 * intensity).toFixed(2)})`);
    soot.addColorStop(0.6, `rgba(18, 14, 11, ${(0.1 * intensity).toFixed(2)})`);
    soot.addColorStop(1, 'rgba(18, 14, 11, 0)');
    ctx.fillStyle = soot;
    ctx.beginPath();
    ctx.arc(bx, by, r * 3.4, 0, Math.PI * 2);
    ctx.fill();

    // 2. Soft feathered pale greyish-ivory/tan chipped plaster aura (no hard thick rim!)
    const chipRad = r * (2.0 + rand() * 0.9);
    const chip = ctx.createRadialGradient(
      bx + (rand() - 0.5) * 1.2,
      by + (rand() - 0.5) * 1.2,
      r * 0.55,
      bx,
      by,
      chipRad
    );
    chip.addColorStop(0, `rgba(196, 186, 166, ${(0.56 * intensity).toFixed(2)})`);
    chip.addColorStop(0.55, `rgba(164, 150, 130, ${(0.26 * intensity).toFixed(2)})`);
    chip.addColorStop(1, 'rgba(140, 126, 108, 0)');
    ctx.fillStyle = chip;
    ctx.beginPath();
    ctx.arc(bx, by, chipRad, 0, Math.PI * 2);
    ctx.fill();

    // 3. Occasional micro-thin hairline plaster fracture
    if (rand() > 0.35) {
      const cracks = 1 + Math.floor(rand() * 2);
      ctx.strokeStyle = `rgba(22, 17, 13, ${(0.38 * intensity).toFixed(2)})`;
      ctx.lineWidth = 0.75;
      for (let c = 0; c < cracks; c += 1) {
        const ang = rand() * Math.PI * 2;
        const len = r * (2.1 + rand() * 2.2);
        ctx.beginPath();
        ctx.moveTo(bx + Math.cos(ang) * r * 0.7, by + Math.sin(ang) * r * 0.7);
        ctx.lineTo(bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
        ctx.stroke();
      }
    }

    // 4. Deep dark pinpoint bullet cavity (slightly irregular ellipse)
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = `rgba(7, 5, 4, ${(0.88 + rand() * 0.12).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.82, r * (0.64 + rand() * 0.24), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  cachedVRBulletHoles = tex;
  return tex;
}

/**
 * 19. Scorched & Acid-Stained Dark Oak Chemistry Workbench Top Texture
 */
export function getScorchedChemTableTexture(): THREE.CanvasTexture {
  if (cachedScorchedChemTable) return cachedScorchedChemTable;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2A1B13';
  ctx.fillRect(0, 0, size, size);

  // Deep oak grain
  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.05) * 0.5 + Math.sin(y * 0.14) * 0.3;
    ctx.fillStyle = wave > 0.2 ? '#362318' : '#1E130D';
    ctx.globalAlpha = 0.4;
    ctx.fillRect(0, y, size, 2);
  }
  ctx.globalAlpha = 1;

  // Dark char / burn scorch marks from spirit lamp experiments
  const scorches: Array<[number, number, number, string]> = [
    [176, 290, 68, 'rgba(8, 5, 3, 0.62)'],
    [320, 210, 52, 'rgba(12, 8, 5, 0.5)'],
    [130, 175, 44, 'rgba(138, 126, 98, 0.18)'], // pale acid bleach blotch
    [372, 315, 58, 'rgba(86, 108, 82, 0.16)'], // greenish chemical stain
  ];
  for (const [cx, cy, r, col] of scorches) {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(20, 12, 8, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Chemical flask rings left on oak wood
  ctx.strokeStyle = 'rgba(182, 162, 124, 0.22)';
  ctx.lineWidth = 3;
  for (const [rx, ry, rad] of [
    [140, 240, 26],
    [295, 295, 32],
    [358, 180, 20],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  cachedScorchedChemTable = makeTex(canvas, true, 1, 1);
  return cachedScorchedChemTable;
}

/**
 * 20. Victorian Entrance Hallway Runner Rug (Matching Parlor Persian Palette)
 */
export function getEntranceRunnerRugTexture(): THREE.CanvasTexture {
  if (cachedEntranceRunner) return cachedEntranceRunner;

  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#57191E';
  ctx.fillRect(0, 0, w, h);

  // Layered border bands
  const bands: Array<[number, string, number]> = [
    [14, '#1B232E', 24],
    [42, '#C29D57', 8],
    [58, '#3E1115', 18],
    [78, '#D8C295', 5],
  ];
  for (const [inset, color, lw] of bands) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  }

  // 3 central Persian medallions running along the hallway runner
  for (const cy of [240, 512, 784]) {
    ctx.save();
    ctx.translate(w / 2, cy);
    ctx.fillStyle = '#1B232E';
    ctx.beginPath();
    ctx.moveTo(0, -96);
    ctx.lineTo(84, 0);
    ctx.lineTo(0, 96);
    ctx.lineTo(-84, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#C9A45C';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#732127';
    ctx.beginPath();
    ctx.moveTo(0, -54);
    ctx.lineTo(48, 0);
    ctx.lineTo(0, 54);
    ctx.lineTo(-48, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#D5B26E';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle woven wool texture
  ctx.fillStyle = 'rgba(18, 8, 6, 0.14)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }

  cachedEntranceRunner = makeTex(canvas, true, 1, 1);
  return cachedEntranceRunner;
}

/**
 * 21. Transparent Violin Soundboard F-Holes Texture (Paired Classic S-Curve F-Holes)
 */
export function getViolinFHoleTexture(): THREE.CanvasTexture {
  if (cachedViolinFholes) return cachedViolinFholes;

  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const drawFHole = (mirror: 1 | -1) => {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(mirror, 1);

    ctx.strokeStyle = '#120804';
    ctx.fillStyle = '#120804';
    ctx.lineCap = 'round';
    ctx.lineWidth = 7.5;

    // Graceful classic f-hole S curve
    ctx.beginPath();
    ctx.moveTo(46, -54);
    ctx.bezierCurveTo(38, -22, 62, 18, 56, 56);
    ctx.stroke();

    // Upper & lower f-hole circular eyes
    ctx.beginPath();
    ctx.arc(42, -56, 7, 0, Math.PI * 2);
    ctx.arc(62, 60, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Tiny center cross notch
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(42, 0);
    ctx.lineTo(58, 0);
    ctx.stroke();

    ctx.restore();
  };

  drawFHole(1);
  drawFHole(-1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedViolinFholes = tex;
  return tex;
}

/**
 * 22. Soft Additive Radial Glow Halo (Zero-GPU-Cost Cinematic Bloom Aura for Lamps & Fire)
 */
export function getSoftLightHaloTexture(): THREE.CanvasTexture {
  if (cachedSoftLightHalo) return cachedSoftLightHalo;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(
    size / 2,
    size / 2,
    2,
    size / 2,
    size / 2,
    size / 2
  );
  g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  g.addColorStop(0.22, 'rgba(255, 232, 195, 0.52)');
  g.addColorStop(0.55, 'rgba(255, 190, 120, 0.16)');
  g.addColorStop(1, 'rgba(255, 160, 80, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSoftLightHalo = tex;
  return tex;
}

/**
 * 23. Wispy Translucent Tea Steam Puff Texture
 */
export function getSoftSteamPuffTexture(): THREE.CanvasTexture {
  if (cachedSoftSteamPuff) return cachedSoftSteamPuff;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 58);
  g.addColorStop(0, 'rgba(246, 240, 226, 0.58)');
  g.addColorStop(0.45, 'rgba(232, 224, 210, 0.24)');
  g.addColorStop(1, 'rgba(220, 212, 198, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSoftSteamPuff = tex;
  return tex;
}

/**
 * 24. Dark Moody Victorian Museum Gallery Portraits & Etchings (3 Variants)
 */
export function getVictorianGalleryArtworkTexture(
  variant: number
): THREE.CanvasTexture {
  const existing = galleryArtCache.get(variant);
  if (existing) return existing;

  const w = 320;
  const h = 400;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (variant === 0) {
    // Dark Oil Portrait of a Victorian Gentleman (Sepia Chiaroscuro)
    const bg = ctx.createRadialGradient(160, 160, 20, 160, 200, 230);
    bg.addColorStop(0, '#3D2E22');
    bg.addColorStop(0.65, '#211812');
    bg.addColorStop(1, '#120C09');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Dark coat shoulders
    ctx.fillStyle = '#14100D';
    ctx.beginPath();
    ctx.ellipse(160, 385, 118, 128, 0, Math.PI, 0);
    ctx.fill();
    // Crisp ivory Victorian cravat
    ctx.fillStyle = '#CFC1A2';
    ctx.beginPath();
    ctx.moveTo(136, 265);
    ctx.lineTo(160, 314);
    ctx.lineTo(184, 265);
    ctx.closePath();
    ctx.fill();
    // Side-lit Victorian face oval
    const face = ctx.createRadialGradient(148, 170, 8, 160, 180, 62);
    face.addColorStop(0, '#C8A984');
    face.addColorStop(0.65, '#8A6B4D');
    face.addColorStop(1, '#3B2B1E');
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.ellipse(160, 182, 46, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    // Dark swept hair & mustache silhouette
    ctx.fillStyle = '#1D1510';
    ctx.beginPath();
    ctx.arc(160, 152, 48, Math.PI * 0.98, Math.PI * 2.02);
    ctx.fill();
    ctx.fillRect(142, 206, 36, 8);
  } else if (variant === 1) {
    // Antique Sepia Engraving: Misty London Bridge & Gaslamps
    ctx.fillStyle = '#C9B997';
    ctx.fillRect(0, 0, w, h);
    // Double matted engraving border
    ctx.strokeStyle = '#5C4A34';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.fillStyle = '#9E8C6D';
    ctx.fillRect(38, 42, w - 76, 244);

    // Misty sky hatching lines
    ctx.strokeStyle = 'rgba(46, 35, 24, 0.22)';
    ctx.lineWidth = 1;
    for (let y = 46; y < 200; y += 5) {
      ctx.beginPath();
      ctx.moveTo(40, y);
      ctx.lineTo(w - 40, y);
      ctx.stroke();
    }
    // Bridge arches & gothic tower silhouette
    ctx.fillStyle = '#2A2018';
    ctx.fillRect(38, 204, w - 76, 82);
    ctx.fillRect(92, 118, 28, 92);
    ctx.fillRect(204, 134, 24, 76);
    ctx.beginPath();
    ctx.moveTo(92, 118);
    ctx.lineTo(106, 84);
    ctx.lineTo(120, 118);
    ctx.fill();
    ctx.fillStyle = '#B8A684';
    for (const ax of [86, 160, 234]) {
      ctx.beginPath();
      ctx.arc(ax, 244, 24, Math.PI, 0);
      ctx.fill();
    }
    // Caption plate
    ctx.fillStyle = '#2B2016';
    ctx.font = "italic 18px 'Cormorant Garamond', Georgia, serif";
    ctx.textAlign = 'center';
    ctx.fillText('Westminster · 1888', w / 2, 326);
  } else {
    // Dark Victorian Scientific / Cameo Silhouette Plate
    ctx.fillStyle = '#221C16';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#9C7E49';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, w - 40, h - 40);

    // Oval antique sepia cartouche
    ctx.fillStyle = '#CDBB97';
    ctx.beginPath();
    ctx.ellipse(160, 186, 94, 118, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4B3A26';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Classic Victorian Profile Silhouette inside Cameo
    ctx.fillStyle = '#1E1611';
    ctx.beginPath();
    ctx.arc(160, 162, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(162, 248, 48, 54, 0, Math.PI, 0);
    ctx.fill();
    // Stylized deerstalker brim silhouette
    ctx.fillRect(114, 144, 92, 10);

    ctx.fillStyle = '#C9B282';
    ctx.font = "600 14px 'Inter', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText('BAKER ST. STUDY', w / 2, 344);
  }

  // Aged dark varnish edge vignette on all gallery works
  const vig = ctx.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, 230);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(12, 8, 5, 0.45)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  const tex = makeTex(canvas, true, 1, 1);
  galleryArtCache.set(variant, tex);
  return tex;
}
