import { useState } from 'react';
import { ArrowRight, MailOpen } from 'lucide-react';
import { PAPER_THEME_META } from '../lib/constants';
import { MusicClipCard } from './MusicClipCard';
import type { Letter } from '../types';

interface LetterViewProps {
  letter: Letter;
  envelopeOpened: boolean;
  onOpenEnvelope: () => void;
  onProceedToWall: () => void;
  onSwitchCode: () => void;
}

export function LetterView({
  letter,
  envelopeOpened,
  onOpenEnvelope,
  onProceedToWall,
  onSwitchCode,
}: LetterViewProps) {
  const [openingAnim, setOpeningAnim] = useState(false);
  const paperMeta = PAPER_THEME_META[letter.paperTheme] || PAPER_THEME_META.ivory;

  const handleOpenClick = () => {
    setOpeningAnim(true);
    window.setTimeout(() => {
      onOpenEnvelope();
      setOpeningAnim(false);
    }, 360);
  };

  if (!envelopeOpened) {
    return (
      <main className="mx-auto max-w-3xl px-5 sm:px-8 py-14 sm:py-24 flex flex-col items-center">
        <p className="text-sm text-[#635b51] mb-8 animate-soft-fade">
          Surat ditemukan · Kode <span className="font-mono text-[#23201c]">{letter.code}</span>
        </p>

        <div className="w-full max-w-lg animate-soft-fade">
          <div className="relative rounded-2xl border border-[#d6cbb8] bg-[#efe7d8] p-8 sm:p-12 shadow-[0_24px_60px_-24px_rgba(35,32,28,0.3)] overflow-hidden">
            {/* Envelope top triangular flap */}
            <div
              aria-hidden="true"
              className={`envelope-flap pointer-events-none absolute inset-x-0 top-0 h-32 ${
                openingAnim ? '-translate-y-4 opacity-40 scale-y-75' : ''
              }`}
              style={{
                background:
                  'linear-gradient(180deg, #e5dac6 0%, #ede4d4 100%)',
                clipPath: 'polygon(0 0, 100% 0, 50% 92%)',
                borderBottom: '1px solid rgba(94, 68, 44, 0.12)',
              }}
            />

            <div className="relative z-10 flex flex-col items-center text-center pt-14 sm:pt-16">
              <button
                type="button"
                onClick={handleOpenClick}
                aria-label="Klik segel lilin untuk membuka amplop surat"
                className={`mb-7 flex h-16 w-16 items-center justify-center rounded-full bg-[#8b2635] text-[#f9ebe9] shadow-[0_6px_16px_rgba(104,27,39,0.42),inset_0_2px_3px_rgba(255,215,215,0.28)] hover:bg-[#771e2b] active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#8b2635]/30 ${
                  openingAnim ? 'scale-110 opacity-0' : ''
                }`}
              >
                <MailOpen className="h-6 w-6" aria-hidden="true" />
              </button>

              <p className="text-xs text-[#635b51] tracking-wide">Untuk</p>
              <h1 className="mt-1 text-3xl sm:text-4xl font-medium text-[#23201c]">
                {letter.recipientName}
              </h1>
              <p className="mt-3 text-sm text-[#635b51] max-w-xs leading-relaxed">
                {letter.dateLabel}
              </p>

              <button
                type="button"
                onClick={handleOpenClick}
                className="mt-8 px-6 py-3 rounded-xl bg-[#1f3a52] text-[#fffdf8] text-sm font-medium hover:bg-[#172d40] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f3a52]/50"
              >
                Buka Amplop
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onSwitchCode}
          className="mt-8 text-sm text-[#635b51] hover:text-[#23201c] hover:underline transition-colors cursor-pointer"
        >
          Ganti kode surat lain
        </button>
      </main>
    );
  }

  const paragraphs = letter.body
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return (
    <main className="mx-auto max-w-3xl px-5 sm:px-8 pt-8 pb-24 sm:pt-12">
      <div className="mb-6 flex items-center justify-between gap-4 text-xs sm:text-sm text-[#635b51]">
        <span className="truncate">
          {letter.dateLabel} · Untuk {letter.recipientName}
        </span>
        <button
          type="button"
          onClick={onSwitchCode}
          className="hover:text-[#23201c] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          Ganti kode
        </button>
      </div>

      <article
        className={`rounded-2xl px-6 py-9 sm:px-12 sm:py-14 animate-soft-fade ${paperMeta.className}`}
      >
        <header className="pb-7 border-b border-[#ded6c9]/80">
          <p className="text-sm text-[#635b51]">Kepada {letter.recipientName},</p>
          <h1 className="mt-2 text-2xl sm:text-4xl font-medium leading-tight text-[#23201c]">
            {letter.title}
          </h1>
        </header>

        <div className="mt-8 space-y-5 text-[15px] sm:text-[17px] leading-[1.82] text-[#2c2722] max-w-[65ch]">
          {paragraphs.map((paragraph, index) => (
            <p key={index} className="whitespace-pre-line">
              {paragraph}
            </p>
          ))}
        </div>

        <footer className="mt-10 pt-6">
          <p className="text-sm text-[#635b51]">Salam hangat,</p>
          <p className="mt-1 font-display italic text-2xl text-[#1f3a52]">
            {letter.signOff}
          </p>
        </footer>

        {letter.musicYoutubeId && (
          <MusicClipCard
            youtubeId={letter.musicYoutubeId}
            title={letter.musicTitle}
            startSec={letter.musicStartSec}
            endSec={letter.musicEndSec}
          />
        )}
      </article>

      <section className="mt-10 rounded-2xl border border-[#ded6c9] bg-[#efe9df]/75 px-6 py-7 sm:px-8 sm:py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 animate-soft-fade">
        <div className="space-y-1.5 max-w-md">
          <h2 className="text-xl sm:text-2xl font-medium text-[#23201c]">
            Sudah selesai membaca?
          </h2>
          <p className="text-sm leading-relaxed text-[#635b51]">
            Sekarang kamu bisa masuk ke Wall of Memories 3D untuk membaca pesan dari yang
            lain dan menempelkan pesan singkat atau foto Polaroid untukku.
          </p>
        </div>

        <button
          type="button"
          onClick={onProceedToWall}
          className="px-5 py-3 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1f3a52] text-[#fffdf8] text-sm font-medium hover:bg-[#172d40] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f3a52]/50"
        >
          Lanjut ke Wall of Memories
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </section>
    </main>
  );
}
