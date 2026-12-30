import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, ImagePlus, Loader2, Trash2, X } from 'lucide-react';
import { MEMORY_LIMITS, NOTE_STYLE_META } from '../lib/constants';
import { compressImageFile, type CompressedPhotoResult } from '../lib/imageUtils';
import { createMemoryRecord } from '../lib/firestoreService';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import type { Memory, NoteStyle, PinStyle } from '../types';

interface ComposeMemoryModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (memory: Memory) => void;
}

const NOTE_KEYS: NoteStyle[] = ['ivory', 'butter', 'sage', 'slate'];

export function ComposeMemoryModal({
  open,
  onClose,
  onCreated,
}: ComposeMemoryModalProps) {
  const [message, setMessage] = useState('');
  const [senderName, setSenderName] = useState('');
  const [noteStyle, setNoteStyle] = useState<NoteStyle>('ivory');
  const [pinStyle, setPinStyle] = useState<PinStyle>('pin');
  const [photo, setPhoto] = useState<CompressedPhotoResult | null>(null);
  const [photoCaption, setPhotoCaption] = useState('');
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, submitting]);

  if (!open) return null;

  const resetForm = () => {
    setMessage('');
    setSenderName('');
    setNoteStyle('ivory');
    setPinStyle('pin');
    setPhoto(null);
    setPhotoCaption('');
    setError(null);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      setPhoto(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      setError('Tulis pesan singkatmu terlebih dahulu.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const created = await createMemoryRecord({
        message: trimmedMessage,
        senderName: senderName.trim(),
        noteStyle,
        pinStyle,
        photoCaption: photoCaption.trim(),
        photo,
      });
      resetForm();
      onCreated(created);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compose-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#23201c]/55 backdrop-blur-xs p-0 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="paper-sheet w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#ded6c9] p-6 sm:p-8 animate-soft-fade">
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#ded6c9]">
          <div>
            <h2
              id="compose-modal-title"
              className="text-2xl font-medium text-[#23201c]"
            >
              Tempel di Wall of Memories
            </h2>
            <p className="mt-1 text-sm text-[#635b51]">
              Tulis pesan singkat untukku. Nama bersifat opsional — kosongkan jika ingin anonim.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup formulir"
            className="p-2 -mr-2 -mt-1 rounded-lg text-[#635b51] hover:text-[#23201c] hover:bg-[#efe9df] transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="memory-message" className="text-sm font-medium text-[#23201c]">
                Pesan singkat
              </label>
              <span className="text-xs font-mono text-[#635b51] tabular-nums">
                {message.length}/{MEMORY_LIMITS.messageMax}
              </span>
            </div>
            <textarea
              id="memory-message"
              required
              rows={4}
              maxLength={MEMORY_LIMITS.messageMax}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tulis kesan, ucapan, doa, atau kenangan singkatmu di sini..."
              className="w-full rounded-xl border border-[#cfc6b7] bg-[#fffdf8] px-4 py-3 text-sm leading-relaxed text-[#23201c] placeholder:text-[#9c9284] focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35 focus:border-[#1f3a52] resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="memory-sender" className="block text-sm font-medium text-[#23201c] mb-1.5">
                Nama (opsional)
              </label>
              <input
                id="memory-sender"
                type="text"
                maxLength={MEMORY_LIMITS.senderNameMax}
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Kosongkan untuk Anonim"
                className="w-full min-h-[44px] rounded-xl border border-[#cfc6b7] bg-[#fffdf8] px-4 text-sm text-[#23201c] placeholder:text-[#9c9284] focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35 focus:border-[#1f3a52]"
              />
            </div>

            <div>
              <span className="block text-sm font-medium text-[#23201c] mb-1.5">
                Jenis tempelan
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#efe9df] border border-[#ded6c9]">
                <button
                  type="button"
                  onClick={() => setPinStyle('pin')}
                  className={`min-h-[36px] text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    pinStyle === 'pin'
                      ? 'bg-[#fffdf8] text-[#23201c] shadow-sm'
                      : 'text-[#635b51] hover:text-[#23201c]'
                  }`}
                >
                  Paku Tekan
                </button>
                <button
                  type="button"
                  onClick={() => setPinStyle('tape')}
                  className={`min-h-[36px] text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    pinStyle === 'tape'
                      ? 'bg-[#fffdf8] text-[#23201c] shadow-sm'
                      : 'text-[#635b51] hover:text-[#23201c]'
                  }`}
                >
                  Selotip Kertas
                </button>
              </div>
            </div>
          </div>

          {!photo && (
            <div>
              <span className="block text-sm font-medium text-[#23201c] mb-2">
                Warna kertas catatan
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                {NOTE_KEYS.map((key) => {
                  const meta = NOTE_STYLE_META[key];
                  const active = noteStyle === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setNoteStyle(key)}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1f3a52] bg-[#fffdf8] text-[#23201c] ring-1 ring-[#1f3a52]/30'
                          : 'border-[#ded6c9] bg-[#f6f2eb] text-[#635b51] hover:text-[#23201c]'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: meta.swatch }}
                        aria-hidden="true"
                      />
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional photo Polaroid uploader */}
          <div className="pt-2 border-t border-[#ded6c9]/80">
            <div className="flex items-center justify-between gap-4 mb-2">
              <span className="text-sm font-medium text-[#23201c] inline-flex items-center gap-1.5">
                <Camera className="h-4 w-4 text-[#635b51]" aria-hidden="true" />
                Foto Polaroid (opsional)
              </span>
              {photo && (
                <button
                  type="button"
                  onClick={() => {
                    setPhoto(null);
                    setPhotoCaption('');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#8b2635] hover:underline cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Hapus foto
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />

            {photo ? (
              <div className="flex flex-col sm:flex-row gap-4 rounded-xl border border-[#ded6c9] bg-[#fffdf8] p-3.5">
                <div className="w-full sm:w-32 aspect-[4/3] shrink-0 overflow-hidden bg-[#ebe4d7] border border-black/10">
                  <img
                    src={photo.dataUrl}
                    alt="Pratinjau foto Polaroid"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex-1 flex flex-col justify-center space-y-2">
                  <label
                    htmlFor="memory-caption"
                    className="text-xs font-medium text-[#635b51]"
                  >
                    Teks pendek di bawah foto (opsional)
                  </label>
                  <input
                    id="memory-caption"
                    type="text"
                    maxLength={MEMORY_LIMITS.photoCaptionMax}
                    value={photoCaption}
                    onChange={(e) => setPhotoCaption(e.target.value)}
                    placeholder="Contoh: Ngopi sore setelah kelas"
                    className="w-full min-h-[40px] rounded-lg border border-[#cfc6b7] bg-[#fffdf8] px-3 text-sm text-[#23201c] placeholder:text-[#9c9284] focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="self-start text-xs font-medium text-[#1f3a52] hover:underline cursor-pointer"
                  >
                    Ganti foto
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={compressing}
                className="w-full min-h-[54px] rounded-xl border border-dashed border-[#c7bcae] bg-[#f6f2eb]/70 hover:bg-[#efe9df] px-4 py-3 flex items-center justify-center gap-2 text-sm text-[#4f473e] transition-colors cursor-pointer disabled:opacity-60"
              >
                {compressing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Memproses &amp; mengompres foto...
                  </>
                ) : (
                  <>
                    <ImagePlus className="h-4 w-4 text-[#635b51]" aria-hidden="true" />
                    Unggah foto (JPG, PNG, atau WebP)
                  </>
                )}
              </button>
            )}
          </div>

          {error && (
            <p role="alert" className="text-sm text-[#8b2635]">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 text-sm font-medium rounded-lg text-[#635b51] hover:text-[#23201c] hover:bg-[#efe9df] transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || compressing || !message.trim()}
              className="px-5 py-2.5 inline-flex items-center gap-2 rounded-lg bg-[#1f3a52] text-[#fffdf8] text-sm font-medium hover:bg-[#172d40] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Menempel...
                </>
              ) : (
                'Tempel ke Papan'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
