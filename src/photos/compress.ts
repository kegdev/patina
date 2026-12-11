// Shrinks a photo on the device before it is stored in Firestore. Re-encoding through a
// canvas also drops EXIF data, including the GPS location embedded by phone cameras.

export const MAX_EDGE = 1280;
/** Stays under the 400,000-character limit in firestore.rules. */
export const MAX_DATA_URL_CHARS = 380_000;
const QUALITIES = [0.82, 0.72, 0.62, 0.52];

export interface CompressedPhoto {
  dataUrl: string;
  width: number;
  height: number;
}

export class UnsupportedPhotoError extends Error {
  constructor() {
    super('This photo format can’t be read here. Try a JPEG or PNG, or add it from your phone.');
  }
}

export function fitWithin(width: number, height: number, maxEdge: number): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

type Encoder = (width: number, height: number, quality: number) => string;

/** Lowers JPEG quality, then size, until the data URL fits. */
export function encodeUnder(width: number, height: number, encode: Encoder, maxChars: number): CompressedPhoto {
  let w = width;
  let h = height;
  for (let round = 0; round < 4; round++) {
    for (const q of QUALITIES) {
      const dataUrl = encode(w, h, q);
      if (dataUrl.length <= maxChars) return { dataUrl, width: w, height: h };
    }
    w = Math.max(1, Math.round(w * 0.8));
    h = Math.max(1, Math.round(h * 0.8));
  }
  throw new Error('This photo could not be made small enough to save.');
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new UnsupportedPhotoError());
    };
    img.src = url;
  });
}

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    // Applies the camera's rotation flag, so portrait photos stay upright.
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return loadImage(file);
  }
}

export async function compressPhoto(file: File): Promise<CompressedPhoto> {
  if (file.type && !file.type.startsWith('image/')) throw new UnsupportedPhotoError();
  const source = await decode(file);
  const { width, height } = fitWithin(source.width, source.height, MAX_EDGE);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot process photos.');
  const encode: Encoder = (w, h, quality) => {
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = '#ffffff'; // JPEG has no transparency
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(source, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', quality);
  };
  try {
    return encodeUnder(width, height, encode, MAX_DATA_URL_CHARS);
  } finally {
    if ('close' in source) source.close();
  }
}
