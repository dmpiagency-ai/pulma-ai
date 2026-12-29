import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export type SupportedMediaKind = 'image' | 'video' | 'audio' | 'document';

export interface StoredMediaRecord {
  mediaId: string;
  originalName: string;
  mimeType: string;
  mediaKind: SupportedMediaKind;
  sizeBytes: number;
  createdAt: number;
  fileNameOnDisk: string;
}

export const MEDIA_SIZE_LIMITS_BYTES: Record<SupportedMediaKind, number> = {
  image: 15 * 1024 * 1024, // 15 MB
  video: 50 * 1024 * 1024, // 50 MB
  audio: 25 * 1024 * 1024, // 25 MB
  document: 15 * 1024 * 1024, // 15 MB
};

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB absolute cap

const ALLOWED_MIME_MAP: Record<
  string,
  { kind: SupportedMediaKind; ext: string; canonicalMime?: string }
> = {
  'image/jpeg': { kind: 'image', ext: '.jpg', canonicalMime: 'image/jpeg' },
  'image/jpg': { kind: 'image', ext: '.jpg', canonicalMime: 'image/jpeg' },
  'image/pjpeg': { kind: 'image', ext: '.jpg', canonicalMime: 'image/jpeg' },
  'image/png': { kind: 'image', ext: '.png', canonicalMime: 'image/png' },
  'image/webp': { kind: 'image', ext: '.webp', canonicalMime: 'image/webp' },
  'image/gif': { kind: 'image', ext: '.gif', canonicalMime: 'image/gif' },
  'image/avif': { kind: 'image', ext: '.avif', canonicalMime: 'image/avif' },
  'image/heic': { kind: 'image', ext: '.heic', canonicalMime: 'image/heic' },
  'image/heif': { kind: 'image', ext: '.heif', canonicalMime: 'image/heif' },
  'image/bmp': { kind: 'image', ext: '.bmp', canonicalMime: 'image/bmp' },
  'image/x-ms-bmp': { kind: 'image', ext: '.bmp', canonicalMime: 'image/bmp' },
  'video/mp4': { kind: 'video', ext: '.mp4', canonicalMime: 'video/mp4' },
  'video/quicktime': { kind: 'video', ext: '.mov', canonicalMime: 'video/quicktime' },
  'video/webm': { kind: 'video', ext: '.webm', canonicalMime: 'video/webm' },
  'video/x-m4v': { kind: 'video', ext: '.m4v', canonicalMime: 'video/mp4' },
  'video/3gpp': { kind: 'video', ext: '.3gp', canonicalMime: 'video/3gpp' },
  'video/x-matroska': { kind: 'video', ext: '.mkv', canonicalMime: 'video/x-matroska' },
  'video/mpeg': { kind: 'video', ext: '.mpeg', canonicalMime: 'video/mpeg' },
  'audio/mpeg': { kind: 'audio', ext: '.mp3' },
  'audio/mp3': { kind: 'audio', ext: '.mp3', canonicalMime: 'audio/mpeg' },
  'audio/wav': { kind: 'audio', ext: '.wav' },
  'audio/x-wav': { kind: 'audio', ext: '.wav', canonicalMime: 'audio/wav' },
  'audio/mp4': { kind: 'audio', ext: '.m4a' },
  'audio/x-m4a': { kind: 'audio', ext: '.m4a', canonicalMime: 'audio/mp4' },
  'audio/ogg': { kind: 'audio', ext: '.ogg' },
  'audio/webm': { kind: 'audio', ext: '.weba' },
  'application/pdf': { kind: 'document', ext: '.pdf' },
  'text/plain': { kind: 'document', ext: '.txt' },
  'text/markdown': { kind: 'document', ext: '.md' },
  'application/json': { kind: 'document', ext: '.json' },
};

const EXT_FALLBACK_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jfif': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.bmp': 'image/bmp',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.3gp': 'video/3gpp',
  '.mkv': 'video/x-matroska',
  '.mpeg': 'video/mpeg',
  '.mpg': 'video/mpeg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.json': 'application/json',
};

const MEDIA_ID_REGEX = /^media_[a-f0-9]{24}$/;
const MEDIA_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

const UPLOAD_ROOT = path.resolve(os.tmpdir(), 'pulma-media-uploads');
const mediaRegistry = new Map<string, StoredMediaRecord>();

export function getMediaUploadRoot(): string {
  if (!fs.existsSync(UPLOAD_ROOT)) {
    fs.mkdirSync(UPLOAD_ROOT, { recursive: true, mode: 0o700 });
  }
  return UPLOAD_ROOT;
}

