import { useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  Box,
  LayoutGrid,
  Plus,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { ASSETS } from '../lib/constants';
import { MemoryCard } from './MemoryCard';
import type { Memory } from '../types';

type FilterMode = 'all' | 'photo' | 'note';
type ViewMode = 'board' | 'grid';

interface MemoryBoard3DProps {
  memories: Memory[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenCompose: () => void;
  onSelectMemory: (memory: Memory, photoUrl: string | null) => void;
}

export function MemoryBoard3D({
  memories,
  loading,
  error,
  onRetry,
  onOpenCompose,
  onSelectMemory,
}: MemoryBoard3DProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('board');
  const [zoom, setZoom] = useState(1);
  const [tilt, setTilt] = useState({ rx: 3, ry: -2 });
  const [corkFailed, setCorkFailed] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const photoCount = useMemo(
    () => memories.filter((m) => m.hasPhoto).length,
    [memories],
  );
  const noteCount = memories.length - photoCount;

  const filtered = useMemo(() => {
    if (filter === 'photo') return memories.filter((m) => m.hasPhoto);
    if (filter === 'note') return memories.filter((m) => !m.hasPhoto);
    return memories;
  }, [memories, filter]);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (viewMode !== 'board' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Math.max(-6, Math.min(6, -py * 8)),
      ry: Math.max(-7, Math.min(7, px * 10)),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 2, ry: -1.5 });
  };

  const resetView = () => {
    setZoom(1);
    setTilt({ rx: 2, ry: -1.5 });
  };

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-8 pt-8 pb-24 sm:pt-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[#ded6c9]">
        <div>
          <p className="text-sm text-[#635b51]">
            Wall of Memories · {memories.length} catatan · {photoCount} foto
          </p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-medium text-[#23201c]">
            Papan kenangan bersama
          </h1>
          <p className="mt-2 text-sm sm:text-[15px] text-[#635b51] max-w-xl leading-relaxed">
            Baca pesan singkat dari yang lain, klik kartu foto untuk menyimpannya sebagai
            Polaroid, atau tempelkan pesanmu sendiri.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCompose}
          className="self-start md:self-auto px-5 py-2.5 inline-flex items-center gap-2 rounded-xl bg-[#1f3a52] text-[#fffdf8] text-sm font-medium hover:bg-[#172d40] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tempel Kenangan
        </button>
      </div>

      {/* Interactive Filter & 3D Board Toolbar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#efe9df] border border-[#ded6c9]">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'all'
                ? 'bg-[#fffdf8] text-[#23201c] shadow-sm'
                : 'text-[#635b51] hover:text-[#23201c]'
            }`}
          >
            Semua ({memories.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('photo')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'photo'
                ? 'bg-[#fffdf8] text-[#23201c] shadow-sm'
                : 'text-[#635b51] hover:text-[#23201c]'
            }`}
          >
            Dengan Foto ({photoCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('note')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'note'
                ? 'bg-[#fffdf8] text-[#23201c] shadow-sm'
                : 'text-[#635b51] hover:text-[#23201c]'
            }`}
          >
            Catatan ({noteCount})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#efe9df] border border-[#ded6c9]">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-[#fffdf8] text-[#23201c] shadow-sm'
                  : 'text-[#635b51] hover:text-[#23201c]'
              }`}
            >
              <Box className="h-3.5 w-3.5" aria-hidden="true" />
              Papan 3D
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#fffdf8] text-[#23201c] shadow-sm'
                  : 'text-[#635b51] hover:text-[#23201c]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              Grid
            </button>
          </div>

          {viewMode === 'board' && (
            <div className="hidden sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#efe9df] border border-[#ded6c9]">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.1).toFixed(2))))}
                aria-label="Perkecil papan"
                className="p-1.5 rounded-lg text-[#635b51] hover:text-[#23201c] hover:bg-[#fffdf8] transition-colors cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="px-1.5 font-mono text-[11px] text-[#635b51] tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.2, Number((z + 0.1).toFixed(2))))}
                aria-label="Perbesar papan"
                className="p-1.5 rounded-lg text-[#635b51] hover:text-[#23201c] hover:bg-[#fffdf8] transition-colors cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={resetView}
                aria-label="Reset sudut papan 3D"
                className="p-1.5 rounded-lg text-[#635b51] hover:text-[#23201c] hover:bg-[#fffdf8] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {loading && (
        <div className="mt-10 rounded-2xl border border-[#ded6c9] bg-[#efe9df]/50 py-20 flex flex-col items-center justify-center gap-3 text-[#635b51]">
          <Loader2 className="h-6 w-6 animate-spin text-[#1f3a52]" aria-hidden="true" />
          <p className="text-sm">Memuat papan kenangan...</p>
        </div>
      )}

      {!loading && error && (
        <div className="mt-10 rounded-2xl border border-[#dec7c7] bg-[#faf1f1] px-6 py-10 text-center space-y-3">
          <AlertCircle className="h-6 w-6 text-[#8b2635] mx-auto" aria-hidden="true" />
          <p className="text-sm text-[#5c1e26]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="px-4 py-2 rounded-lg bg-[#1f3a52] text-[#fffdf8] text-xs font-medium hover:bg-[#172d40] transition-colors cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {!loading && !error && viewMode === 'board' && (
        <div
          ref={stageRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="mt-7 board-perspective overflow-hidden py-4 px-1 sm:px-3"
        >
          <div
            className="board-surface-3d cork-frame relative rounded-lg border-[10px] sm:border-[14px] border-[#5e442c] outline outline-1 outline-[#3e2b1a]/40 min-h-[460px] p-6 sm:p-10"
            style={{
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${zoom})`,
              backgroundColor: '#b98b5b',
              backgroundImage: corkFailed
                ? 'radial-gradient(rgba(78,48,22,0.22) 1px, transparent 0), linear-gradient(145deg, #c69a6b 0%, #aa7c4e 100%)'
                : `url(${ASSETS.corkboardTexture})`,
              backgroundSize: corkFailed ? '14px 14px, 100% 100%' : 'cover',
              backgroundPosition: 'center',
            }}
          >
            {/* Invisible probe to switch gracefully if cork texture fails */}
            <img
              src={ASSETS.corkboardTexture}
              alt=""
              aria-hidden="true"
              onError={() => setCorkFailed(true)}
              className="hidden"
            />

            {/* Soft inner wooden frame recess shadow */}
            <div
              aria-hidden="true"
              className="cork-inner-shadow pointer-events-none absolute inset-0"
            />

            {filtered.length === 0 ? (
              <div className="relative z-10 flex flex-col md:flex-row items-center justify-center gap-8 py-10 px-4">
                <div className="pinned-card-3d relative w-full max-w-[260px] bg-[#fffdf8] border border-[#e3dbcc] rounded-[3px] p-3 pb-4 -rotate-2">
                  <span
                    aria-hidden="true"
                    className="pushpin-head pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 h-4 w-4 rounded-full"
                  />
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#ebe4d7] border border-black/10 mb-3">
                    <img
                      src={ASSETS.samplePolaroid}
                      alt="Contoh Polaroid kenangan di papan pengumuman"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <p className="font-display italic text-sm text-[#23201c]">
                    Jadilah yang pertama menempel foto &amp; pesan di sini.
                  </p>
                  <p className="mt-3 pt-2 border-t border-black/10 text-xs text-[#635b51]">
                    Contoh tampilan Polaroid
                  </p>
                </div>

                <div className="pinned-card-3d relative w-full max-w-xs bg-[#f7efd2] border border-[#dfd1a2] rounded-sm p-6 pt-7 rotate-1 text-center space-y-3">
                  <span
                    aria-hidden="true"
                    className="washi-tape pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 h-5 w-16 -rotate-2 rounded-[1px]"
                  />
                  <h2 className="font-display text-xl text-[#2d2618]">
                    {filter === 'all'
                      ? 'Papan ini masih menunggu catatan pertamamu'
                      : 'Belum ada kartu pada filter ini'}
                  </h2>
                  <p className="text-sm text-[#5b5038] leading-relaxed">
                    {filter === 'all'
                      ? 'Tulis pesan singkat (boleh anonim) atau unggah satu foto kenangan favoritmu.'
                      : 'Coba pilih filter "Semua" atau tambahkan catatan baru.'}
                  </p>
                  <button
                    type="button"
                    onClick={filter === 'all' ? onOpenCompose : () => setFilter('all')}
                    className="mt-2 px-4 py-2 rounded-lg bg-[#1f3a52] text-[#fffdf8] text-xs font-medium hover:bg-[#172d40] transition-colors cursor-pointer"
                  >
                    {filter === 'all' ? 'Tulis Catatan Pertama' : 'Tampilkan Semua'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 sm:gap-9 items-start">
                {filtered.map((memory, index) => (
                  <MemoryCard
                    key={memory.id}
                    memory={memory}
                    mode="board"
                    index={index}
                    onSelect={onSelectMemory}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {!loading && !error && viewMode === 'grid' && (
        <div className="mt-7">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-[#ded6c9] bg-[#fffdf8] px-6 py-14 text-center space-y-3">
              <p className="font-display text-xl text-[#23201c]">
                Belum ada catatan yang ditampilkan
              </p>
              <button
                type="button"
                onClick={filter === 'all' ? onOpenCompose : () => setFilter('all')}
                className="px-4 py-2 rounded-lg bg-[#1f3a52] text-[#fffdf8] text-xs font-medium hover:bg-[#172d40] transition-colors cursor-pointer"
              >
                {filter === 'all' ? 'Tulis Catatan Pertama' : 'Tampilkan Semua'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 items-start">
              {filtered.map((memory, index) => (
                <MemoryCard
                  key={memory.id}
                  memory={memory}
                  mode="grid"
                  index={index}
                  onSelect={onSelectMemory}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
