import { useEffect, useState } from 'react';
import { Camera, Download, ImageDown, Trash2, X } from 'lucide-react';
import { NOTE_STYLE_META } from '../lib/constants';
import { formatIndonesianDate } from '../lib/codes';
import { fetchMemoryPhoto } from '../lib/firestoreService';
import { downloadPolaroidCard, downloadRawImage } from '../lib/imageUtils';
import type { Memory } from '../types';

interface MemoryLightboxProps {
  memory: Memory | null;
  initialPhotoUrl: string | null;
  canDelete: boolean;
  onClose: () => void;
  onDelete: (memory: Memory) => Promise<void>;
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

export function MemoryLightbox({
  memory,
  initialPhotoUrl,
  canDelete,
  onClose,
  onDelete,
  onNotify,
}: MemoryLightboxProps) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(initialPhotoUrl);
  const [loadingPhoto, setLoadingPhoto] = useState(false);
  const [savingPolaroid, setSavingPolaroid] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setPhotoUrl(initialPhotoUrl);
    setConfirmDelete(false);
    if (!memory || !memory.hasPhoto || !memory.photoId || initialPhotoUrl) return;

    let active = true;
    setLoadingPhoto(true);
    fetchMemoryPhoto(memory.photoId)
      .then((res) => {
        if (active && res?.dataUrl) setPhotoUrl(res.dataUrl);
      })
      .catch(() => {
        // Leave fallback state quietly
      })
      .finally(() => {
        if (active) setLoadingPhoto(false);
      });

    return () => {
      active = false;
    };
  }, [memory, initialPhotoUrl]);

  useEffect(() => {
    if (!memory) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [memory, onClose]);

  if (!memory) return null;

  const senderLabel = memory.senderName.trim() || 'Anonim';
  const dateText = formatIndonesianDate(memory.createdAt ? memory.createdAt.toDate() : new Date());
  const styleMeta = NOTE_STYLE_META[memory.noteStyle] || NOTE_STYLE_META.ivory;

  const handleSaveRaw = () => {
    if (!photoUrl) return;
    downloadRawImage(photoUrl, senderLabel);
    onNotify('Foto asli mulai diunduh.');
  };

  const handleSavePolaroid = async () => {
    if (!photoUrl) return;
    setSavingPolaroid(true);
    try {
      await downloadPolaroidCard({
        dataUrl: photoUrl,
        message: memory.message,
        senderName: senderLabel,
        caption: memory.photoCaption,
        dateText,
      });
      onNotify('Kartu Polaroid berhasil disimpan.');
    } catch {
      onNotify('Gagal menyimpan kartu Polaroid.', 'error');
    } finally {
      setSavingPolaroid(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(memory);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Kenangan dari ${senderLabel}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c1712]/72 backdrop-blur-xs p-4 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl animate-soft-fade p-5 sm:p-7"
        style={{
          backgroundColor: memory.hasPhoto ? '#fffdf8' : styleMeta.bg,
          borderColor: memory.hasPhoto ? '#ded6c9' : styleMeta.border,
          color: styleMeta.text,
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup tampilan"
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-[#23201c]/10 text-[#23201c] hover:bg-[#23201c]/20 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {memory.hasPhoto && (
          <div className="mb-5 overflow-hidden rounded-sm border border-black/10 bg-[#ebe4d7]">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={memory.photoCaption || `Foto kenangan dari ${senderLabel}`}
                referrerPolicy="no-referrer"
                className="w-full max-h-[420px] object-contain bg-[#f5efe4]"
              />
            ) : (
              <div className="h-56 flex flex-col items-center justify-center gap-2 text-[#635b51]">
                <Camera className="h-6 w-6" aria-hidden="true" />
                <span className="text-xs">
                  {loadingPhoto ? 'Memuat foto...' : 'Foto tidak tersedia'}
                </span>
              </div>
            )}
          </div>
        )}

        {memory.photoCaption && (
          <p className="font-display italic text-lg text-[#23201c] mb-2 pr-8">
            “{memory.photoCaption}”
          </p>
        )}

        <p className="text-[15px] sm:text-base leading-[1.75] whitespace-pre-line break-words pr-6">
          {memory.message}
        </p>

        <div
          className="mt-6 pt-4 border-t border-black/10 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
          style={{ color: styleMeta.muted }}
        >
          <span className="font-medium text-[#23201c]">— {senderLabel}</span>
          <span className="tabular-nums">{dateText}</span>
        </div>

        {(memory.hasPhoto && photoUrl) || canDelete ? (
          <div className="mt-5 pt-4 border-t border-black/10 flex flex-wrap items-center justify-between gap-3">
            {memory.hasPhoto && photoUrl ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSavePolaroid}
                  disabled={savingPolaroid}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1f3a52] text-[#fffdf8] text-xs font-medium hover:bg-[#172d40] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <ImageDown className="h-3.5 w-3.5" aria-hidden="true" />
                  {savingPolaroid ? 'Menyimpan...' : 'Simpan Polaroid'}
                </button>
                <button
                  type="button"
                  onClick={handleSaveRaw}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#cfc6b7] bg-[#fffdf8] text-[#23201c] text-xs font-medium hover:bg-[#efe9df] transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Foto Asli
                </button>
              </div>
            ) : (
              <span />
            )}

            {canDelete && (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={deleting}
                    className="text-xs font-medium text-[#635b51] hover:text-[#23201c] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    disabled={deleting}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#8b2635] text-white text-xs font-medium hover:bg-[#681b27] cursor-pointer disabled:opacity-60"
                  >
                    {deleting ? 'Menghapus...' : 'Ya, Hapus'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8b2635] hover:underline cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Hapus tempelan
                </button>
              )
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
