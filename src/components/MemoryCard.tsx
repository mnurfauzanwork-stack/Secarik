import { useEffect, useState } from 'react';
import { Camera } from 'lucide-react';
import { NOTE_STYLE_META } from '../lib/constants';
import { formatRelativeDate } from '../lib/codes';
import { fetchMemoryPhoto } from '../lib/firestoreService';
import type { Memory } from '../types';

interface MemoryCardProps {
  memory: Memory;
  mode: 'board' | 'grid';
  index: number;
  onSelect: (memory: Memory, photoUrl: string | null) => void;
}

export function MemoryCard({ memory, mode, index, onSelect }: MemoryCardProps) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    let active = true;
    if (!memory.hasPhoto || !memory.photoId) return;

    fetchMemoryPhoto(memory.photoId)
      .then((photo) => {
        if (!active) return;
        if (photo?.dataUrl) {
          setPhotoUrl(photo.dataUrl);
        } else {
          setPhotoFailed(true);
        }
      })
      .catch(() => {
        if (active) setPhotoFailed(true);
      });

    return () => {
      active = false;
    };
  }, [memory.hasPhoto, memory.photoId]);

  const styleMeta = NOTE_STYLE_META[memory.noteStyle] || NOTE_STYLE_META.ivory;
  const senderLabel = memory.senderName.trim() || 'Anonim';
  const dateLabel = formatRelativeDate(memory.createdAt ? memory.createdAt.toDate() : null);

  // Use deterministic gentle rotation on the 3D corkboard; flat on mobile grid view.
  const rotation = mode === 'board' ? memory.rotationDeg : 0;
  const translateZ = mode === 'board' ? (index % 3) * 10 + 18 : 0;

  return (
    <button
      type="button"
      onClick={() => onSelect(memory, photoUrl)}
      style={{
        backgroundColor: memory.hasPhoto ? '#fffdf8' : styleMeta.bg,
        borderColor: memory.hasPhoto ? '#e3dbcc' : styleMeta.border,
        color: styleMeta.text,
        transform:
          mode === 'board'
            ? `translateZ(${translateZ}px) rotate(${rotation}deg)`
            : undefined,
      }}
      className={`group relative w-full text-left border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f3a52]/60 ${
        memory.hasPhoto ? 'rounded-[3px] p-3 pb-4' : 'rounded-sm p-5 pt-6'
      } ${mode === 'board' ? 'pinned-card-3d hover:z-20' : 'shadow-sm hover:shadow-md rounded-xl'}`}
    >
      {/* Top fastener: pushpin or translucent washi tape */}
      {memory.pinStyle === 'tape' ? (
        <span
          aria-hidden="true"
          className="washi-tape pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 h-5 w-16 -rotate-2 rounded-[1px]"
        />
      ) : (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 h-4 w-4 rounded-full ${
            index % 2 === 0 ? 'pushpin-head' : 'pushpin-head-blue'
          }`}
        />
      )}

      {memory.hasPhoto && (
        <div className="mb-3 aspect-[4/3] w-full overflow-hidden bg-[#ebe4d7] border border-[#23201c]/10">
          {photoUrl && !photoFailed ? (
            <img
              src={photoUrl}
              alt={memory.photoCaption || `Foto kenangan dari ${senderLabel}`}
              referrerPolicy="no-referrer"
              onError={() => setPhotoFailed(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 text-[#8c8174]">
              <Camera className="h-5 w-5" aria-hidden="true" />
              <span className="text-[11px]">
                {photoFailed ? 'Foto tidak tersedia' : 'Memuat foto...'}
              </span>
            </div>
          )}
        </div>
      )}

      <p
        className={`leading-relaxed whitespace-pre-line break-words line-clamp-6 ${
          memory.hasPhoto
            ? 'font-display italic text-[14px] text-[#23201c]'
            : 'text-[14px] sm:text-[15px]'
        }`}
      >
        {memory.hasPhoto && memory.photoCaption ? memory.photoCaption : memory.message}
      </p>

      <div
        className="mt-4 pt-3 border-t border-black/8 flex items-center justify-between gap-2 text-xs"
        style={{ color: styleMeta.muted }}
      >
        <span className="font-medium truncate">{senderLabel}</span>
        <span className="whitespace-nowrap shrink-0 tabular-nums">{dateLabel}</span>
      </div>
    </button>
  );
}
