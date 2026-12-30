export const ADMIN_EMAIL = 'mnurfauzan.work@gmail.com';

export const ASSETS = {
  heroWaxLetter: '/src/assets/images/hero_wax_letter_1798613747981.jpg',
  corkboardTexture: '/src/assets/images/corkboard_texture_1798613749859.jpg',
  samplePolaroid: '/src/assets/images/sample_polaroid_coffee_1798613747798.jpg',
} as const;

export const LETTER_LIMITS = {
  codeMin: 4,
  codeMax: 24,
  codePattern: /^[A-Z0-9][A-Z0-9_-]{3,23}$/,
  recipientMax: 80,
  titleMax: 120,
  bodyMax: 4000,
  signOffMax: 100,
  dateLabelMax: 50,
  musicTitleMax: 120,
  musicMaxSec: 36000,
} as const;

export const MEMORY_LIMITS = {
  messageMax: 400,
  senderNameMax: 40,
  photoCaptionMax: 80,
  photoDataUrlMax: 345000,
  photoMaxDim: 720,
  listLimit: 60,
} as const;

export const PAPER_THEME_META = {
  ivory: {
    label: 'Ivory Klasik',
    className: 'paper-sheet border border-[#ded6c9]',
    swatch: '#fffdf8',
  },
  warm: {
    label: 'Krem Hangat',
    className: 'paper-sheet paper-sheet-warm border border-[#dfd2bc]',
    swatch: '#faf3e4',
  },
  mist: {
    label: 'Biru Pucat',
    className: 'paper-sheet paper-sheet-mist border border-[#cfd8e0]',
    swatch: '#f1f5f7',
  },
} as const;

export const NOTE_STYLE_META = {
  ivory: {
    label: 'Ivory',
    bg: '#fffdf8',
    border: '#e1d8c8',
    text: '#23201c',
    muted: '#635b51',
    swatch: '#fffdf8',
  },
  butter: {
    label: 'Krem Mentega',
    bg: '#f7efd2',
    border: '#e0d3a5',
    text: '#2d2618',
    muted: '#665b41',
    swatch: '#f7efd2',
  },
  sage: {
    label: 'Sage Pudar',
    bg: '#e6eee7',
    border: '#c7d5c9',
    text: '#1f2b22',
    muted: '#526155',
    swatch: '#e6eee7',
  },
  slate: {
    label: 'Biru Kertas',
    bg: '#e7eef3',
    border: '#c7d4df',
    text: '#1c2833',
    muted: '#4e5d6b',
    swatch: '#e7eef3',
  },
} as const;
