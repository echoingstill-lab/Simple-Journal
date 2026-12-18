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
import { getTodayDateKey } from './utils/dateUtils';

const HANDWRITE_MEDIA_QUERY = '(min-width: 768px)';

export default function App() {
  const { themeMode, setThemeMode } = useTheme();
  const { user, authReady, authBusy, authError, signInWithGoogle, signOutUser } =
    useAuth();
  const {
    store,
    syncStatus,
    getEntry,
    loadDateIfNeeded,
    toggleMealSource,
    setMealText,
    toggleMedTaken,
    setMedLabel,
    setNotes,
    setGratitude,
    setHappyMoment,
    setStrokes,
    clearEntryStrokes,
    importEntries,
    clearAllEntries,
    getLocalGuestEntryCount,
    syncLocalGuestToCloud,
  } = useJournalStore(user, authReady);

  const [canHandwriteViewport, setCanHandwriteViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia(HANDWRITE_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    const mq = window.matchMedia(HANDWRITE_MEDIA_QUERY);
    const update = () => setCanHandwriteViewport(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const [activeView, setActiveView] = useState<AppView>('daily');
  const [activeDateKey, setActiveDateKey] = useState<string>(() => getTodayDateKey());
  const [calendarSelectedDateKey, setCalendarSelectedDateKey] =
    useState<string>(() => getTodayDateKey());
  const [inputMode, setInputMode] = useState<InputMode>('type');
  const [pencilTool, setPencilTool] = useState<PencilTool>('pen');
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  useEffect(() => {
    if (!canHandwriteViewport && inputMode === 'pencil') {
      setInputMode('type');
    }
  }, [canHandwriteViewport, inputMode]);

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

  const effectiveInputMode: InputMode = canHandwriteViewport ? inputMode : 'type';
  const activeEntry = getEntry(activeDateKey);

  const handleOpenDayInJournal = (dateKey: string) => {
    setActiveDateKey(dateKey);
    setActiveView('daily');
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
        inputMode={effectiveInputMode}
        onChangeInputMode={setInputMode}
        canHandwrite={canHandwriteViewport}
        themeMode={themeMode}
        onChangeThemeMode={setThemeMode}
        onOpenBackup={() => setIsBackupOpen(true)}
        onOpenGuide={() => setIsGuideOpen(true)}
        user={user}
        syncStatus={syncStatus}
        onSignIn={() => void signInWithGoogle()}
      />

      <main className="flex-1 max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1680px] w-full mx-auto flex flex-col gap-gutter-md px-gutter-sm sm:px-gutter-md py-gutter-md lg:px-gutter-lg lg:py-gutter-md">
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
            inputMode={effectiveInputMode}
            canHandwrite={canHandwriteViewport}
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
            onChangeMedLabel={(slot, label) =>
              setMedLabel(activeDateKey, slot, label)
            }
            onChangeNotes={(notes) => setNotes(activeDateKey, notes)}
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
      </main>

      <OfflineIndicator />

      <DataBackupModal
        open={isBackupOpen}
        store={store}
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
      />

      <GuideModal
        open={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />
    </div>
  );
}
