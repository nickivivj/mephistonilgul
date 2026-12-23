import * as THREE from 'three';
import { OC_FALLBACK_PALETTES } from '../../data/shopContent';
import type { CharacterOC } from '../../types/library';

let cachedAgedWood: THREE.CanvasTexture | null = null;
let cachedDarkWood: THREE.CanvasTexture | null = null;
let cachedCeilingWood: THREE.CanvasTexture | null = null;
let cachedVintageFloor: THREE.CanvasTexture | null = null;
let cachedAgedPlaster: THREE.CanvasTexture | null = null;
let cachedShutterMetal: THREE.CanvasTexture | null = null;
let cachedNoticeBoard: THREE.CanvasTexture | null = null;
let cachedNotebook: THREE.CanvasTexture | null = null;
let cachedWovenRug: THREE.CanvasTexture | null = null;
let cachedClockFace: THREE.CanvasTexture | null = null;
let cachedMilkLabel: THREE.CanvasTexture | null = null;
const polaroidCache = new Map<string, THREE.CanvasTexture>();
const shelfTagCache = new Map<string, THREE.CanvasTexture>();

/**
 * High-detail aged Showa Japanese wood texture (#5C4033 / #4A3525)
 */
export function getAgedWoodTexture(
  tone: 'medium' | 'dark' = 'medium'
): THREE.CanvasTexture {
  if (tone === 'medium' && cachedAgedWood) return cachedAgedWood;
  if (tone === 'dark' && cachedDarkWood) return cachedDarkWood;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const base = tone === 'medium' ? '#5C4033' : '#4A3525';
    const hi = tone === 'medium' ? '#70513F' : '#5B422F';
    const lo = tone === 'medium' ? '#432D22' : '#352419';

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1024, 1024);

    for (let y = 0; y < 1024; y += 2) {
      const wave =
        Math.sin(y * 0.024) * 0.5 +
        Math.sin(y * 0.075 + 1.1) * 0.3 +
        Math.sin(y * 0.19) * 0.2;
      ctx.fillStyle = wave > 0.25 ? hi : wave < -0.25 ? lo : base;
      ctx.globalAlpha = 0.26 + Math.abs(wave) * 0.16;
      ctx.fillRect(0, y, 1024, 2);
    }

    // Fine aged grain fibers
    ctx.globalAlpha = 0.22;
    for (let i = 0; i < 360; i += 1) {
      const y = (i * 29) % 1024;
      const x = (i * 113) % 1024;
      const len = 140 + ((i * 71) % 520);
      ctx.fillStyle = i % 2 === 0 ? lo : hi;
      ctx.fillRect(x, y, len, 1.5);
    }

    // Subtle wood knots
    ctx.globalAlpha = 0.18;
    for (let k = 0; k < 5; k += 1) {
      const kx = ((k * 233 + 120) % 820) + 100;
      const ky = ((k * 197 + 140) % 820) + 100;
      ctx.fillStyle = lo;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 34, 11, 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  if (tone === 'medium') cachedAgedWood = tex;
  else cachedDarkWood = tex;
  return tex;
}

/**
 * Weathered cedar ceiling plank texture
 */
