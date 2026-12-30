import { LETTER_LIMITS } from './constants';

// Excludes visually ambiguous characters (0, O, 1, I, L).
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateAccessCode(length = 6): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function normalizeAccessCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9_-]/g, '');
}

export function isValidAccessCode(raw: string): boolean {
  const normalized = normalizeAccessCode(raw);
  return LETTER_LIMITS.codePattern.test(normalized);
}

export function buildShareMessage(recipientName: string, code: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return [
    `Hai ${recipientName}, aku punya secarik pesan kecil buat kamu.`,
    `Buka halaman Secarik${origin ? ` di ${origin}` : ''}, lalu masukkan kode berikut:`,
    '',
    `Kode Surat: ${code}`,
    '',
    'Setelah selesai membaca, jangan lupa mampir ke Wall of Memories ya.',
  ].join('\n');
}

export function formatIndonesianDate(date: Date = new Date()): string {
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatRelativeDate(date: Date | null): string {
  if (!date) return 'Baru saja';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Baru saja';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} mnt lalu`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} jam lalu`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)} hari lalu`;
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
