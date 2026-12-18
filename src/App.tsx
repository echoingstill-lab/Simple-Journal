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

// Keep landscape phones in typing mode, even when wider than 768px.
const HANDWRITING_LAYOUT = '(min-width: 768px) and (min-height: 500px)';

export default function App() {
  const { themeMode, setThemeMode } = useTheme();
  const { user, authReady, authBusy, authError, signInWithGoogle, signOutUser } =
    useAuth();
  const {
    store,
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
    setGratitude,
    setHappyMoment,
    setStrokes,
    clearEntryStrokes,
    importEntries,
    clearAllEntries,
    getLocalGuestEntryCount,
    syncLocalGuestToCloud,
  } = useJournalStore(user, authReady);

  const [activeView, setActiveView] = useState<AppView>('daily');
  const [activeDateKey, setActiveDateKey] = useState<string>(() => getTodayDateKey());
  const [calendarSelectedDateKey, setCalendarSelectedDateKey] =
    useState<string>(() => getTodayDateKey());
  const [inputMode, setInputMode] = useState<InputMode>('type');
  const [pencilTool, setPencilTool] = useState<PencilTool>('pen');
  const [isBackupOpen, setIsBackupOpen] = useState(false);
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

      <main className="flex-1 max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1680px] w-full mx-auto flex flex-col gap-gutter-md px-gutter-sm sm:px-gutter-md py-gutter-md lg:px-gutter-lg lg:py-gutter-md">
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
        </div>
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
