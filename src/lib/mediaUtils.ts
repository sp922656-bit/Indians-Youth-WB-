import type { MediaKind } from '../types/civic';

export const MAX_MEDIA_ITEMS = 4;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB raw before compression
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB max video upload

export interface ResolvedMediaEmbed {
  kind: 'image' | 'video' | 'youtube' | 'drive' | 'link';
  src: string;
  thumbnailUrl: string | null;
  originalUrl: string;
}

function extractYouTubeId(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (host === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0];
    return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
  }
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (url.pathname === '/watch') {
      const id = url.searchParams.get('v');
      return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    const parts = url.pathname.split('/').filter(Boolean);
    if ((parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') && parts[1]) {
      return /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1]) ? parts[1] : null;
    }
  }
  return null;
}

function extractGoogleDriveId(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  if (host !== 'drive.google.com') return null;
  const match = url.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) return match[1];
  const idParam = url.searchParams.get('id');
  if (idParam && /^[a-zA-Z0-9_-]+$/.test(idParam)) return idParam;
  return null;
}

export function resolveMediaEmbed(
  rawUrl: string,
  hintKind?: MediaKind | 'none',
): ResolvedMediaEmbed | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;

  const ytId = extractYouTubeId(parsed);
  if (ytId) {
    return {
      kind: 'youtube',
      src: `https://www.youtube-nocookie.com/embed/${ytId}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
      originalUrl: parsed.toString(),
    };
  }

  const driveId = extractGoogleDriveId(parsed);
  if (driveId) {
    return {
      kind: 'drive',
      src: `https://drive.google.com/file/d/${driveId}/preview`,
      thumbnailUrl: null,
      originalUrl: parsed.toString(),
    };
  }

  const lowerPath = parsed.pathname.toLowerCase();
  if (
    hintKind === 'image' ||
    /\.(jpe?g|png|webp|gif|avif|bmp)$/.test(lowerPath)
  ) {
    return {
      kind: 'image',
      src: parsed.toString(),
      thumbnailUrl: parsed.toString(),
      originalUrl: parsed.toString(),
    };
  }

  if (
    hintKind === 'video' ||
    /\.(mp4|webm|mov|m4v|ogg)$/.test(lowerPath)
  ) {
    return {
      kind: 'video',
      src: parsed.toString(),
      thumbnailUrl: null,
      originalUrl: parsed.toString(),
    };
  }

  return {
    kind: 'link',
    src: parsed.toString(),
    thumbnailUrl: null,
    originalUrl: parsed.toString(),
  };
}

export function detectKindFromUrl(rawUrl: string): MediaKind {
  const resolved = resolveMediaEmbed(rawUrl);
  if (!resolved) return 'link';
  if (resolved.kind === 'image') return 'image';
  if (resolved.kind === 'video' || resolved.kind === 'youtube') return 'video';
  return 'link';
}

export function validateUploadFile(file: File): {
  valid: boolean;
  kind?: 'image' | 'video';
  error?: string;
} {
  if (file.type.startsWith('image/')) {
    if (file.size > MAX_IMAGE_BYTES) {
      return {
        valid: false,
        error: `"${file.name}" ছবিটি ১০ MB-এর বেশি বড়। অনুগ্রহ করে ছোট ছবি নির্বাচন করুন।`,
      };
    }
    return { valid: true, kind: 'image' };
  }
  if (file.type.startsWith('video/')) {
    if (file.size > MAX_VIDEO_BYTES) {
      return {
        valid: false,
        error: `"${file.name}" ভিডিওটি ২৫ MB-এর বেশি বড়। বড় ভিডিওর ক্ষেত্রে YouTube বা Google Drive লিংক দিন।`,
      };
    }
    return { valid: true, kind: 'video' };
  }
  return {
    valid: false,
    error: `"${file.name}" সমর্থিত ফাইল নয়। শুধু ছবি (JPG/PNG/WebP) বা ভিডিও (MP4/WebM/MOV) যুক্ত করুন।`,
  };
}

/**
 * Compresses large photos client-side via Canvas to keep uploads fast and lightweight.
 * Leaves GIFs and small JPEGs/WebPs untouched.
 */
export async function compressImageFile(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') {
    return file;
  }
  if (file.size <= 350 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const cleanBase = file.name.replace(/\.[^.]+$/, '') || 'photo';
          resolve(
            new File([blob], `${cleanBase}.jpg`, {
              type: 'image/jpeg',
              lastModified: Date.now(),
            }),
          );
        },
        'image/jpeg',
        0.82,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function sanitizeStorageFileName(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 80);
  return cleaned || 'evidence';
}