export function normalizeAndValidateMediaType(
  rawMimeType: string | undefined,
  originalName: string,
): { valid: true; mimeType: string; mediaKind: SupportedMediaKind; ext: string } | { valid: false; reason: string } {
  const cleanedMime = (rawMimeType || '').split(';')[0].trim().toLowerCase();
  const fileExt = path.extname(originalName || '').toLowerCase();

  let resolvedMime = cleanedMime;
  if (!resolvedMime || !ALLOWED_MIME_MAP[resolvedMime]) {
    const extFallback = EXT_FALLBACK_MIME[fileExt];
    if (extFallback) {
      resolvedMime = extFallback;
    }
  }

  const entry = ALLOWED_MIME_MAP[resolvedMime];
  if (!entry) {
    return {
      valid: false,
      reason: `Tipo de ficheiro não suportado (${rawMimeType || fileExt || 'desconhecido'}). Formatos aceites: JPG, PNG, WebP, GIF, AVIF, HEIC, MP4, MOV, WebM, MP3, WAV, M4A, OGG, PDF, TXT, MD e JSON.`,
    };
  }

  return {
    valid: true,
    mimeType: entry.canonicalMime || resolvedMime,
    mediaKind: entry.kind,
    ext: entry.ext,
  };
}

export function validateMediaSize(
  mediaKind: SupportedMediaKind,
  sizeBytes: number,
): { valid: true } | { valid: false; reason: string } {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { valid: false, reason: 'O ficheiro carregado está vazio.' };
  }
  const limit = MEDIA_SIZE_LIMITS_BYTES[mediaKind];
  if (sizeBytes > limit) {
    const limitMb = Math.round(limit / (1024 * 1024));
    return {
      valid: false,
      reason: `Ficheiro demasiado grande para o tipo ${mediaKind} (limite máximo: ${limitMb} MB).`,
    };
  }
  return { valid: true };
}

function pruneExpiredMedia(): void {
  const now = Date.now();
  for (const [id, rec] of mediaRegistry.entries()) {
    if (now - rec.createdAt > MEDIA_TTL_MS) {
      deleteStoredMedia(id);
    }
  }
}

export function saveUploadedMediaBuffer(params: {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  mediaKind: SupportedMediaKind;
  ext: string;
}): StoredMediaRecord {
  pruneExpiredMedia();
  const root = getMediaUploadRoot();
  const mediaId = `media_${crypto.randomBytes(12).toString('hex')}`;
  const fileNameOnDisk = `${mediaId}${params.ext}`;
  const fullPath = path.resolve(root, fileNameOnDisk);

  if (!fullPath.startsWith(`${root}${path.sep}`)) {
    throw new Error('Caminho de armazenamento inválido.');
  }

  fs.writeFileSync(fullPath, params.buffer, { mode: 0o600 });

  const safeOriginalName = path.basename(params.originalName || fileNameOnDisk).slice(0, 180);
  const record: StoredMediaRecord = {
    mediaId,
    originalName: safeOriginalName,
    mimeType: params.mimeType,
    mediaKind: params.mediaKind,
    sizeBytes: params.buffer.length,
    createdAt: Date.now(),
    fileNameOnDisk,
  };
  mediaRegistry.set(mediaId, record);
  return record;
}

export function resolveStoredMedia(
  mediaId: string | undefined,
): { record: StoredMediaRecord; filePath: string } | null {
  if (!mediaId || !MEDIA_ID_REGEX.test(mediaId)) return null;
  const record = mediaRegistry.get(mediaId);
  if (!record) return null;

  const root = getMediaUploadRoot();
  const resolved = path.resolve(root, record.fileNameOnDisk);
  if (!resolved.startsWith(`${root}${path.sep}`)) {
    return null;
  }
  if (!fs.existsSync(resolved)) {
    mediaRegistry.delete(mediaId);
    return null;
  }
  return { record, filePath: resolved };
}

export function deleteStoredMedia(mediaId: string): boolean {
  if (!MEDIA_ID_REGEX.test(mediaId)) return false;
  const record = mediaRegistry.get(mediaId);
  mediaRegistry.delete(mediaId);
  if (!record) return false;

  const root = getMediaUploadRoot();
  const resolved = path.resolve(root, record.fileNameOnDisk);
  if (resolved.startsWith(`${root}${path.sep}`) && fs.existsSync(resolved)) {
    try {
      fs.unlinkSync(resolved);
    } catch {
      // Ignore best-effort cleanup errors
    }
  }
  return true;
}
