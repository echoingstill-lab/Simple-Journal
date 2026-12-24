import { cloud } from './cloud';
import { AuroraLogo } from './components/AuroraLogo';
import { AccountForm } from './components/AccountForm';
import { useCloudJournal } from './hooks/useCloudJournal';
import { useEffect, useState } from 'react';
import { CalendarView } from './components/CalendarView';
import { DailyJournalView } from './components/DailyJournalView';
import { DataBackupModal } from './components/DataBackupModal';
import { GuideModal } from './components/GuideModal';
import { Header } from './components/Header';
import { OfflineIndicator } from './components/OfflineIndicator';
import { useAuth } from './hooks/useAuth';
import { useJournalStore } from './hooks/useJournalStore';
import { useTheme } from './hooks/useTheme';
import { AppView, InputMode, PencilTool } from './types/journal';
import { getTodayDateKey, shiftDateKey } from './utils/dateUtils';
import { installAppleSync } from './appleSync';

const accountCallback = /(?:#|&)type=(signup|recovery|magiclink)(?:&|$)/.test(location.hash);

// Keep landscape phones in typing mode, even when wider than 768px.
const HANDWRITING_LAYOUT = '(min-width: 768px) and (min-height: 500px)';

export default function App() {
  const session = useAuth();
  const apple = cloud && location.search === '?reminders=1';
  useEffect(() => {
    if (apple && session.authReady) return installAppleSync(session.user?.uid);
  }, [apple, session.authReady, session.user?.uid]);
  if (!session.authReady) return <main role="status">Loading journal…</main>;
  if (!session.user) return <Welcome session={session} />;
  if (apple) return <main className="p-8">已登录 {session.user.email}。请点左上角「完成」返回 Scriptable 继续同步。</main>;
  // Mount journal storage only for the active account.
  if (cloud) return <CloudSession key={session.user.uid} session={session} uid={session.user.uid} />;
  return <JournalSession key={session.user.uid} {...session} />;
}

type Session = ReturnType<typeof useAuth>;

function Welcome({ session }: { session: Session }) {
  useTheme();
  return (
    <main className="flex min-h-dvh bg-light-background px-5 py-8 text-light-on-surface dark:bg-dark-background dark:text-dark-on-surface">
      <section aria-labelledby="welcome-title" className="m-auto w-full max-w-sm rounded-3xl border border-light-outline-variant bg-light-surface-bright p-6 shadow-sm sm:p-8 dark:border-dark-outline-variant dark:bg-dark-surface-container">
        <h1 id="welcome-title" className="flex items-center justify-center gap-2 font-display text-3xl">
          <AuroraLogo /> Aurora
        </h1>
        <p className="my-5 text-center text-sm leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Sign in to write in your private journal and sync across devices.
        </p>
        {cloud ? <AccountForm /> : (
          <>
            <button type="button" disabled={session.authBusy} onClick={session.signInWithGoogle}
              className="w-full rounded-full bg-light-primary px-4 py-2 text-light-on-primary disabled:opacity-60">
              {session.authBusy ? 'Signing in…' : 'Sign in with Google'}
            </button>
            {session.authError && <p role="alert">{session.authError}</p>}
          </>
        )}
      </section>
    </main>
  );
}

function CloudSession({ session, uid }: { session: Session; uid: string }) {
  const journal = useCloudJournal(uid);
  if (!journal.ready) return <main role="status">Opening journal…</main>;
  return <JournalView {...session} journal={journal} />;
}

function JournalSession(session: Session) {
  const journal = useJournalStore(session.user, session.authReady);
  return <JournalView {...session} journal={journal} />;
}

function JournalView({
  journal,
  user, authReady, authBusy, authError, signInWithGoogle, signOutUser,
}: Session & { journal: ReturnType<typeof useJournalStore> | ReturnType<typeof useCloudJournal> }) {
  const { themeMode, setThemeMode } = useTheme();
  const {
    store,
    getBackup,
    syncStatus,
    saveState,
    saveTarget,
    getEntry,
    loadDateIfNeeded,
    toggleMealSource,
    setMealText,
    toggleMedTaken,
    setMedLabel,
    setNotes,
    setFeelings,
    setTodos,
    setTodosAllDates,
    setSmoking,
    moveTodoToDate,
    toggleMedOptional,
    setOptionalMedLabel,
    toggleOptionalMedTaken,
    setMealImage,
    clearEntry,
    setGratitude,
    setHappyMoment,
    setStrokes,
    clearEntryStrokes,
    importEntries,
    clearAllEntries,
    getLocalGuestEntryCount,
    syncLocalGuestToCloud,
  } = journal;

  const [activeView, setActiveView] = useState<AppView>('daily');
  const dateStorageKey = 'aurora-open-day:' + (user ? 'user-' + user.uid : 'guest');
  const [activeDateKey, setActiveDateKey] = useState(() => {
    try {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      const previous = sessionStorage.getItem(dateStorageKey);
      if (nav?.type === 'reload' && previous && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(previous)) return previous;
    } catch { /* Storage may be blocked in private browsing. */ }
    return getTodayDateKey();
  });
  useEffect(() => {
    try { sessionStorage.setItem(dateStorageKey, activeDateKey); } catch { /* Optional UI state. */ }
  }, [dateStorageKey, activeDateKey]);
  const [calendarSelectedDateKey, setCalendarSelectedDateKey] =
    useState(activeDateKey);
  const [inputMode, setInputMode] = useState<InputMode>('type');
  const [pencilTool, setPencilTool] = useState<PencilTool>('pen');
  const [isBackupOpen, setIsBackupOpen] = useState(() => {
    const finish = sessionStorage.getItem('aurora-finish-registration');
    sessionStorage.removeItem('aurora-finish-registration');
    return Boolean(user && (accountCallback || finish));
  });
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  useEffect(() => {
    if (authReady && user) {
      void loadDateIfNeeded(activeDateKey);
    }
  }, [authReady, user, activeDateKey, loadDateIfNeeded]);

  useEffect(() => {
    if (authReady && user && activeView === 'calendar') {
      void loadDateIfNeeded(calendarSelectedDateKey);
    }
  }, [authReady, user, activeView, calendarSelectedDateKey, loadDateIfNeeded]);

  const [canHandwrite, setCanHandwrite] = useState(
    () => window.matchMedia(HANDWRITING_LAYOUT).matches
  );

  useEffect(() => {
    const layout = window.matchMedia(HANDWRITING_LAYOUT);
    const updateLayout = () => {
      setCanHandwrite(layout.matches);
      if (!layout.matches) setInputMode('type');
    };
    updateLayout();
    layout.addEventListener('change', updateLayout);
    return () => layout.removeEventListener('change', updateLayout);
  }, []);

  const activeEntry = getEntry(activeDateKey);

  const uploadMealImage = async (slot: import('./types/journal').MealSlotKey, file: File | null) => {
    if (!file || !cloud || !user) return;
    if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `${user.uid}/${activeDateKey}/${slot}-${Date.now()}.${ext}`;
    const storage = cloud.storage.from('journal-images');
    const { error } = await storage.upload(path, file, { upsert: true, contentType: file.type });
    if (error) return;
    setMealImage(activeDateKey, slot, path);
  };
  const openMealImage = async (_slot: import('./types/journal').MealSlotKey, path: string) => {
    if (!cloud || !path) return null;
    if (path.startsWith('http')) return path;
    const { data, error } = await cloud.storage.from('journal-images').createSignedUrl(path, 3600);
    return error ? null : data.signedUrl;
  };
  const removeMealImage = async (slot: import('./types/journal').MealSlotKey) => {
    const path = activeEntry.meals[slot].imageUrl;
    if (cloud && path && !path.startsWith('http')) await cloud.storage.from('journal-images').remove([path]);
    setMealImage(activeDateKey, slot, null);
  };

  const handleOpenDayInJournal = (dateKey: string) => {
    setActiveDateKey(dateKey);
    setActiveView('daily');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleChangeView = (view: AppView) => {
    if (view === 'calendar') {
      setCalendarSelectedDateKey(activeDateKey);
      setInputMode('type');
    }
    setActiveView(view);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface-container-low dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body transition-colors duration-surface-enter">
      <Header
        activeView={activeView}
        onChangeView={handleChangeView}
        inputMode={inputMode}
        onChangeInputMode={setInputMode}
        canHandwrite={canHandwrite}
        themeMode={themeMode}
        onChangeThemeMode={setThemeMode}
        onOpenBackup={() => setIsBackupOpen(true)}
        onOpenGuide={() => setIsGuideOpen(true)}
        user={user}
        syncStatus={syncStatus}
        saveState={saveState}
        saveTarget={saveTarget}
        onSignIn={() => void signInWithGoogle()}
      />

      {journal.warning && <p role="alert" className="p-3 text-center">{journal.warning}</p>}
      {journal.conflict ? (
        <div role="alert" className="p-3 flex flex-wrap justify-center gap-3">
          <span>Both devices edited the same fields. Choose which edits to keep for those fields.</span>
          <button className="underline" onClick={() => journal.resolveConflict('local')}>Keep this device</button>
          <button className="underline" onClick={() => journal.resolveConflict('remote')}>Keep cloud edits</button>
        </div>
      ) : syncStatus === 'error' && <p role="alert" className="text-center p-2">Cloud sync failed. Your changes are not synced.</p>}
      <main className="flex-1 max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1680px] w-full mx-auto flex flex-col gap-gutter-md journal-margins py-gutter-md lg:py-gutter-md">
        <div
          key={activeView}
          className="animate-view-in flex-1 flex flex-col gap-gutter-md"
        >
          {activeView === 'calendar' ? (
            <CalendarView
              selectedDateKey={calendarSelectedDateKey}
              entries={store.entries}
              onSelectDateKey={setCalendarSelectedDateKey}
              onOpenDayInJournal={handleOpenDayInJournal}
            />
          ) : (
            <DailyJournalView
              dateKey={activeDateKey}
              entry={activeEntry}
              inputMode={inputMode}
              canHandwrite={canHandwrite}
              pencilTool={pencilTool}
              onChangePencilTool={setPencilTool}
              onSelectDateKey={setActiveDateKey}
              onJumpToday={() => setActiveDateKey(getTodayDateKey())}
              onOpenCalendar={() => handleChangeView('calendar')}
              onToggleMealSource={(slot, source) =>
                toggleMealSource(activeDateKey, slot, source)
              }
              onChangeMealText={(slot, text) =>
                setMealText(activeDateKey, slot, text)
              }
              onToggleMedTaken={(slot) => toggleMedTaken(activeDateKey, slot)}
              onToggleMedOptional={(slot) => toggleMedOptional(activeDateKey, slot)}
              onChangeOptionalMedLabel={(slot, label) => setOptionalMedLabel(activeDateKey, slot, label)}
              onToggleOptionalMedTaken={(slot) => toggleOptionalMedTaken(activeDateKey, slot)}
              onChangeMedLabel={(slot, label) =>
                setMedLabel(activeDateKey, slot, label)
              }
              onChangeMealImage={(slot, file) => uploadMealImage(slot, file)}
              onOpenMealImage={openMealImage}
              onRemoveMealImage={(slot) => void removeMealImage(slot)}
              onChangeNotes={(notes) => setNotes(activeDateKey, notes)}
              onChangeFeelings={(feelings) => setFeelings(activeDateKey, feelings)}
              onChangeTodos={(todos) => setTodos(activeDateKey, todos)}
              onChangeTodosAll={setTodosAllDates}
              onChangeSmoking={(slot, value) => setSmoking(activeDateKey, slot, value)}
              onMoveTodoToTomorrow={(sectionId, itemId) => moveTodoToDate(activeDateKey, shiftDateKey(activeDateKey, 1), sectionId, itemId)}
              onMoveTodoToYesterday={(sectionId, itemId) => moveTodoToDate(activeDateKey, shiftDateKey(activeDateKey, -1), sectionId, itemId)}
              onClearDay={() => clearEntry(activeDateKey)}
              onChangeGratitude={(idx, val) =>
                setGratitude(activeDateKey, idx, val)
              }
              onChangeHappyMoment={(val) => setHappyMoment(activeDateKey, val)}
              onChangeStrokes={(target, strokes) =>
                setStrokes(activeDateKey, target, strokes)
              }
              onClearCanvases={() => clearEntryStrokes(activeDateKey)}
            />
          )}
        </div>
      </main>

      <OfflineIndicator />

      <DataBackupModal
        open={isBackupOpen}
        store={store}
        getBackup={getBackup}
        user={user}
        authBusy={authBusy}
        authError={authError}
        syncStatus={syncStatus}
        localGuestEntryCount={getLocalGuestEntryCount()}
        onClose={() => setIsBackupOpen(false)}
        onSignIn={() => void signInWithGoogle()}
        onSignOut={() => void signOutUser()}
        onSyncLocalToCloud={syncLocalGuestToCloud}
        onImportEntries={importEntries}
        onClearAllEntries={clearAllEntries}
        onClearSeedEntries={journal.clearSeedEntries}
      />

      <GuideModal
        open={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />
    </div>
  );
}