export function getCeilingWoodTexture(): THREE.CanvasTexture {
  if (cachedCeilingWood) return cachedCeilingWood;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const planks = 10;
    const h = 1024 / planks;
    for (let i = 0; i < planks; i += 1) {
      const y = i * h;
      ctx.fillStyle = i % 2 === 0 ? '#553E2E' : '#4E3829';
      ctx.fillRect(0, y, 1024, h);
      ctx.fillStyle = '#342419';
      ctx.globalAlpha = 0.45;
      ctx.fillRect(0, y, 1024, 3);
      ctx.globalAlpha = 0.16;
      for (let g = 8; g < h - 8; g += 7) {
        ctx.fillRect(0, y + g, 1024, 1.5);
      }
      ctx.globalAlpha = 1;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedCeilingWood = tex;
  return tex;
}

/**
 * High-res weathered wooden floorboards with plank seams & subtle nail marks
 */
export function getVintageFloorTexture(): THREE.CanvasTexture {
  if (cachedVintageFloor) return cachedVintageFloor;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const plankCount = 8;
    const plankH = 1024 / plankCount;
    const tones = [
      '#5C4132',
      '#52392B',
      '#614636',
      '#4D3528',
      '#5A3F30',
      '#50372A',
      '#5D4334',
      '#4E3629',
    ];

    for (let i = 0; i < plankCount; i += 1) {
      const y = i * plankH;
      ctx.fillStyle = tones[i % tones.length];
      ctx.fillRect(0, y, 1024, plankH);

      // Worn longitudinal wood grain
      ctx.fillStyle = '#3A261C';
      ctx.globalAlpha = 0.18;
      for (let g = 6; g < plankH - 6; g += 7) {
        ctx.fillRect(0, y + g, 1024, 1.5);
      }

      // Highlighted worn center strip
      ctx.fillStyle = '#735542';
      ctx.globalAlpha = 0.12;
      ctx.fillRect(0, y + plankH * 0.28, 1024, plankH * 0.44);

      // Plank seams
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = '#281A12';
      ctx.fillRect(0, y, 1024, 3);

      // Staggered vertical end-joint + tiny vintage nail dots
      const jointX = ((i * 293 + 180) % 760) + 120;
      ctx.fillRect(jointX, y, 3, plankH);

      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#241811';
      ctx.beginPath();
      ctx.arc(jointX - 16, y + 22, 3, 0, Math.PI * 2);
      ctx.arc(jointX - 16, y + plankH - 22, 3, 0, Math.PI * 2);
      ctx.arc(jointX + 18, y + 22, 3, 0, Math.PI * 2);
      ctx.arc(jointX + 18, y + plankH - 22, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedVintageFloor = tex;
  return tex;
}

/**
 * Aged lime plaster wall texture (#C8BFA8) with organic warm mottled patina
 */
export function getAgedPlasterTexture(): THREE.CanvasTexture {
  if (cachedAgedPlaster) return cachedAgedPlaster;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#C8BFA8';
    ctx.fillRect(0, 0, 512, 512);

    // Soft organic lime-plaster cloudy mottling
    for (let i = 0; i < 65; i += 1) {
      const cx = (i * 97) % 512;
      const cy = (i * 151) % 512;
      const r = 36 + ((i * 37) % 78);
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      const col = i % 2 === 0 ? 'rgba(164, 150, 124, 0.14)' : 'rgba(220, 212, 192, 0.15)';
      grad.addColorStop(0, col);
      grad.addColorStop(1, 'rgba(200, 191, 168, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine sandy plaster speckle
    for (let i = 0; i < 2200; i += 1) {
      const x = (i * 71) % 512;
      const y = (i * 137) % 512;
      ctx.fillStyle = i % 2 === 0 ? '#B5AA92' : '#D5CCB7';
      ctx.globalAlpha = 0.22;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedAgedPlaster = tex;
  return tex;
}

/**
 * High-detail corrugated weathered Japanese steel shutter door
 */
export function getShutterTexture(): THREE.CanvasTexture {
  if (cachedShutterMetal) return cachedShutterMetal;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#535856';
    ctx.fillRect(0, 0, 512, 1024);

    const slatH = 44;
    for (let y = 0; y < 1024; y += slatH) {
      // Deep crease shadow
      ctx.fillStyle = '#303432';
      ctx.fillRect(0, y, 512, 5);
      // Soft oxidized ridge highlight
      ctx.fillStyle = '#686F6B';
      ctx.fillRect(0, y + 5, 512, 7);
      // Main slat face
      ctx.fillStyle = '#525755';
      ctx.fillRect(0, y + 12, 512, slatH - 18);
      // Bottom fold shadow
      ctx.fillStyle = '#3F4442';
      ctx.fillRect(0, y + slatH - 6, 512, 6);
    }

    // Subtle vertical side tracks & aged rust/dust patina near bottom
    ctx.fillStyle = 'rgba(62, 48, 36, 0.24)';
    ctx.fillRect(0, 760, 512, 264);

    // Fine vertical brush streaks
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let x = 0; x < 512; x += 6) {
      ctx.fillRect(x, 0, 1, 1024);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedShutterMetal = tex;
  return tex;
}

/**
 * Ultra-crisp high-res 3D Shelf Label Tag texture (TRUYỆN DÀI / TRUYỆN NGẮN)
 */
export function getShelfLabelTagTexture(
  label: string,
  focused: boolean
): THREE.CanvasTexture {
  const key = `${label}__${focused ? '1' : '0'}`;
  const existing = shelfTagCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Aged cream paper or dark ink when focused
    ctx.fillStyle = focused ? '#2E231A' : '#EDE1C6';
    ctx.fillRect(0, 0, 512, 128);

    // Subtle paper grain
    ctx.fillStyle = focused ? 'rgba(255,255,255,0.03)' : 'rgba(130,104,70,0.06)';
    for (let i = 0; i < 300; i += 1) {
      ctx.fillRect((i * 47) % 512, (i * 23) % 128, 3, 2);
    }

    // Crisp hairline border
    ctx.strokeStyle = focused ? '#C4A878' : '#8F7A58';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 112);

    // Tiny brass tack dots on left & right
    ctx.fillStyle = '#B59663';
    ctx.beginPath();
    ctx.arc(32, 64, 7, 0, Math.PI * 2);
    ctx.arc(480, 64, 7, 0, Math.PI * 2);
    ctx.fill();

    // Crisp Inter uppercase wide-tracked typography
    ctx.fillStyle = focused ? '#F5EBD4' : '#261D15';
    ctx.font = "600 40px 'Inter', system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const spaced = label.toUpperCase().split('').join('\u200A');
    ctx.fillText(spaced, 256, 66);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  shelfTagCache.set(key, tex);
  return tex;
}

/**
 * High-res Notice Board aged kraft paper texture (1024x1360) with crisp readable text
 */
export function getVintageNoticeTexture(): THREE.CanvasTexture {
  if (cachedNoticeBoard) return cachedNoticeBoard;

  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Aged kraft-cream paper
    ctx.fillStyle = '#E8DCC2';
    ctx.fillRect(0, 0, 768, 1024);

    // Subtle aged edge darkening
    ctx.strokeStyle = '#C9B896';
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, 750, 1006);

    // Fine double inner border
    ctx.strokeStyle = '#9D8A6B';
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, 684, 940);

    // Paper fiber grain
    for (let i = 0; i < 1200; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(120,96,65,0.06)' : 'rgba(255,250,235,0.08)';
      ctx.fillRect((i * 89) % 768, (i * 173) % 1024, 3, 2);
    }

    // Header
    ctx.fillStyle = '#5B4A38';
    ctx.font = "600 22px 'Inter', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText('M E P H I S T O N I L G U L', 384, 118);

    ctx.fillStyle = '#2B2017';
    ctx.font = "600 58px 'Newsreader', Georgia, serif";
    ctx.fillText('Nhắn nhủ của tiệm', 384, 192);

    ctx.fillStyle = '#9D8A6B';
    ctx.fillRect(140, 232, 488, 2);

    // Crisp numbered rules
    const items = [
      ['01.', 'Xin giữ nhịp chậm và sự yên tĩnh khi đọc sách.'],
      ['02.', 'Mọi câu chuyện & OC thuộc bản quyền của tiệm.'],
      ['03.', 'Bỏ thư tâm tư qua khe cửa sắt nếu cần sẻ chia.'],
      ['04.', 'Bôi đen từ để tra từ điển, bấm [1] xem chú thích.'],
    ];

    ctx.textAlign = 'left';
    let y = 320;
    for (const [num, line] of items) {
      ctx.fillStyle = '#7A5B3E';
      ctx.font = "600 28px 'Inter', monospace";
      ctx.fillText(num, 82, y);

      ctx.fillStyle = '#33271D';
      ctx.font = "500 30px 'Newsreader', Georgia, serif";
      // Word wrap nicely across max width 520px
      const words = line.split(' ');
      let cur = '';
      let lineY = y;
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w;
        if (ctx.measureText(test).width > 515) {
          ctx.fillText(cur, 152, lineY);
          cur = w;
          lineY += 42;
        } else {
          cur = test;
        }
      }
      if (cur) ctx.fillText(cur, 152, lineY);
      y = lineY + 78;
    }

    // Small signature footer
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6E5A44';
    ctx.font = "italic 28px 'Newsreader', Georgia, serif";
    ctx.fillText('— Chúc bạn một buổi tối bình yên —', 384, 912);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedNoticeBoard = tex;
  return tex;
}

/**
 * Yellowed vintage Polaroid photo texture generated for each Firestore CharacterOC
 */
export function getVintagePolaroidTexture(
  oc: CharacterOC,
  paletteIndex = 0
): THREE.CanvasTexture {
  const key = `${oc.id}__${oc.name}__${oc.epithet}`;
  const existing = polaroidCache.get(key);
  if (existing) return existing;

  const pal = OC_FALLBACK_PALETTES[paletteIndex % OC_FALLBACK_PALETTES.length];
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 614;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#EFE4CA';
    ctx.fillRect(0, 0, 512, 614);

    ctx.strokeStyle = '#D5C6A5';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 606);

    const px = 34;
    const py = 36;
    const pw = 444;
    const ph = 438;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(px, py, pw, ph);

    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();

    ctx.fillStyle = '#D9B982';
    ctx.globalAlpha = 0.18;
    ctx.fillRect(px, py, pw, ph);
    ctx.globalAlpha = 1;

    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.ellipse(px + pw / 2, py + ph + 24, 152, 168, 0, Math.PI, 0, false);
    ctx.fill();

    ctx.fillStyle = '#EFE4CA';
    ctx.beginPath();
    ctx.moveTo(px + pw / 2 - 36, py + ph - 118);
    ctx.lineTo(px + pw / 2, py + ph - 76);
    ctx.lineTo(px + pw / 2 + 36, py + ph - 118);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#E6D4BC';
    ctx.fillRect(px + pw / 2 - 22, py + 248, 44, 56);

    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.arc(px + pw / 2, py + 196, 80, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#EBDAC3';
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

    ctx.strokeStyle = '#6B5644';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px + pw / 2, py + 234, 10, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.restore();

    ctx.strokeStyle = '#C9B998';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);

    ctx.fillStyle = '#3F3227';
    ctx.font = "italic 34px 'Newsreader', Georgia, serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const caption = oc.epithet
      ? `${oc.name} · ${oc.epithet.slice(0, 14)}`
      : oc.name;
    ctx.fillText(caption, 256, 546);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  polaroidCache.set(key, tex);
  return tex;
}

/**
 * Open vintage grid-lined notebook texture
 */
export function getVintageNotebookTexture(): THREE.CanvasTexture {
  if (cachedNotebook) return cachedNotebook;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#EFE6D0';
    ctx.fillRect(0, 0, 512, 384);

    // Subtle square grid
    ctx.strokeStyle = '#D6C8AC';
    ctx.lineWidth = 1;
    for (let x = 20; x < 512; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 20);
      ctx.lineTo(x, 364);
      ctx.stroke();
    }
    for (let y = 20; y < 384; y += 24) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(492, y);
      ctx.stroke();
    }

    // Center binding crease
    ctx.fillStyle = '#C5B698';
    ctx.fillRect(253, 0, 6, 384);

    // Ink script lines
    ctx.fillStyle = '#534334';
    ctx.fillRect(34, 48, 128, 5);
    ctx.fillRect(34, 78, 174, 4);
    ctx.fillRect(34, 102, 152, 4);
    ctx.fillRect(284, 48, 118, 5);
    ctx.fillRect(284, 78, 166, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedNotebook = tex;
  return tex;
}

