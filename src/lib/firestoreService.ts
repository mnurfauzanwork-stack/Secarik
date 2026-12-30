import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { LETTER_LIMITS, MEMORY_LIMITS } from './constants';
import { normalizeAccessCode } from './codes';
import type { CompressedPhotoResult } from './imageUtils';
import type { Letter, Memory, MemoryPhoto, NoteStyle, PaperTheme, PinStyle } from '../types';

// In-memory cache so re-opening Polaroids avoids duplicate Firestore reads.
const photoCache = new Map<string, MemoryPhoto>();

function mapLetterDoc(id: string, data: Record<string, unknown>): Letter {
  return {
    code: typeof data.code === 'string' ? data.code : id,
    recipientName: typeof data.recipientName === 'string' ? data.recipientName : '',
    title: typeof data.title === 'string' ? data.title : '',
    body: typeof data.body === 'string' ? data.body : '',
    signOff: typeof data.signOff === 'string' ? data.signOff : '',
    dateLabel: typeof data.dateLabel === 'string' ? data.dateLabel : '',
    paperTheme:
      data.paperTheme === 'warm' || data.paperTheme === 'mist' ? data.paperTheme : 'ivory',
    musicYoutubeId: typeof data.musicYoutubeId === 'string' ? data.musicYoutubeId : '',
    musicTitle: typeof data.musicTitle === 'string' ? data.musicTitle : '',
    musicStartSec: typeof data.musicStartSec === 'number' ? data.musicStartSec : 0,
    musicEndSec: typeof data.musicEndSec === 'number' ? data.musicEndSec : 0,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : '',
    openedCount: typeof data.openedCount === 'number' ? data.openedCount : 0,
    createdAt: (data.createdAt as Letter['createdAt']) ?? null,
    updatedAt: (data.updatedAt as Letter['updatedAt']) ?? null,
  };
}

function mapMemoryDoc(id: string, data: Record<string, unknown>): Memory {
  return {
    id,
    message: typeof data.message === 'string' ? data.message : '',
    senderName: typeof data.senderName === 'string' ? data.senderName : '',
    noteStyle:
      data.noteStyle === 'butter' || data.noteStyle === 'sage' || data.noteStyle === 'slate'
        ? data.noteStyle
        : 'ivory',
    pinStyle: data.pinStyle === 'tape' ? 'tape' : 'pin',
    rotationDeg: typeof data.rotationDeg === 'number' ? data.rotationDeg : 0,
    hasPhoto: Boolean(data.hasPhoto),
    photoId: typeof data.photoId === 'string' ? data.photoId : '',
    photoCaption: typeof data.photoCaption === 'string' ? data.photoCaption : '',
    createdAt: (data.createdAt as Memory['createdAt']) ?? null,
  };
}

