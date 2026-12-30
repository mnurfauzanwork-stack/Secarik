const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

const ALLOWED_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

export interface ParsedYouTubeLink {
  videoId: string;
  startSec: number;
}

function parseTimestampParam(raw: string | null): number {
  if (!raw) return 0;
  const trimmed = raw.trim().toLowerCase();
  if (/^\d+$/.test(trimmed)) {
    return Math.min(36000, Math.max(0, Number(trimmed)));
  }
  const match = trimmed.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (!match) return 0;
  const hours = Number(match[1] || 0);
  const mins = Number(match[2] || 0);
  const secs = Number(match[3] || 0);
  return Math.min(36000, Math.max(0, hours * 3600 + mins * 60 + secs));
}

export function parseYouTubeUrl(input: string): ParsedYouTubeLink | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return { videoId: trimmed, startSec: 0 };
  }

  let parsed: URL;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    parsed = new URL(withProtocol);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (!ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) return null;

  let videoId = '';
  const host = parsed.hostname.toLowerCase();
  const pathParts = parsed.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be') {
    videoId = pathParts[0] || '';
  } else if (parsed.pathname === '/watch') {
    videoId = parsed.searchParams.get('v') || '';
  } else if (pathParts[0] === 'embed' || pathParts[0] === 'shorts' || pathParts[0] === 'live') {
    videoId = pathParts[1] || '';
  }

  if (!YOUTUBE_ID_REGEX.test(videoId)) return null;

  const startSec = parseTimestampParam(
    parsed.searchParams.get('t') || parsed.searchParams.get('start'),
  );

  return { videoId, startSec };
}

export function buildYouTubeEmbedUrl(
  videoId: string,
  startSec = 0,
  endSec = 0,
  autoplay = false,
): string | null {
  if (!YOUTUBE_ID_REGEX.test(videoId)) return null;
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
  });
  const safeStart = Math.max(0, Math.floor(startSec));
  const safeEnd = Math.max(0, Math.floor(endSec));
  if (safeStart > 0) params.set('start', String(safeStart));
  if (safeEnd > safeStart) params.set('end', String(safeEnd));
  if (autoplay) params.set('autoplay', '1');
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}

export function buildYouTubeWatchUrl(videoId: string, startSec = 0): string {
  if (!YOUTUBE_ID_REGEX.test(videoId)) return '#';
  const base = `https://www.youtube.com/watch?v=${videoId}`;
  return startSec > 0 ? `${base}&t=${Math.floor(startSec)}s` : base;
}

export function formatSeconds(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function parseTimeStringToSeconds(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  if (/^\d+$/.test(trimmed)) return Math.min(36000, Math.max(0, Number(trimmed)));
  const parts = trimmed.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 2) return Math.min(36000, parts[0] * 60 + parts[1]);
  if (parts.length === 3) return Math.min(36000, parts[0] * 3600 + parts[1] * 60 + parts[2]);
  return 0;
}