/**
 * Woven vintage floor rug texture
 */
export function getWovenRugTexture(): THREE.CanvasTexture {
  if (cachedWovenRug) return cachedWovenRug;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#786854';
    ctx.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y += 5) {
      ctx.fillStyle = y % 10 === 0 ? '#6C5C49' : '#85745E';
      ctx.fillRect(0, y, 512, 3);
    }
    for (let x = 0; x < 512; x += 12) {
      ctx.fillStyle = '#5B4C3B';
      ctx.globalAlpha = 0.2;
      ctx.fillRect(x, 0, 3, 512);
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = '#46392C';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, 488, 488);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedWovenRug = tex;
  return tex;
}

/**
 * Vintage Showa round wall clock dial
 */
export function getVintageClockTexture(): THREE.CanvasTexture {
  if (cachedClockFace) return cachedClockFace;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#ECE1C8';
    ctx.beginPath();
    ctx.arc(128, 128, 126, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#6D5B45';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 114, 0, Math.PI * 2);
    ctx.stroke();

    // Hour ticks
    ctx.fillStyle = '#2B2017';
    for (let i = 0; i < 12; i += 1) {
      const ang = (i / 12) * Math.PI * 2;
      const x = 128 + Math.sin(ang) * 94;
      const y = 128 - Math.cos(ang) * 94;
      ctx.beginPath();
      ctx.arc(x, y, i % 3 === 0 ? 5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Clock hands frozen gently around 19:50 evening twilight
    ctx.strokeStyle = '#2B2017';
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(86, 152);
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(86, 86);
    ctx.stroke();

    ctx.fillStyle = '#8F6D3F';
    ctx.beginPath();
    ctx.arc(128, 128, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedClockFace = tex;
  return tex;
}

/**
 * Tiny Namiya wooden milk box label texture
 */
export function getMilkBoxLabelTexture(): THREE.CanvasTexture {
  if (cachedMilkLabel) return cachedMilkLabel;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#E9DDC2';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#8B7455';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 240, 112);

    ctx.fillStyle = '#3A2B1F';
    ctx.font = "600 32px 'Newsreader', Georgia, serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Hộp thư gỗ', 128, 64);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedMilkLabel = tex;
  return tex;
}
