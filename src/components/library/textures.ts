import * as THREE from 'three';

let cachedWoodTexture: THREE.CanvasTexture | null = null;
let cachedDarkWoodTexture: THREE.CanvasTexture | null = null;
let cachedPagesTexture: THREE.CanvasTexture | null = null;
const spineTextureCache = new Map<string, THREE.CanvasTexture>();

export function getWoodTexture(variant: 'walnut' | 'back' = 'walnut'): THREE.CanvasTexture {
  if (variant === 'walnut' && cachedWoodTexture) return cachedWoodTexture;
  if (variant === 'back' && cachedDarkWoodTexture) return cachedDarkWoodTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const base = variant === 'walnut' ? '#583823' : '#2e1d13';
    const mid = variant === 'walnut' ? '#492d1b' : '#24160e';
    const dark = variant === 'walnut' ? '#362013' : '#1a0f09';
    const highlight = variant === 'walnut' ? '#6c472d' : '#3a2518';

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    // Organic horizontal wood grain bands
    for (let y = 0; y < 512; y += 2) {
      const wave =
        Math.sin(y * 0.045) * 0.5 +
        Math.sin(y * 0.13 + 1.4) * 0.3 +
        Math.sin(y * 0.31) * 0.2;
      ctx.fillStyle =
        wave > 0.35
          ? highlight
          : wave < -0.3
            ? dark
            : mid;
      ctx.globalAlpha = 0.22 + Math.abs(wave) * 0.16;
      ctx.fillRect(0, y, 512, 2);
    }

    // Subtle fine fiber streaks
    ctx.globalAlpha = 0.14;
    for (let i = 0; i < 160; i += 1) {
      const y = (i * 37) % 512;
      const len = 120 + ((i * 73) % 340);
      const x = (i * 97) % 512;
      ctx.fillStyle = i % 3 === 0 ? highlight : dark;
      ctx.fillRect(x, y, len, 1);
      if (x + len > 512) {
        ctx.fillRect(0, y, x + len - 512, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  if (variant === 'walnut') cachedWoodTexture = texture;
  else cachedDarkWoodTexture = texture;

  return texture;
}

export function getPageEdgeTexture(): THREE.CanvasTexture {
  if (cachedPagesTexture) return cachedPagesTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#efe5d3';
    ctx.fillRect(0, 0, 128, 256);

    for (let x = 0; x < 128; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? '#dfd2ba' : '#f6eee0';
      ctx.fillRect(x, 0, 1.5, 256);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  cachedPagesTexture = texture;
  return texture;
}

export function getBookSpineTexture(
  title: string,
  spineColor: string,
  spineTextColor: string
): THREE.CanvasTexture {
  const key = `${title}__${spineColor}__${spineTextColor}`;
  const existing = spineTextureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Base spine color
    ctx.fillStyle = spineColor || '#2b3a4a';
    ctx.fillRect(0, 0, 256, 1024);

    // Subtle cylindrical lighting gradient across spine width
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.32)');
    grad.addColorStop(0.14, 'rgba(255,255,255,0.10)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.03)');
    grad.addColorStop(0.86, 'rgba(0,0,0,0.10)');
    grad.addColorStop(1, 'rgba(0,0,0,0.36)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 1024);

    // Fine cloth/linen crosshatch grain
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < 1024; y += 6) {
      ctx.fillRect(0, y, 256, 1);
    }

    // Subtle decorative gilt bands at top and bottom of spine
    ctx.fillStyle = spineTextColor || '#f8f5ef';
    ctx.globalAlpha = 0.45;
    ctx.fillRect(28, 74, 200, 5);
    ctx.fillRect(28, 90, 200, 2);
    ctx.fillRect(28, 932, 200, 2);
    ctx.fillRect(28, 945, 200, 5);

    // Small minimal emblem dot at bottom
    ctx.beginPath();
    ctx.arc(128, 888, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Vertical book title typography
    const cleanTitle = (title || 'Không tiêu đề').trim();
    ctx.save();
    ctx.translate(128, 495);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = spineTextColor || '#f8f5ef';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Fit title cleanly into the spine height (~700px max length)
    let fontSize = 54;
    const maxTextWidth = 680;
    ctx.font = `600 ${fontSize}px 'Newsreader', Georgia, serif`;
    while (ctx.measureText(cleanTitle).width > maxTextWidth && fontSize > 30) {
      fontSize -= 2;
      ctx.font = `600 ${fontSize}px 'Newsreader', Georgia, serif`;
    }

    let renderedTitle = cleanTitle;
    if (ctx.measureText(renderedTitle).width > maxTextWidth) {
      while (
        renderedTitle.length > 4 &&
        ctx.measureText(`${renderedTitle}…`).width > maxTextWidth
      ) {
        renderedTitle = renderedTitle.slice(0, -1);
      }
      renderedTitle = `${renderedTitle.trim()}…`;
    }

    ctx.fillText(renderedTitle, 0, 0);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  spineTextureCache.set(key, texture);
  return texture;
}

/**
 * Deterministic organic variation for each book's thickness, height, and depth
 */
export function getBookDimensions(bookId: string, contentLength: number) {
  let hash = 2166136261;
  for (let i = 0; i < bookId.length; i += 1) {
    hash ^= bookId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const normA = ((hash >>> 0) % 1000) / 1000;
  const normB = (((hash >>> 10) ^ hash) >>> 0) % 1000 / 1000;
  const normC = (((hash >>> 20) ^ hash) >>> 0) % 1000 / 1000;

  // Content length subtly influences thickness too
  const lengthBoost = Math.min(0.06, contentLength / 60000);
  const width = 0.22 + normA * 0.08 + lengthBoost;
  const height = 1.34 + normB * 0.24;
  const depth = 1.02 + normC * 0.14;

  return { width, height, depth };
}