export async function fetchLetterByCode(rawCode: string): Promise<Letter | null> {
  const code = normalizeAccessCode(rawCode);
  if (!LETTER_LIMITS.codePattern.test(code)) return null;
  const path = `letters/${code}`;
  try {
    const snap = await getDoc(doc(db, 'letters', code));
    if (!snap.exists()) return null;
    return mapLetterDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function recordLetterOpened(letter: Letter): Promise<void> {
  const path = `letters/${letter.code}`;
  try {
    await updateDoc(doc(db, 'letters', letter.code), {
      openedCount: letter.openedCount + 1,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking: reading the letter still succeeds even if open-count cannot update.
  }
}

export async function listAllLetters(): Promise<Letter[]> {
  const path = 'letters';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapLetterDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SaveLetterPayload {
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
}

export async function createLetterRecord(
  payload: SaveLetterPayload,
  ownerUid: string,
): Promise<void> {
  const code = normalizeAccessCode(payload.code);
  const path = `letters/${code}`;
  const safeStart = Math.max(0, Math.min(LETTER_LIMITS.musicMaxSec, Math.floor(payload.musicStartSec)));
  const rawEnd = Math.max(0, Math.min(LETTER_LIMITS.musicMaxSec, Math.floor(payload.musicEndSec)));
  const safeEnd = rawEnd > safeStart ? rawEnd : 0;

  try {
    await setDoc(doc(db, 'letters', code), {
      code,
      recipientName: payload.recipientName.trim().slice(0, LETTER_LIMITS.recipientMax),
      title: payload.title.trim().slice(0, LETTER_LIMITS.titleMax),
      body: payload.body.trim().slice(0, LETTER_LIMITS.bodyMax),
      signOff: payload.signOff.trim().slice(0, LETTER_LIMITS.signOffMax),
      dateLabel: payload.dateLabel.trim().slice(0, LETTER_LIMITS.dateLabelMax),
      paperTheme: payload.paperTheme,
      musicYoutubeId: payload.musicYoutubeId.trim(),
      musicTitle: payload.musicTitle.trim().slice(0, LETTER_LIMITS.musicTitleMax),
      musicStartSec: safeStart,
      musicEndSec: safeEnd,
      ownerUid,
      openedCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLetterRecord(payload: SaveLetterPayload): Promise<void> {
  const code = normalizeAccessCode(payload.code);
  const path = `letters/${code}`;
  const safeStart = Math.max(0, Math.min(LETTER_LIMITS.musicMaxSec, Math.floor(payload.musicStartSec)));
  const rawEnd = Math.max(0, Math.min(LETTER_LIMITS.musicMaxSec, Math.floor(payload.musicEndSec)));
  const safeEnd = rawEnd > safeStart ? rawEnd : 0;

  try {
    await updateDoc(doc(db, 'letters', code), {
      recipientName: payload.recipientName.trim().slice(0, LETTER_LIMITS.recipientMax),
      title: payload.title.trim().slice(0, LETTER_LIMITS.titleMax),
      body: payload.body.trim().slice(0, LETTER_LIMITS.bodyMax),
      signOff: payload.signOff.trim().slice(0, LETTER_LIMITS.signOffMax),
      dateLabel: payload.dateLabel.trim().slice(0, LETTER_LIMITS.dateLabelMax),
      paperTheme: payload.paperTheme,
      musicYoutubeId: payload.musicYoutubeId.trim(),
      musicTitle: payload.musicTitle.trim().slice(0, LETTER_LIMITS.musicTitleMax),
      musicStartSec: safeStart,
      musicEndSec: safeEnd,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLetterRecord(code: string): Promise<void> {
  const normalized = normalizeAccessCode(code);
  const path = `letters/${normalized}`;
  try {
    await deleteDoc(doc(db, 'letters', normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listMemories(): Promise<Memory[]> {
  const path = 'memories';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(MEMORY_LIMITS.listLimit),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapMemoryDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CreateMemoryPayload {
  message: string;
  senderName: string;
  noteStyle: NoteStyle;
  pinStyle: PinStyle;
  photoCaption: string;
  photo: CompressedPhotoResult | null;
}

export async function createMemoryRecord(payload: CreateMemoryPayload): Promise<Memory> {
  const memoryRef = doc(collection(db, 'memories'));
  const rotationDeg = Math.round(((Math.random() * 7.6 - 3.8) + Number.EPSILON) * 10) / 10;
  const message = payload.message.trim().slice(0, MEMORY_LIMITS.messageMax);
  const senderName = payload.senderName.trim().slice(0, MEMORY_LIMITS.senderNameMax);
  const photoCaption = payload.photoCaption.trim().slice(0, MEMORY_LIMITS.photoCaptionMax);

  const batch = writeBatch(db);
  let photoId = '';

  if (payload.photo) {
    const photoRef = doc(collection(db, 'memoryPhotos'));
    photoId = photoRef.id;
    batch.set(photoRef, {
      dataUrl: payload.photo.dataUrl,
      width: payload.photo.width,
      height: payload.photo.height,
      createdAt: serverTimestamp(),
    });
  }

  batch.set(memoryRef, {
    message,
    senderName,
    noteStyle: payload.noteStyle,
    pinStyle: payload.pinStyle,
    rotationDeg,
    hasPhoto: Boolean(payload.photo),
    photoId,
    photoCaption: payload.photo ? photoCaption : '',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    if (payload.photo && photoId) {
      photoCache.set(photoId, {
        dataUrl: payload.photo.dataUrl,
        width: payload.photo.width,
        height: payload.photo.height,
        createdAt: null,
      });
    }
    return {
      id: memoryRef.id,
      message,
      senderName,
      noteStyle: payload.noteStyle,
      pinStyle: payload.pinStyle,
      rotationDeg,
      hasPhoto: Boolean(payload.photo),
      photoId,
      photoCaption: payload.photo ? photoCaption : '',
      createdAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'memories');
  }
}

export async function fetchMemoryPhoto(photoId: string): Promise<MemoryPhoto | null> {
  if (!photoId) return null;
  const cached = photoCache.get(photoId);
  if (cached) return cached;
  const path = `memoryPhotos/${photoId}`;
  try {
    const snap = await getDoc(doc(db, 'memoryPhotos', photoId));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const photo: MemoryPhoto = {
      dataUrl: typeof data.dataUrl === 'string' ? data.dataUrl : '',
      width: typeof data.width === 'number' ? data.width : 400,
      height: typeof data.height === 'number' ? data.height : 400,
      createdAt: (data.createdAt as MemoryPhoto['createdAt']) ?? null,
    };
    if (photo.dataUrl) photoCache.set(photoId, photo);
    return photo;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function deleteMemoryRecord(memory: Memory): Promise<void> {
  const path = `memories/${memory.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'memories', memory.id));
    if (memory.hasPhoto && memory.photoId) {
      batch.delete(doc(db, 'memoryPhotos', memory.photoId));
    }
    await batch.commit();
    if (memory.photoId) photoCache.delete(memory.photoId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
