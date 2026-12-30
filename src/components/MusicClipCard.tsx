import { useState } from 'react';
import { Disc3, ExternalLink, Play, Square } from 'lucide-react';
import { buildYouTubeEmbedUrl, buildYouTubeWatchUrl, formatSeconds } from '../lib/youtube';

interface MusicClipCardProps {
  youtubeId: string;
  title: string;
  startSec: number;
  endSec: number;
}

export function MusicClipCard({
  youtubeId,
  title,
  startSec,
  endSec,
}: MusicClipCardProps) {
  const [isPlaying, setIsPlaying] = useState(false);

  const embedUrl = buildYouTubeEmbedUrl(youtubeId, startSec, endSec, true);
  if (!embedUrl) return null;

  const watchUrl = buildYouTubeWatchUrl(youtubeId, startSec);
  const clipLabel =
    endSec > startSec
      ? `Cuplikan ${formatSeconds(startSec)} – ${formatSeconds(endSec)}`
      : startSec > 0
        ? `Mulai dari ${formatSeconds(startSec)}`
        : 'Lagu pengiring surat';

  return (
    <div className="mt-10 pt-8 border-t border-[#ded6c9]/80">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1f3a52] text-[#fffdf8] transition-transform ${
              isPlaying ? 'rotate-12' : ''
            }`}
            aria-hidden="true"
          >
            <Disc3 className={`h-5 w-5 ${isPlaying ? 'animate-spin' : ''}`} style={{ animationDuration: '6s' }} />
          </div>

          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#23201c] truncate">
              {title || 'Cuplikan Lagu Pilihan'}
            </p>
            <p className="text-xs text-[#635b51] mt-0.5 font-mono tabular-nums">
              YouTube · {clipLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#635b51] hover:text-[#23201c] transition-colors whitespace-nowrap shrink-0"
          >
            Buka
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={() => setIsPlaying((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#efe9df] text-[#23201c] hover:bg-[#e5dccd] border border-[#d6cbb8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPlaying ? (
              <>
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                Tutup Pemutar
              </>
            ) : (
              <>
                <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                Putar Cuplikan
              </>
            )}
          </button>
        </div>
      </div>

      {isPlaying && (
        <div className="mt-5 overflow-hidden rounded-xl border border-[#ded6c9] bg-[#1c1a17] aspect-video w-full animate-soft-fade">
          <iframe
            src={embedUrl}
            title={title || 'Pemutar musik YouTube'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
            referrerPolicy="strict-origin-when-cross-origin"
            className="w-full h-full border-0"
          />
        </div>
      )}
    </div>
  );
}
