import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar } from './components/TopBar';
import { CodeGateView } from './components/CodeGateView';
import { LetterView } from './components/LetterView';
import { MemoryBoard3D } from './components/MemoryBoard3D';
import { ComposeMemoryModal } from './components/ComposeMemoryModal';
import { MemoryLightbox } from './components/MemoryLightbox';
import { AdminPanel } from './components/AdminPanel';
import { Toast, type ToastMessage } from './components/Toast';
import { auth, parseFirestoreErrorMessage } from './lib/firebase';
import { ADMIN_EMAIL } from './lib/constants';
import { isValidAccessCode, normalizeAccessCode } from './lib/codes';
import {
  deleteMemoryRecord,
  fetchLetterByCode,
  listMemories,
  recordLetterOpened,
} from './lib/firestoreService';
import type { AppView, Letter, Memory } from './types';

const STORAGE_UNLOCKED_KEY = 'secarik_wall_unlocked';
const STORAGE_LAST_CODE_KEY = 'secarik_last_code';

export default function App() {
  const [view, setView] = useState<AppView>('gate');
  const [activeLetter, setActiveLetter] = useState<Letter | null>(null);
  const [envelopeOpened, setEnvelopeOpened] = useState(false);
  const [wallUnlocked, setWallUnlocked] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STORAGE_UNLOCKED_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [codeLoading, setCodeLoading] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [gateNotice, setGateNotice] = useState<string | null>(null);

  const [memories, setMemories] = useState<Memory[]>([]);
  const [memoriesLoading, setMemoriesLoading] = useState(false);
  const [memoriesError, setMemoriesError] = useState<string | null>(null);
  const [memoriesLoadedOnce, setMemoriesLoadedOnce] = useState(false);

  const [composeOpen, setComposeOpen] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState<{
    memory: Memory;
    photoUrl: string | null;
  } | null>(null);

  // Admin session token lives strictly in JS memory (never localStorage).
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const countedCodesRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((text: string, tone: 'neutral' | 'error' = 'neutral') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
    });
    return unsub;
  }, []);

  const isOwnerGoogleAuthed = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === ADMIN_EMAIL,
  );
  const isAdminActive = Boolean(adminToken);

  const loadMemories = useCallback(async () => {
    setMemoriesLoading(true);
    setMemoriesError(null);
    try {
      const list = await listMemories();
      setMemories(list);
      setMemoriesLoadedOnce(true);
    } catch (err) {
      setMemoriesError(parseFirestoreErrorMessage(err));
    } finally {
      setMemoriesLoading(false);
    }
  }, []);

  // Load memories whenever user enters Wall of Memories or Admin panel.
  useEffect(() => {
    if ((view === 'wall' || (view === 'admin' && isAdminActive)) && !memoriesLoadedOnce) {
      void loadMemories();
    }
  }, [view, isAdminActive, memoriesLoadedOnce, loadMemories]);

  // Restore last opened letter smoothly only when user wants to resume, or check ?kode= param.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlCode = params.get('kode') || params.get('code');
    if (urlCode) {
      void handleSubmitCode(urlCode);
      return;
    }

    try {
      const savedCode = window.localStorage.getItem(STORAGE_LAST_CODE_KEY);
      if (savedCode && isValidAccessCode(savedCode)) {
        fetchLetterByCode(savedCode)
          .then((letter) => {
            if (letter) {
              setActiveLetter(letter);
            }
          })
          .catch(() => {
            // Silently ignore stale saved code
          });
      }
    } catch {
      // Ignore storage access errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmitCode = async (rawCode: string) => {
    const normalized = normalizeAccessCode(rawCode);
    setCodeError(null);
    setGateNotice(null);

    if (!normalized) {
      setCodeError('Masukkan kode suratmu terlebih dahulu.');
      return;
    }
    if (!isValidAccessCode(normalized)) {
      setCodeError('Format kode belum tepat. Periksa kembali huruf dan angka dari kodemu.');
      return;
    }

    setCodeLoading(true);
    try {
      const letter = await fetchLetterByCode(normalized);
      if (!letter) {
        setCodeError('Kode tidak ditemukan. Periksa kembali ejaan atau tanyakan pengirimnya.');
        return;
      }

      setActiveLetter(letter);
      setEnvelopeOpened(false);
      setView('letter');
      try {
        window.localStorage.setItem(STORAGE_LAST_CODE_KEY, letter.code);
      } catch {
        // Ignore storage errors
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setCodeError(parseFirestoreErrorMessage(err));
    } finally {
      setCodeLoading(false);
    }
  };

  const handleOpenEnvelope = () => {
    setEnvelopeOpened(true);
    if (activeLetter && !countedCodesRef.current.has(activeLetter.code)) {
      countedCodesRef.current.add(activeLetter.code);
      void recordLetterOpened(activeLetter);
    }
  };

  const handleProceedToWall = () => {
    setWallUnlocked(true);
    try {
      window.localStorage.setItem(STORAGE_UNLOCKED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    setView('wall');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (next: AppView) => {
    setGateNotice(null);

    if (next === 'wall' && !wallUnlocked && !isAdminActive) {
      setGateNotice('Masukkan kode suratmu terlebih dahulu untuk membuka Wall of Memories.');
      setView('gate');
      return;
    }
    if (next === 'letter' && !activeLetter) {
      setView('gate');
      return;
    }
    setView(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMemoryCreated = (created: Memory) => {
    setComposeOpen(false);
    setMemories((prev) => [created, ...prev]);
    setMemoriesLoadedOnce(true);
    showToast('Kenanganmu berhasil ditempel di papan.');
  };

  const handleDeleteMemoryFromLightbox = async (memory: Memory) => {
    try {
      await deleteMemoryRecord(memory);
      setMemories((prev) => prev.filter((m) => m.id !== memory.id));
      showToast('Tempelan dihapus dari Wall of Memories.');
    } catch (err) {
      showToast(parseFirestoreErrorMessage(err), 'error');
    }
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col">
        <TopBar
          view={view}
          wallUnlocked={wallUnlocked}
          hasActiveLetter={Boolean(activeLetter)}
          isAdminAuthed={isAdminActive}
          onNavigate={handleNavigate}
          onOpenCompose={() => {
            if (!wallUnlocked && !isAdminActive) {
              handleNavigate('wall');
              return;
            }
            setComposeOpen(true);
          }}
        />

        <div className="flex-1">
          {view === 'gate' && (
            <CodeGateView
              loading={codeLoading}
              error={codeError}
              notice={gateNotice}
              activeLetterName={activeLetter ? activeLetter.recipientName : null}
              onSubmitCode={(c) => void handleSubmitCode(c)}
              onResumeLetter={() => {
                if (activeLetter) {
                  setView('letter');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
            />
          )}

          {view === 'letter' && activeLetter && (
            <LetterView
              letter={activeLetter}
              envelopeOpened={envelopeOpened}
              onOpenEnvelope={handleOpenEnvelope}
              onProceedToWall={handleProceedToWall}
              onSwitchCode={() => {
                setCodeError(null);
                setGateNotice(null);
                setView('gate');
              }}
            />
          )}

          {view === 'wall' && (wallUnlocked || isAdminActive) && (
            <MemoryBoard3D
              memories={memories}
              loading={memoriesLoading}
              error={memoriesError}
              onRetry={() => void loadMemories()}
              onOpenCompose={() => setComposeOpen(true)}
              onSelectMemory={(memory, photoUrl) => setSelectedMemory({ memory, photoUrl })}
            />
          )}

          {view === 'admin' && (
            <AdminPanel
              token={adminToken}
              firebaseUser={firebaseUser}
              memories={memories}
              onTokenChange={(nextToken) => {
                setAdminToken(nextToken);
              }}
              onPreviewLetter={(letter) => {
                setActiveLetter(letter);
                setEnvelopeOpened(true);
                setView('letter');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onMemoriesChanged={() => void loadMemories()}
              onOpenWall={() => {
                setView('wall');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNotify={showToast}
            />
          )}
        </div>

        <footer className="border-t border-[#ded6c9]/80 py-6 px-5 sm:px-8">
          <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#635b51]">
            <span>Secarik · Ruang surat personal &amp; papan kenangan</span>
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className="hover:text-[#23201c] hover:underline transition-colors cursor-pointer"
            >
              Akses Admin
            </button>
          </div>
        </footer>

        <ComposeMemoryModal
          open={composeOpen}
          onClose={() => setComposeOpen(false)}
          onCreated={handleMemoryCreated}
        />

        <MemoryLightbox
          memory={selectedMemory?.memory ?? null}
          initialPhotoUrl={selectedMemory?.photoUrl ?? null}
          canDelete={isAdminActive && isOwnerGoogleAuthed}
          onClose={() => setSelectedMemory(null)}
          onDelete={handleDeleteMemoryFromLightbox}
          onNotify={showToast}
        />

        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </div>
    </ErrorBoundary>
  );
}
