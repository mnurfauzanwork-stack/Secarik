import { useState, type FormEvent } from 'react';
import { ArrowRight, KeyRound, MailOpen } from 'lucide-react';
import { ASSETS } from '../lib/constants';
import { normalizeAccessCode } from '../lib/codes';

interface CodeGateViewProps {
  loading: boolean;
  error: string | null;
  notice: string | null;
  activeLetterName: string | null;
  onSubmitCode: (code: string) => void;
  onResumeLetter: () => void;
}

export function CodeGateView({
  loading,
  error,
  notice,
  activeLetterName,
  onSubmitCode,
  onResumeLetter,
}: CodeGateViewProps) {
  const [rawCode, setRawCode] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = normalizeAccessCode(rawCode);
    onSubmitCode(cleaned);
  };

  return (
    <main className="mx-auto max-w-6xl px-5 sm:px-8 pt-10 pb-20 sm:pt-14 sm:pb-24">
      {notice && (
        <div
          role="note"
          className="mb-8 rounded-xl border border-[#d6c9b4] bg-[#efe9df]/80 px-4 py-3 text-sm text-[#4a4136] animate-soft-fade"
        >
          {notice}
        </div>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center py-2 sm:py-6 animate-soft-fade">
          <p className="text-sm text-[#635b51] mb-4">
            Surat personal · Khusus penerima berkode
          </p>

          <h1 className="text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-medium tracking-tight text-[#23201c] max-w-xl">
            Ada secarik pesan yang menunggu untuk dibuka.
          </h1>

          <p className="mt-5 text-[15px] sm:text-base leading-relaxed text-[#635b51] max-w-lg">
            Masukkan kode unik yang kamu terima untuk membaca pesan pribadimu lengkap
            dengan cuplikan lagu. Setelah selesai, pintu menuju papan kenangan bersama
            akan terbuka untukmu.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 max-w-md space-y-3" noValidate>
            <label
              htmlFor="letter-code-input"
              className="block text-sm font-medium text-[#23201c]"
            >
              Kode surat
            </label>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <KeyRound
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#82786c]"
                  aria-hidden="true"
                />
                <input
                  id="letter-code-input"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={24}
                  value={rawCode}
                  onChange={(e) => setRawCode(e.target.value.toUpperCase())}
                  placeholder="Contoh: K7M2P9"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'code-error-msg' : undefined}
                  className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[#cfc6b7] bg-[#fffdf8] font-mono text-base tracking-[0.18em] uppercase text-[#23201c] placeholder:text-[#9c9284] placeholder:tracking-normal placeholder:font-sans placeholder:normal-case focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35 focus:border-[#1f3a52] transition-colors tabular-nums"
                />
              </div>

              <button
                type="submit"
                disabled={loading || normalizeAccessCode(rawCode).length === 0}
                className="min-h-[48px] px-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1f3a52] text-[#fffdf8] text-sm font-medium hover:bg-[#172d40] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f3a52]/50"
              >
                {loading ? 'Mencari...' : 'Buka Surat'}
                {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>

            {error && (
              <p
                id="code-error-msg"
                role="alert"
                className="text-sm text-[#8b2635] leading-snug pt-1"
              >
                {error}
              </p>
            )}
          </form>

          {activeLetterName && (
            <div className="mt-6 pt-5 border-t border-[#ded6c9] max-w-md flex items-center justify-between gap-4">
              <span className="text-sm text-[#635b51] truncate">
                Terakhir dibuka: <strong className="font-medium text-[#23201c]">{activeLetterName}</strong>
              </span>
              <button
                type="button"
                onClick={onResumeLetter}
                className="text-sm font-medium text-[#1f3a52] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Buka kembali
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 flex">
          <div className="relative w-full min-h-[300px] sm:min-h-[380px] lg:min-h-[460px] rounded-2xl overflow-hidden border border-[#ded6c9] bg-[#e6dfd2] shadow-[0_16px_40px_-18px_rgba(35,32,28,0.28)]">
            {heroImgFailed ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-8 text-center bg-gradient-to-br from-[#efe9df] to-[#e1d7c6] text-[#635b51]">
                <MailOpen className="h-10 w-10 text-[#8b2635]" aria-hidden="true" />
                <p className="font-display text-xl text-[#23201c]">Amplop menunggu kodenya</p>
              </div>
            ) : (
              <img
                src={ASSETS.heroWaxLetter}
                alt="Amplop kertas katun bersegel lilin merah marun di atas meja linen hangat dengan pena biru tua"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover lg:h-full"
              />
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
