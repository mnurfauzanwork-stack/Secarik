import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Check,
  Copy,
  Eye,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { auth, googleProvider, parseFirestoreErrorMessage } from '../lib/firebase';
import {
  ADMIN_EMAIL,
  LETTER_LIMITS,
  PAPER_THEME_META,
} from '../lib/constants';
import {
  buildShareMessage,
  formatIndonesianDate,
  formatRelativeDate,
  generateAccessCode,
  isValidAccessCode,
  normalizeAccessCode,
} from '../lib/codes';
import {
  createLetterRecord,
  deleteLetterRecord,
  deleteMemoryRecord,
  listAllLetters,
  updateLetterRecord,
} from '../lib/firestoreService';
import {
  buildYouTubeEmbedUrl,
  formatSeconds,
  parseTimeStringToSeconds,
  parseYouTubeUrl,
} from '../lib/youtube';
import type { AdminStatus, Letter, Memory, PaperTheme } from '../types';

interface AdminPanelProps {
  token: string | null;
  firebaseUser: User | null;
  memories: Memory[];
  onTokenChange: (token: string | null) => void;
  onPreviewLetter: (letter: Letter) => void;
  onMemoriesChanged: () => void;
  onOpenWall: () => void;
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

type AdminTab = 'letters' | 'editor' | 'wall';

const PAPER_KEYS: PaperTheme[] = ['ivory', 'warm', 'mist'];

function emptyFormState() {
  return {
    code: generateAccessCode(6),
    recipientName: '',
    title: '',
    body: '',
    signOff: '',
    dateLabel: formatIndonesianDate(),
    paperTheme: 'ivory' as PaperTheme,
    musicUrl: '',
    musicTitle: '',
    musicStartInput: '',
    musicEndInput: '',
  };
}

export function AdminPanel({
  token,
  firebaseUser,
  memories,
  onTokenChange,
  onPreviewLetter,
  onMemoriesChanged,
  onOpenWall,
  onNotify,
}: AdminPanelProps) {
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeConfirm, setPasscodeConfirm] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('letters');
  const [letters, setLetters] = useState<Letter[]>([]);
  const [lettersLoading, setLettersLoading] = useState(false);
  const [lettersError, setLettersError] = useState<string | null>(null);

  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [form, setForm] = useState(emptyFormState);
  const [savingLetter, setSavingLetter] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [justCreated, setJustCreated] = useState<{ code: string; recipientName: string } | null>(null);
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);
  const [confirmDeleteMemId, setConfirmDeleteMemId] = useState<string | null>(null);
  const [signingGoogle, setSigningGoogle] = useState(false);

  const isOwnerGoogleAuthed = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === ADMIN_EMAIL,
  );

  // Fetch server PIN configuration status.
  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data: AdminStatus) => {
        if (active) setStatus(data);
      })
      .catch(() => {
        if (active) setStatusError('Tidak dapat memeriksa status admin server.');
      });
    return () => {
      active = false;
    };
  }, []);

  const loadLetters = useCallback(async () => {
    if (!token || !isOwnerGoogleAuthed) return;
    setLettersLoading(true);
    setLettersError(null);
    try {
      const list = await listAllLetters();
      setLetters(list);
    } catch (err) {
      setLettersError(parseFirestoreErrorMessage(err));
    } finally {
      setLettersLoading(false);
    }
  }, [token, isOwnerGoogleAuthed]);

  useEffect(() => {
    void loadLetters();
  }, [loadLetters]);

  const handleSetupPin = async (event: FormEvent) => {
    event.preventDefault();
    setAuthError(null);
    const trimmed = passcodeInput.trim();
    if (trimmed.length < 4) {
      setAuthError('PIN atau password minimal 4 karakter.');
      return;
    }
    if (trimmed !== passcodeConfirm.trim()) {
      setAuthError('Konfirmasi PIN tidak cocok.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Gagal menyimpan PIN admin.');
        return;
      }
      setStatus({ configured: true, source: 'claimed' });
      onTokenChange(data.token);
      setPasscodeInput('');
      setPasscodeConfirm('');
      onNotify('PIN admin berhasil dibuat dan panel terbuka.');
    } catch {
      setAuthError('Koneksi ke server gagal.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginPin = async (event: FormEvent) => {
    event.preventDefault();
    setAuthError(null);
    if (!passcodeInput.trim()) {
      setAuthError('Masukkan PIN atau password admin.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'PIN tidak cocok.');
        return;
      }
      onTokenChange(data.token);
      setPasscodeInput('');
    } catch {
      setAuthError('Koneksi ke server gagal.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogoutAdmin = async () => {
    if (token) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Ignore network logout error
      }
    }
    onTokenChange(null);
    onNotify('Panel admin dikunci kembali.');
  };

  const handleGoogleSignIn = async () => {
    setSigningGoogle(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email?.toLowerCase() !== ADMIN_EMAIL) {
        await signOut(auth);
        onNotify(`Gunakan akun pemilik (${ADMIN_EMAIL}) untuk mengelola surat.`, 'error');
      } else {
        onNotify('Akun pemilik berhasil terhubung.');
      }
    } catch {
      onNotify('Login Google dibatalkan atau gagal.', 'error');
    } finally {
      setSigningGoogle(false);
    }
  };

  const handleCopy = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(message);
    } catch {
      onNotify('Browser tidak mengizinkan salin otomatis.', 'error');
    }
  };

  const startNewLetter = () => {
    setEditingCode(null);
    setForm(emptyFormState());
    setFormError(null);
    setJustCreated(null);
    setTab('editor');
  };

  const startEditLetter = (letter: Letter) => {
    setEditingCode(letter.code);
    setForm({
      code: letter.code,
      recipientName: letter.recipientName,
      title: letter.title,
      body: letter.body,
      signOff: letter.signOff,
      dateLabel: letter.dateLabel,
      paperTheme: letter.paperTheme,
      musicUrl: letter.musicYoutubeId
        ? `https://music.youtube.com/watch?v=${letter.musicYoutubeId}`
        : '',
      musicTitle: letter.musicTitle,
      musicStartInput: letter.musicStartSec > 0 ? formatSeconds(letter.musicStartSec) : '',
      musicEndInput: letter.musicEndSec > 0 ? formatSeconds(letter.musicEndSec) : '',
    });
    setFormError(null);
    setJustCreated(null);
    setTab('editor');
  };

  const parsedMusic = form.musicUrl.trim() ? parseYouTubeUrl(form.musicUrl) : null;
  const startSecPreview = form.musicStartInput.trim()
    ? parseTimeStringToSeconds(form.musicStartInput)
    : parsedMusic?.startSec || 0;
  const endSecPreview = form.musicEndInput.trim()
    ? parseTimeStringToSeconds(form.musicEndInput)
    : 0;
  const previewEmbedUrl = parsedMusic
    ? buildYouTubeEmbedUrl(parsedMusic.videoId, startSecPreview, endSecPreview, false)
    : null;

  const handleSaveLetter = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!isOwnerGoogleAuthed || !firebaseUser) {
      setFormError('Hubungkan akun Google pemilik terlebih dahulu di bagian atas.');
      return;
    }

    const normalizedCode = normalizeAccessCode(form.code);
    if (!isValidAccessCode(normalizedCode)) {
      setFormError('Kode surat harus 4–24 karakter (huruf besar, angka, "-" atau "_").');
      return;
    }
    if (!form.recipientName.trim() || !form.title.trim() || !form.body.trim() || !form.signOff.trim()) {
      setFormError('Nama penerima, judul, isi surat, dan tanda tangan wajib diisi.');
      return;
    }

    if (!editingCode && letters.some((l) => l.code === normalizedCode)) {
      setFormError('Kode tersebut sudah dipakai surat lain. Silakan acak ulang atau ganti kode.');
      return;
    }

    let musicYoutubeId = '';
    let musicStartSec = 0;
    let musicEndSec = 0;

    if (form.musicUrl.trim()) {
      const parsed = parseYouTubeUrl(form.musicUrl);
      if (!parsed) {
        setFormError('Link YouTube / YouTube Music tidak valid. Pastikan memakai URL YouTube resmi.');
        return;
      }
      musicYoutubeId = parsed.videoId;
      musicStartSec = form.musicStartInput.trim()
        ? parseTimeStringToSeconds(form.musicStartInput)
        : parsed.startSec;
      musicEndSec = form.musicEndInput.trim()
        ? parseTimeStringToSeconds(form.musicEndInput)
        : 0;
      if (musicEndSec > 0 && musicEndSec <= musicStartSec) {
        setFormError('Waktu selesai cuplikan harus lebih besar dari waktu mulai.');
        return;
      }
    }

    setSavingLetter(true);
    try {
      const payload = {
        code: normalizedCode,
        recipientName: form.recipientName,
        title: form.title,
        body: form.body,
        signOff: form.signOff,
        dateLabel: form.dateLabel.trim() || formatIndonesianDate(),
        paperTheme: form.paperTheme,
        musicYoutubeId,
        musicTitle: musicYoutubeId ? form.musicTitle : '',
        musicStartSec,
        musicEndSec,
      };

      if (editingCode) {
        await updateLetterRecord(payload);
        onNotify(`Surat untuk ${payload.recipientName} diperbarui.`);
      } else {
        await createLetterRecord(payload, firebaseUser.uid);
        setJustCreated({ code: normalizedCode, recipientName: payload.recipientName.trim() });
        onNotify(`Surat baru dibuat dengan kode ${normalizedCode}.`);
      }

      await loadLetters();
      setEditingCode(null);
      setForm(emptyFormState());
      setTab('letters');
    } catch (err) {
      setFormError(parseFirestoreErrorMessage(err));
    } finally {
      setSavingLetter(false);
    }
  };

  const handleDeleteLetter = async (code: string) => {
    try {
      await deleteLetterRecord(code);
      setLetters((prev) => prev.filter((l) => l.code !== code));
      setConfirmDeleteCode(null);
      onNotify(`Surat ${code} telah dihapus.`);
    } catch (err) {
      onNotify(parseFirestoreErrorMessage(err), 'error');
    }
  };

  const handleDeleteMemory = async (memory: Memory) => {
    try {
      await deleteMemoryRecord(memory);
      setConfirmDeleteMemId(null);
      onMemoriesChanged();
      onNotify('Tempelan berhasil dihapus dari papan.');
    } catch (err) {
      onNotify(parseFirestoreErrorMessage(err), 'error');
    }
  };

  // Unauthenticated PIN gate
  if (!token) {
    return (
      <main className="mx-auto max-w-md px-5 py-16 sm:py-24">
        <div className="paper-sheet rounded-2xl border border-[#ded6c9] p-7 sm:p-9 animate-soft-fade">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#efe9df] text-[#1f3a52] mb-5">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>

          <h1 className="text-2xl sm:text-3xl font-medium text-[#23201c]">
            {status && !status.configured ? 'Atur PIN Admin' : 'Ruang Pemilik'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#635b51]">
            {status && !status.configured
              ? 'Buat PIN pertama untuk mengakses panel admin.'
              : 'Masukkan PIN untuk mengelola surat dan papan kenangan.'}
          </p>

          {statusError && (
            <p className="mt-4 text-sm text-[#8b2635]">{statusError}</p>
          )}

          {!status && !statusError ? (
            <div className="mt-8 flex items-center gap-2 text-sm text-[#635b51]">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Memeriksa status keamanan...
            </div>
          ) : status && !status.configured ? (
            <form onSubmit={handleSetupPin} className="mt-6 space-y-4">
              <div>
                <label htmlFor="setup-pin" className="block text-sm font-medium text-[#23201c] mb-1.5">
                  PIN / Password baru
                </label>
                <input
                  id="setup-pin"
                  type="password"
                  autoComplete="new-password"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Minimal 4 karakter"
                  className="w-full min-h-[46px] rounded-xl border border-[#cfc6b7] bg-[#fffdf8] px-4 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35"
                />
              </div>
              <div>
                <label htmlFor="setup-pin-confirm" className="block text-sm font-medium text-[#23201c] mb-1.5">
                  Ulangi PIN / Password
                </label>
                <input
                  id="setup-pin-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={passcodeConfirm}
                  onChange={(e) => setPasscodeConfirm(e.target.value)}
                  placeholder="Ketik ulang"
                  className="w-full min-h-[46px] rounded-xl border border-[#cfc6b7] bg-[#fffdf8] px-4 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35"
                />
              </div>
              {authError && (
                <p role="alert" className="text-sm text-[#8b2635]">
                  {authError}
                </p>
              )}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full min-h-[46px] rounded-xl bg-[#1f3a52] text-[#fffdf8] text-sm font-medium hover:bg-[#172d40] transition-colors cursor-pointer disabled:opacity-60"
              >
                {authSubmitting ? 'Menyimpan...' : 'Simpan PIN & Masuk'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginPin} className="mt-6 space-y-4">
              <div>
                <label htmlFor="admin-pin" className="block text-sm font-medium text-[#23201c] mb-1.5">
                  PIN / Password Admin
                </label>
                <input
                  id="admin-pin"
                  type="password"
                  autoComplete="current-password"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Masukkan PIN"
                  className="w-full min-h-[46px] rounded-xl border border-[#cfc6b7] bg-[#fffdf8] px-4 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35"
                />
              </div>
              {authError && (
                <p role="alert" className="text-sm text-[#8b2635]">
                  {authError}
                </p>
              )}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full min-h-[46px] rounded-xl bg-[#1f3a52] text-[#fffdf8] text-sm font-medium hover:bg-[#172d40] transition-colors cursor-pointer disabled:opacity-60"
              >
                {authSubmitting ? 'Memeriksa...' : 'Buka Panel Admin'}
              </button>
            </form>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-5 sm:px-8 pt-8 pb-24 sm:pt-12 space-y-7">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#ded6c9]">
        <div>
          <p className="text-sm text-[#635b51]">Panel Admin · Secarik</p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-medium text-[#23201c]">
            Kelola surat &amp; kode
          </h1>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenWall}
            className="px-3.5 py-2 rounded-lg border border-[#cfc6b7] bg-[#fffdf8] text-xs font-medium text-[#23201c] hover:bg-[#efe9df] transition-colors cursor-pointer"
          >
            Lihat Wall 3D
          </button>
          <button
            type="button"
            onClick={handleLogoutAdmin}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-[#635b51] hover:text-[#23201c] hover:bg-[#efe9df] transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Kunci Panel
          </button>
        </div>
      </header>

      {/* Owner Google verification banner required by Firestore security rules */}
      <div
        className={`rounded-xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isOwnerGoogleAuthed
            ? 'border-[#c4d5c8] bg-[#edf4ee]'
            : 'border-[#dccdb4] bg-[#f8f1e2]'
        }`}
      >
        <div className="flex items-start gap-2.5 text-sm">
          <ShieldCheck
            className={`h-4 w-4 mt-0.5 shrink-0 ${
              isOwnerGoogleAuthed ? 'text-[#2e5e38]' : 'text-[#7c5c26]'
            }`}
            aria-hidden="true"
          />
          <div className="text-[#2b2620]">
            {isOwnerGoogleAuthed ? (
              <span>
                Terhubung sebagai pemilik (<strong className="font-medium">{firebaseUser?.email}</strong>). Penyimpanan &amp; penghapusan database aktif.
              </span>
            ) : (
              <span>
                Konfirmasi akun Google pemilik (<span className="font-mono text-xs">{ADMIN_EMAIL}</span>) satu kali agar perubahan surat &amp; moderasi dilindungi penuh oleh database.
              </span>
            )}
          </div>
        </div>

        {isOwnerGoogleAuthed ? (
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="self-start sm:self-auto text-xs font-medium text-[#4a4136] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Putuskan Akun
          </button>
        ) : (
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={signingGoogle}
            className="self-start sm:self-auto px-4 py-2 rounded-lg bg-[#1f3a52] text-[#fffdf8] text-xs font-medium hover:bg-[#172d40] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {signingGoogle ? 'Menghubungkan...' : 'Hubungkan Akun Pemilik'}
          </button>
        )}
      </div>

      {/* Just-created Access Code spotlight */}
      {justCreated && (
        <div className="rounded-2xl border border-[#b9d0c1] bg-[#eef5f0] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-soft-fade">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#2c5936] flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Surat untuk {justCreated.recipientName} siap dibagikan
            </p>
            <p className="font-mono text-2xl font-medium tracking-[0.2em] text-[#1f3a52] tabular-nums">
              {justCreated.code}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopy(justCreated.code, 'Kode surat disalin.')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1f3a52] text-[#fffdf8] text-xs font-medium hover:bg-[#172d40] cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Salin Kode
            </button>
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  buildShareMessage(justCreated.recipientName, justCreated.code),
                  'Pesan pengantar disalin.',
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#b9c8bd] bg-[#fffdf8] text-[#23201c] text-xs font-medium hover:bg-[#f2f6f3] cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              Salin Pesan Kirim
            </button>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#efe9df] border border-[#ded6c9]">
          <button
            type="button"
            onClick={() => setTab('letters')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'letters'
                ? 'bg-[#fffdf8] text-[#23201c] shadow-sm'
                : 'text-[#635b51] hover:text-[#23201c]'
            }`}
          >
            Daftar Surat ({letters.length})
          </button>
          <button
            type="button"
            onClick={() => {
              if (tab !== 'editor') startNewLetter();
            }}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'editor'
                ? 'bg-[#fffdf8] text-[#23201c] shadow-sm'
                : 'text-[#635b51] hover:text-[#23201c]'
            }`}
          >
            {editingCode ? 'Edit Surat' : 'Buat Surat'}
          </button>
          <button
            type="button"
            onClick={() => setTab('wall')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'wall'
                ? 'bg-[#fffdf8] text-[#23201c] shadow-sm'
                : 'text-[#635b51] hover:text-[#23201c]'
            }`}
          >
            Moderasi Wall ({memories.length})
          </button>
        </div>

        {tab === 'letters' && (
          <button
            type="button"
            onClick={startNewLetter}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1f3a52] text-[#fffdf8] text-xs sm:text-sm font-medium hover:bg-[#172d40] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Surat Baru
          </button>
        )}
      </div>

      {/* TAB: LETTERS LIST */}
      {tab === 'letters' && (
        <section className="space-y-4">
          {!isOwnerGoogleAuthed ? (
            <div className="paper-sheet rounded-2xl border border-[#ded6c9] px-6 py-12 text-center space-y-2">
              <KeyRound className="h-6 w-6 text-[#635b51] mx-auto" aria-hidden="true" />
              <p className="text-sm text-[#635b51]">
                Hubungkan akun Google pemilik di atas untuk memuat daftar surat &amp; membuat kode baru.
              </p>
            </div>
          ) : lettersLoading ? (
            <div className="paper-sheet rounded-2xl border border-[#ded6c9] py-12 flex items-center justify-center gap-2 text-sm text-[#635b51]">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Memuat daftar surat...
            </div>
          ) : lettersError ? (
            <div className="rounded-2xl border border-[#dec7c7] bg-[#faf1f1] px-6 py-8 text-center space-y-3">
              <p className="text-sm text-[#5c1e26]">{lettersError}</p>
              <button
                type="button"
                onClick={() => void loadLetters()}
                className="px-4 py-2 rounded-lg bg-[#1f3a52] text-[#fffdf8] text-xs font-medium cursor-pointer"
              >
                Muat Ulang
              </button>
            </div>
          ) : letters.length === 0 ? (
            <div className="paper-sheet rounded-2xl border border-[#ded6c9] px-6 py-14 text-center space-y-3">
              <h2 className="text-2xl font-medium text-[#23201c]">Belum ada surat</h2>
              <p className="text-sm text-[#635b51] max-w-sm mx-auto">
                Buat surat pertamamu sekarang. Sistem akan langsung membuat kode unik yang siap kamu bagikan.
              </p>
              <button
                type="button"
                onClick={startNewLetter}
                className="mt-2 px-5 py-2.5 rounded-xl bg-[#1f3a52] text-[#fffdf8] text-sm font-medium hover:bg-[#172d40] transition-colors cursor-pointer"
              >
                Buat Surat Pertama
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#ded6c9] rounded-2xl border border-[#ded6c9] bg-[#fffdf8] overflow-hidden">
              {letters.map((letter) => (
                <div
                  key={letter.code}
                  className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#faf7f0] transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#635b51]">
                      <span className="font-mono font-medium text-[#1f3a52] tracking-widest tabular-nums">
                        {letter.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Dibuka {letter.openedCount}×</span>
                      {letter.musicYoutubeId && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Musik YouTube</span>
                        </>
                      )}
                    </div>
                    <h2 className="font-display text-xl font-medium text-[#23201c] truncate">
                      {letter.recipientName} — {letter.title}
                    </h2>
                    <p className="text-xs text-[#635b51]">{letter.dateLabel}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(letter.code, `Kode ${letter.code} disalin.`)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#cfc6b7] bg-[#fffdf8] text-xs font-medium text-[#23201c] hover:bg-[#efe9df] transition-colors cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Salin Kode
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          buildShareMessage(letter.recipientName, letter.code),
                          'Pesan pengantar disalin.',
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#cfc6b7] bg-[#fffdf8] text-xs font-medium text-[#23201c] hover:bg-[#efe9df] transition-colors cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Salin Pesan
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewLetter(letter)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#1f3a52] hover:bg-[#edf2f5] transition-colors cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Lihat
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditLetter(letter)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#4f473e] hover:bg-[#efe9df] transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    {confirmDeleteCode === letter.code ? (
                      <div className="inline-flex items-center gap-2 pl-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteLetter(letter.code)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#8b2635] text-white text-xs font-medium cursor-pointer"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCode(null)}
                          className="text-xs text-[#635b51] hover:text-[#23201c] cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCode(letter.code)}
                        aria-label={`Hapus surat ${letter.recipientName}`}
                        className="p-2 rounded-lg text-[#8b2635] hover:bg-[#f8eaec] transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB: CREATE / EDIT LETTER */}
      {tab === 'editor' && (
        <form
          onSubmit={handleSaveLetter}
          className="paper-sheet rounded-2xl border border-[#ded6c9] p-6 sm:p-9 space-y-6"
        >
          <div className="flex items-center justify-between pb-4 border-b border-[#ded6c9]">
            <h2 className="text-2xl font-medium text-[#23201c]">
              {editingCode ? `Edit Surat (${editingCode})` : 'Tulis Surat Baru'}
            </h2>
            {editingCode && (
              <button
                type="button"
                onClick={startNewLetter}
                className="text-xs font-medium text-[#635b51] hover:text-[#23201c] hover:underline cursor-pointer"
              >
                Batal Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="f-code" className="block text-sm font-medium text-[#23201c] mb-1.5">
                Kode Akses Unik
              </label>
              <div className="flex gap-2">
                <input
                  id="f-code"
                  type="text"
                  disabled={Boolean(editingCode)}
                  maxLength={LETTER_LIMITS.codeMax}
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#cfc6b7] bg-[#fffdf8] disabled:bg-[#efe9df] px-4 font-mono text-sm tracking-[0.16em] uppercase tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35"
                />
                {!editingCode && (
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, code: generateAccessCode(6) }))}
                    aria-label="Acak kode baru"
                    className="min-h-[44px] px-3.5 rounded-xl border border-[#cfc6b7] bg-[#fffdf8] text-[#23201c] hover:bg-[#efe9df] transition-colors cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              <p className="mt-1 text-xs text-[#635b51]">
                4–24 karakter (huruf besar, angka, - atau _). Kode inilah yang kamu berikan ke penerima.
              </p>
            </div>

            <div>
              <label htmlFor="f-recipient" className="block text-sm font-medium text-[#23201c] mb-1.5">
                Nama Penerima
              </label>
              <input
                id="f-recipient"
                type="text"
                required
                maxLength={LETTER_LIMITS.recipientMax}
                value={form.recipientName}
                onChange={(e) => setForm((f) => ({ ...f, recipientName: e.target.value }))}
                placeholder="Contoh: Nadia"
                className="w-full min-h-[44px] rounded-xl border border-[#cfc6b7] bg-[#fffdf8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="f-title" className="block text-sm font-medium text-[#23201c] mb-1.5">
                Judul Surat
              </label>
              <input
                id="f-title"
                type="text"
                required
                maxLength={LETTER_LIMITS.titleMax}
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Contoh: Terima kasih sudah menemani tahun ini"
                className="w-full min-h-[44px] rounded-xl border border-[#cfc6b7] bg-[#fffdf8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35"
              />
            </div>

            <div>
              <label htmlFor="f-date" className="block text-sm font-medium text-[#23201c] mb-1.5">
                Tanggal di Surat
              </label>
              <input
                id="f-date"
                type="text"
                maxLength={LETTER_LIMITS.dateLabelMax}
                value={form.dateLabel}
                onChange={(e) => setForm((f) => ({ ...f, dateLabel: e.target.value }))}
                className="w-full min-h-[44px] rounded-xl border border-[#cfc6b7] bg-[#fffdf8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="f-body" className="text-sm font-medium text-[#23201c]">
                Isi Pesan &amp; Kesan
              </label>
              <span className="font-mono text-xs text-[#635b51] tabular-nums">
                {form.body.length}/{LETTER_LIMITS.bodyMax}
              </span>
            </div>
            <textarea
              id="f-body"
              required
              rows={8}
              maxLength={LETTER_LIMITS.bodyMax}
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              placeholder="Tulis pesan dan kesan personalmu di sini. Tekan Enter dua kali untuk membuat paragraf baru..."
              className="w-full rounded-xl border border-[#cfc6b7] bg-[#fffdf8] px-4 py-3 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="f-signoff" className="block text-sm font-medium text-[#23201c] mb-1.5">
                Tanda Tangan / Dari
              </label>
              <input
                id="f-signoff"
                type="text"
                required
                maxLength={LETTER_LIMITS.signOffMax}
                value={form.signOff}
                onChange={(e) => setForm((f) => ({ ...f, signOff: e.target.value }))}
                placeholder="Contoh: Fauzan"
                className="w-full min-h-[44px] rounded-xl border border-[#cfc6b7] bg-[#fffdf8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35"
              />
            </div>

            <div>
              <span className="block text-sm font-medium text-[#23201c] mb-1.5">
                Tema Kertas Surat
              </span>
              <div className="flex flex-wrap gap-2">
                {PAPER_KEYS.map((key) => {
                  const meta = PAPER_THEME_META[key];
                  const active = form.paperTheme === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, paperTheme: key }))}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                        active
                          ? 'border-[#1f3a52] bg-[#fffdf8] text-[#23201c] ring-1 ring-[#1f3a52]/25'
                          : 'border-[#ded6c9] bg-[#f6f2eb] text-[#635b51]'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: meta.swatch }}
                        aria-hidden="true"
                      />
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* YouTube / YouTube Music Clip Section */}
          <div className="pt-5 border-t border-[#ded6c9] space-y-4">
            <div>
              <h3 className="font-sans text-sm font-semibold text-[#23201c]">
                Cuplikan Musik YouTube / YouTube Music (opsional)
              </h3>
              <p className="text-xs text-[#635b51] mt-0.5">
                Tempel link dari YouTube atau YouTube Music. Atur detik mulai &amp; selesai jika hanya ingin memutar bagian tertentu.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="f-yt-url" className="block text-xs font-medium text-[#23201c] mb-1">
                  Link YouTube / YouTube Music
                </label>
                <input
                  id="f-yt-url"
                  type="url"
                  value={form.musicUrl}
                  onChange={(e) => setForm((f) => ({ ...f, musicUrl: e.target.value }))}
                  placeholder="https://music.youtube.com/watch?v=..."
                  className="w-full min-h-[42px] rounded-xl border border-[#cfc6b7] bg-[#fffdf8] px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35"
                />
              </div>

              <div>
                <label htmlFor="f-yt-title" className="block text-xs font-medium text-[#23201c] mb-1">
                  Judul Lagu (tampil di surat)
                </label>
                <input
                  id="f-yt-title"
                  type="text"
                  maxLength={LETTER_LIMITS.musicTitleMax}
                  value={form.musicTitle}
                  onChange={(e) => setForm((f) => ({ ...f, musicTitle: e.target.value }))}
                  placeholder="Contoh: Nadin Amizah – Sorai"
                  className="w-full min-h-[42px] rounded-xl border border-[#cfc6b7] bg-[#fffdf8] px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="f-yt-start" className="block text-xs font-medium text-[#23201c] mb-1">
                  Mulai (mm:ss)
                </label>
                <input
                  id="f-yt-start"
                  type="text"
                  value={form.musicStartInput}
                  onChange={(e) => setForm((f) => ({ ...f, musicStartInput: e.target.value }))}
                  placeholder="0:45"
                  className="w-full min-h-[40px] rounded-xl border border-[#cfc6b7] bg-[#fffdf8] px-3 font-mono text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35"
                />
              </div>
              <div>
                <label htmlFor="f-yt-end" className="block text-xs font-medium text-[#23201c] mb-1">
                  Selesai (mm:ss)
                </label>
                <input
                  id="f-yt-end"
                  type="text"
                  value={form.musicEndInput}
                  onChange={(e) => setForm((f) => ({ ...f, musicEndInput: e.target.value }))}
                  placeholder="1:30"
                  className="w-full min-h-[40px] rounded-xl border border-[#cfc6b7] bg-[#fffdf8] px-3 font-mono text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1f3a52]/35"
                />
              </div>
            </div>

            {form.musicUrl.trim() && !parsedMusic && (
              <p className="text-xs text-[#8b2635]">
                Format link belum dikenali sebagai URL YouTube / YouTube Music.
              </p>
            )}

            {previewEmbedUrl && (
              <div className="max-w-md overflow-hidden rounded-xl border border-[#ded6c9] aspect-video bg-[#1c1a17]">
                <iframe
                  src={previewEmbedUrl}
                  title="Pratinjau musik YouTube"
                  allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  sandbox="allow-scripts allow-same-origin allow-presentation"
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="w-full h-full border-0"
                />
              </div>
            )}
          </div>

          {formError && (
            <p role="alert" className="text-sm text-[#8b2635]">
              {formError}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setTab('letters')}
              className="px-4 py-2.5 text-sm font-medium text-[#635b51] hover:text-[#23201c] rounded-lg hover:bg-[#efe9df] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingLetter || !isOwnerGoogleAuthed}
              className="px-6 py-2.5 inline-flex items-center gap-2 rounded-xl bg-[#1f3a52] text-[#fffdf8] text-sm font-medium hover:bg-[#172d40] transition-colors cursor-pointer disabled:opacity-50"
            >
              {savingLetter && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {editingCode ? 'Simpan Perubahan' : 'Buat Surat & Kode'}
            </button>
          </div>
        </form>
      )}

      {/* TAB: MODERATE WALL */}
      {tab === 'wall' && (
        <section className="space-y-4">
          {memories.length === 0 ? (
            <div className="paper-sheet rounded-2xl border border-[#ded6c9] px-6 py-12 text-center text-sm text-[#635b51]">
              Belum ada pesan di Wall of Memories.
            </div>
          ) : (
            <div className="divide-y divide-[#ded6c9] rounded-2xl border border-[#ded6c9] bg-[#fffdf8] overflow-hidden">
              {memories.map((memory) => {
                const sender = memory.senderName.trim() || 'Anonim';
                const date = formatRelativeDate(memory.createdAt ? memory.createdAt.toDate() : null);
                return (
                  <div
                    key={memory.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs text-[#635b51]">
                        <strong className="font-medium text-[#23201c]">{sender}</strong>
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums">{date}</span>
                        {memory.hasPhoto && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>Dengan Foto Polaroid</span>
                          </>
                        )}
                      </p>
                      <p className="text-sm text-[#23201c] whitespace-pre-line break-words">
                        {memory.message}
                      </p>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      {!isOwnerGoogleAuthed ? (
                        <span className="text-xs text-[#635b51]">Hubungkan akun pemilik untuk hapus</span>
                      ) : confirmDeleteMemId === memory.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDeleteMemory(memory)}
                            className="px-3 py-1.5 rounded-lg bg-[#8b2635] text-white text-xs font-medium cursor-pointer"
                          >
                            Ya, Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMemId(null)}
                            className="text-xs text-[#635b51] hover:text-[#23201c] cursor-pointer"
                          >
                            Batal
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMemId(memory.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#8b2635] hover:bg-[#f8eaec] transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
