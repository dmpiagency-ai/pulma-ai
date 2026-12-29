export interface SampledImageMetrics {
  extractedColors: string[];
  contrastLabel: string;
  aspectLabel: string;
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function luminance(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/**
 * Extracts real dominant palette swatches, luminance contrast and aspect ratio
 * directly from an uploaded image file via an offscreen HTML5 canvas.
 */
export async function analyzeImageFileClient(dataUrl: string): Promise<SampledImageMetrics> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || 1;
        const h = img.naturalHeight || img.height || 1;
        const ratio = w / h;
        const aspectLabel =
          ratio < 0.72 ? '9:16 (Vertical)' : ratio < 0.92 ? '4:5 (Editorial)' : ratio <= 1.15 ? '1:1 (Quadrado)' : '16:9 (Horizontal)';

        const canvas = document.createElement('canvas');
        const targetSize = 48;
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ extractedColors: ['#1C1E22', '#FF681C', '#A4A7AD'], contrastLabel: 'Moderado', aspectLabel });
          return;
        }
        ctx.drawImage(img, 0, 0, targetSize, targetSize);
        const { data } = ctx.getImageData(0, 0, targetSize, targetSize);

        const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
        let minLum = 1;
        let maxLum = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 120) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const lum = luminance(r, g, b);
          if (lum < minLum) minLum = lum;
          if (lum > maxLum) maxLum = lum;

          const qR = Math.round(r / 32) * 32;
          const qG = Math.round(g / 32) * 32;
          const qB = Math.round(b / 32) * 32;
          const key = `${qR},${qG},${qB}`;
          const prev = buckets.get(key);
          if (prev) {
            prev.r += r;
            prev.g += g;
            prev.b += b;
            prev.count += 1;
          } else {
            buckets.set(key, { r, g, b, count: 1 });
          }
        }

        const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
        const colors: string[] = [];
        for (const bucket of sorted) {
          const hex = rgbToHex(bucket.r / bucket.count, bucket.g / bucket.count, bucket.b / bucket.count);
          if (!colors.includes(hex)) {
            colors.push(hex);
          }
          if (colors.length >= 4) break;
        }

        const spread = maxLum - minLum;
        const contrastLabel =
          spread > 0.72 ? 'Alto contraste (Chiaroscuro)' : spread > 0.45 ? 'Contraste médio-alto' : 'Contraste suave / tonal';

        resolve({
          extractedColors: colors.length > 0 ? colors : ['#1C1E22', '#FF681C', '#F6F6F4'],
          contrastLabel,
          aspectLabel,
        });
      } catch {
        resolve({ extractedColors: ['#1C1E22', '#FF681C', '#A4A7AD'], contrastLabel: 'Moderado', aspectLabel: 'Editorial' });
      }
    };
    img.onerror = () => {
      resolve({ extractedColors: ['#1C1E22', '#FF681C', '#A4A7AD'], contrastLabel: 'Moderado', aspectLabel: 'Editorial' });
    };
    img.src = dataUrl;
  });
}

export function fileToCompressedDataUrl(file: File, maxDim = 960): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o ficheiro de imagem.'));
    reader.onload = () => {
      const result = String(reader.result);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => resolve(result);
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}
