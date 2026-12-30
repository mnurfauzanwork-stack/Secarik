import type { AppView } from '../types';

interface TopBarProps {
  view: AppView;
  wallUnlocked: boolean;
  hasActiveLetter: boolean;
  isAdminAuthed: boolean;
  onNavigate: (view: AppView) => void;
  onOpenCompose: () => void;
}

export function TopBar({
  view,
  wallUnlocked,
  hasActiveLetter,
  isAdminAuthed,
  onNavigate,
  onOpenCompose,
}: TopBarProps) {
  const showWallLink = wallUnlocked || isAdminAuthed;

  return (
    <header className="sticky top-0 z-30 border-b border-[#ded6c9]/90 bg-[#f6f2eb]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
        <button
          type="button"
          onClick={() => onNavigate(hasActiveLetter ? 'letter' : 'gate')}
          className="font-display text-2xl font-medium tracking-tight text-[#23201c] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f3a52]/40 rounded-sm"
        >
          Secarik
        </button>

        <nav
          aria-label="Navigasi utama"
          className="flex items-center gap-5 sm:gap-7 text-sm font-medium text-[#635b51] overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => onNavigate('gate')}
            className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors cursor-pointer ${
              view === 'gate'
                ? 'text-[#23201c] border-[#1f3a52]'
                : 'border-transparent hover:text-[#23201c]'
            }`}
          >
            Kode Surat
          </button>

          {hasActiveLetter && (
            <button
              type="button"
              onClick={() => onNavigate('letter')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors cursor-pointer ${
                view === 'letter'
                  ? 'text-[#23201c] border-[#1f3a52]'
                  : 'border-transparent hover:text-[#23201c]'
              }`}
            >
              Suratku
            </button>
          )}

          {showWallLink && (
            <button
              type="button"
              onClick={() => onNavigate('wall')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors cursor-pointer ${
                view === 'wall'
                  ? 'text-[#23201c] border-[#1f3a52]'
                  : 'border-transparent hover:text-[#23201c]'
              }`}
            >
              Wall of Memories
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors cursor-pointer ${
              view === 'admin'
                ? 'text-[#23201c] border-[#1f3a52]'
                : 'border-transparent hover:text-[#23201c]'
            }`}
          >
            Admin
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          {showWallLink ? (
            <button
              type="button"
              onClick={onOpenCompose}
              className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg bg-[#1f3a52] text-[#fffdf8] hover:bg-[#172d40] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f3a52]/50"
            >
              Tulis di Wall
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="hidden sm:inline-flex px-4 py-2 text-xs font-medium rounded-lg border border-[#cfc6b7] text-[#23201c] hover:bg-[#efe9df] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f3a52]/40"
            >
              Ruang Pemilik
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
