import { useEffect, useState } from 'react';
import { CalendarView } from './components/CalendarView';
import { DailyJournalView } from './components/DailyJournalView';
import { DataBackupModal } from './components/DataBackupModal';
import { GuideModal } from './components/GuideModal';
import { Header } from './components/Header';
import { useJournalStore } from './hooks/useJournalStore';
import { useTheme } from './hooks/useTheme';
import { AppView, InputMode, PencilTool } from './types/journal';
import { getTodayDateKey } from './utils/dateUtils';

const TABLET_MEDIA_QUERY = '(min-width: 768px) and (max-width: 1279px)';

export default function App() {
  const { themeMode, setThemeMode } = useTheme();
  const {
    store,
    getEntry,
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
  } = useJournalStore();

  const [isTabletViewport, setIsTabletViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia(TABLET_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    const mq = window.matchMedia(TABLET_MEDIA_QUERY);
    const update = () => setIsTabletViewport(mq.matches);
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
    if (!isTabletViewport && inputMode === 'pencil') {
      setInputMode('type');
    }
  }, [isTabletViewport, inputMode]);

  const effectiveInputMode: InputMode = isTabletViewport ? inputMode : 'type';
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
        canHandwrite={isTabletViewport}
        themeMode={themeMode}
        onChangeThemeMode={setThemeMode}
        onOpenBackup={() => setIsBackupOpen(true)}
        onOpenGuide={() => setIsGuideOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto flex flex-col gap-gutter-md px-gutter-md py-gutter-md md:px-gutter-lg md:py-gutter-md">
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
            canHandwrite={isTabletViewport}
            pencilTool={pencilTool}
            onChangePencilTool={setPencilTool}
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

      <DataBackupModal
        open={isBackupOpen}
        store={store}
        onClose={() => setIsBackupOpen(false)}
        onImportEntries={importEntries}
      />

      <GuideModal
        open={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />
    </div>
  );
}
