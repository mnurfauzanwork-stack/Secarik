import type { Timestamp } from 'firebase/firestore';

export type PaperTheme = 'ivory' | 'warm' | 'mist';
export type NoteStyle = 'ivory' | 'butter' | 'sage' | 'slate';
export type PinStyle = 'pin' | 'tape';
export type AppView = 'gate' | 'letter' | 'wall' | 'admin';

export interface Letter {
  code: string;
  recipientName: string;
  title: string;
  body: string;
  signOff: string;
  dateLabel: string;
  paperTheme: PaperTheme;
  musicYoutubeId: string;
  musicTitle: string;
  musicStartSec: number;
  musicEndSec: number;
  ownerUid: string;
  openedCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface LetterDraft {
  code: string;
  recipientName: string;
  title: string;
  body: string;
  signOff: string;
  dateLabel: string;
  paperTheme: PaperTheme;
  musicUrl: string;
  musicTitle: string;
  musicStartSec: number;
  musicEndSec: number;
}

export interface Memory {
  id: string;
  message: string;
  senderName: string;
  noteStyle: NoteStyle;
  pinStyle: PinStyle;
  rotationDeg: number;
  hasPhoto: boolean;
  photoId: string;
  photoCaption: string;
  createdAt: Timestamp | null;
}

export interface MemoryPhoto {
  dataUrl: string;
  width: number;
  height: number;
  createdAt: Timestamp | null;
}

export interface AdminStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'none';
}
