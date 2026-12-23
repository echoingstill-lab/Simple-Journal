import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  SquarePen,
} from 'lucide-react';
import { DailyJournalEntry } from '../types/journal';
import { hasHandwriting, isEntryMeaningful } from '../hooks/useJournalStore';
import {
  supportsTodoSections,
  formatSlashDate,
  getMonthLabel,
  getMonthMatrix,
  getTodayDateKey,
  getWeekdayShort,
  parseDateKey,
} from '../utils/dateUtils';

interface CalendarViewProps {
  selectedDateKey: string;
  entries: Record<string, DailyJournalEntry>;
  onSelectDateKey: (dateKey: string) => void;
  onOpenDayInJournal: (dateKey: string) => void;
}

const WEEKDAYS_LONG_HEADER = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const WEEKDAYS_MOBILE_HEADER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  selectedDateKey,
  entries,
  onSelectDateKey,
  onOpenDayInJournal,
}) => {
  const initialDate = parseDateKey(selectedDateKey);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const cells = useMemo(
    () => getMonthMatrix(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthEntryCount = useMemo(() => {
    let count = 0;
    for (const c of cells) {
      if (c && isEntryMeaningful(entries[c])) {
        count++;
      }
    }
    return count;
  }, [cells, entries]);

  const todayDateKey = getTodayDateKey();

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const jumpToToday = () => {
    const today = parseDateKey(todayDateKey);
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    onSelectDateKey(todayDateKey);
  };

  const selectedEntry = entries[selectedDateKey];
  const selectedMeaningful = isEntryMeaningful(selectedEntry);
  const selectedIsToday = selectedDateKey === todayDateKey;
  const selectedMedsCount = selectedEntry
    ? (['am', 'noon', 'pm', 'bedtime'] as const).filter(
        (s) => selectedEntry.meals[s].medTaken
      ).length
    : 0;

  const formattedMealLines = selectedEntry
    ? (['am', 'noon', 'pm', 'bedtime'] as const).map((slot) => {
        const label = slot.toUpperCase();
        const m = selectedEntry.meals[slot];
        if (!m.text.trim() && !m.source) {
          return `${label} · Not logged yet`;
        }
        const parts = [label];
        if (m.source) parts.push(m.source);
        if (m.text.trim()) parts.push(m.text.trim());
        return parts.join(' · ');
      })
    : [];

  const nonEmptyGratitude = selectedEntry
    ? selectedEntry.gratitude
        .map((g, i) => ({
          num: String(i + 1).padStart(2, '0'),
          text: g.trim(),
        }))
        .filter((x) => x.text.length > 0)
    : [];

  const completedTodoSections = (selectedEntry?.todos ?? []).map((section) => ({
    id: section.id,
    title: supportsTodoSections(selectedDateKey) ? section.title : '',
    items: section.items.flatMap((item) => [
      ...(item.done && item.text.trim() ? [{ id: item.id, text: item.text, child: false }] : []),
      ...(item.subtasks ?? []).filter((subtask) => subtask.done && subtask.text.trim())
        .map((subtask) => ({ id: `${item.id}:${subtask.id}`, text: subtask.text, child: item.done && Boolean(item.text.trim()) })),
    ]),
  })).filter((section) => section.items.length > 0);

  const selectedNotesStrokesCount = selectedEntry?.strokes.notes.length ?? 0;
  const selectedHighlightStrokesCount = selectedEntry?.strokes.highlight.length ?? 0;
  const tactileMotion =
    'transition-[transform,background-color,color,border-color,opacity,box-shadow] duration-state-change ease-state-change active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60';

  return (
    <div className="flex-1 grid grid-cols-1 md:grid-cols-12 content-start gap-gutter-md lg:gap-gutter-lg items-start">
      {/* Left 7 cols: Monthly Calendar Grid (side-by-side on tablet portrait/landscape & desktop) */}
      <section className="md:col-span-7 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-sm md:gap-gutter-md">
        {/* Month Header + Controls */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-xs sm:gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
          <div className="flex items-baseline gap-gutter-sm lg:gap-gutter-md min-w-0">
            <h1 className="font-display text-[24px] leading-tight md:text-[26px] xl:text-display-lg italic text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
              {getMonthLabel(viewYear, viewMonth)}
            </h1>
            <span className="hidden xl:inline font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
              {monthEntryCount} {monthEntryCount === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          <div className="flex items-center gap-gutter-xs shrink-0">
            <button
              type="button"
              onClick={jumpToToday}
              className={`inline-flex items-center gap-gutter-xs px-2.5 lg:px-gutter-md py-1 lg:py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary ${tactileMotion} whitespace-nowrap`}
            >
              <CalendarCheck2 className="hidden lg:inline-block w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-label text-label-sm">Today</span>
            </button>

            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className={`inline-flex items-center justify-center w-8 h-8 lg:w-9 lg:h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high hover:border-light-primary dark:hover:border-dark-primary ${tactileMotion}`}
            >
              <ChevronLeft className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className={`inline-flex items-center justify-center w-8 h-8 lg:w-9 lg:h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high hover:border-light-primary dark:hover:border-dark-primary ${tactileMotion}`}
            >
              <ChevronRight className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Cohesive Calendar Body: Weekday Headers tightly paired with Grid */}
        <div className="flex flex-col gap-1.5">
          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 md:gap-1.5 lg:gap-gutter-sm text-center">
            {WEEKDAYS_LONG_HEADER.map((w, idx) => (
              <span
                key={w}
                className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant py-1"
              >
                <span className="hidden md:inline">{w}</span>
                <span className="md:hidden">{WEEKDAYS_MOBILE_HEADER[idx]}</span>
              </span>
            ))}
          </div>

          {/* Calendar Grid — proportional width-driven cells */}
          <div className="grid grid-cols-7 gap-1 md:gap-1.5 lg:gap-gutter-sm">
            {cells.map((dateKey, idx) => {
              if (!dateKey) {
                return <div key={`empty-${idx}`} />;
              }

              const dayNumber = parseDateKey(dateKey).getDate();
              const entry = entries[dateKey];
              const hasEntry = isEntryMeaningful(entry);
              const hasPencil = hasHandwriting(entry);
              const isSelected = dateKey === selectedDateKey;
              const isToday = dateKey === todayDateKey;

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => { if (hasEntry) onSelectDateKey(dateKey); else onOpenDayInJournal(dateKey); }}
                  aria-current={isToday ? 'date' : undefined}
                  className={`w-full min-h-[44px] aspect-square lg:aspect-[6/5] rounded-md p-1 md:p-1.5 lg:p-2 border flex flex-col items-center justify-center md:items-start md:justify-between gap-1 transition-[transform,background-color,color,border-color,box-shadow] duration-state-change ease-state-change active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60 ${
                    isSelected
                      ? isToday
                        ? 'border-transparent bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary ring-2 ring-offset-2 ring-light-tertiary dark:ring-dark-tertiary ring-offset-light-surface-container-lowest dark:ring-offset-dark-surface-container shadow-xs'
                        : 'border-transparent bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-xs'
                      : isToday
                        ? 'border-light-tertiary dark:border-dark-tertiary ring-1 ring-inset ring-light-tertiary dark:ring-dark-tertiary bg-light-tertiary-container/20 dark:bg-dark-tertiary-container/15 hover:border-light-primary dark:hover:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                        : 'border-transparent md:border-light-outline-variant md:dark:border-dark-outline-variant md:bg-light-surface-container-lowest md:dark:bg-dark-surface-container hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high md:hover:border-light-primary md:dark:hover:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                  }`}
                >
                  <span
                    className={`font-mono text-mono-sm md:text-mono-md leading-none tabular-nums ${
                      isToday && !isSelected
                        ? 'font-semibold text-light-tertiary dark:text-dark-tertiary'
                        : ''
                    }`}
                  >
                    {dayNumber}
                  </span>

                  <div
                    className="h-2.5 flex items-center justify-center md:justify-start gap-1.5"
                    aria-hidden="true"
                  >
                    {hasEntry && (
                      <span
                        className={`w-2 h-2 lg:w-2.5 lg:h-2.5 rounded-full transition-colors duration-state-change ${
                          isSelected
                            ? 'bg-[#86EFAC] dark:bg-[#15803D]'
                            : 'bg-[#3D8B37] dark:bg-[#5EE05A]'
                        }`}
                      />
                    )}
                    {hasEntry && hasPencil && (
                      <span
                        className={`w-2 h-2 lg:w-2.5 lg:h-2.5 rounded-full transition-colors duration-state-change ${
                          isSelected
                            ? 'bg-[#38E8FF] dark:bg-[#0E7490]'
                            : 'bg-[#0891B2] dark:bg-[#22D3EE]'
                        }`}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-gutter-md lg:gap-x-gutter-lg gap-y-1.5 pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
          <div className="flex items-center gap-gutter-xs">
            <span className="w-3 h-3 rounded-sm border-2 border-light-tertiary dark:border-dark-tertiary bg-light-tertiary-container/20 dark:bg-dark-tertiary-container/15" />
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Today
            </span>
          </div>
          <div className="flex items-center gap-gutter-xs">
            <span className="w-3 h-3 rounded-sm bg-light-primary dark:bg-dark-primary" />
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Selected
            </span>
          </div>
          <div className="flex items-center gap-gutter-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-[#3D8B37] dark:bg-[#5EE05A]" />
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Journal Entry
            </span>
          </div>
          <div className="flex items-center gap-gutter-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0891B2] dark:bg-[#22D3EE]" />
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Handwritten
            </span>
          </div>
        </div>
      </section>

      {/* Right 5 cols: Selected Day Detail Preview */}
      <aside className="md:col-span-5 min-w-0 flex flex-col">
        <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md min-w-0">
          <header className="flex flex-wrap items-center justify-between gap-gutter-xs border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs md:pb-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-xs min-w-0">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums whitespace-nowrap">
                {formatSlashDate(selectedDateKey)} ·{' '}
                {getWeekdayShort(selectedDateKey)}
              </h2>
              {selectedIsToday && (
                <span className="px-2 py-0.5 rounded-full bg-light-tertiary-container dark:bg-dark-tertiary-container text-light-on-tertiary-container dark:text-dark-on-tertiary-container font-label text-label-sm whitespace-nowrap shrink-0">
                  Today
                </span>
              )}
              <span className="font-mono text-mono-sm tabular-nums text-light-secondary dark:text-dark-secondary whitespace-nowrap shrink-0">
                MEDS {selectedMedsCount}/4
              </span>
            </div>

            <button
              type="button"
              onClick={() => onOpenDayInJournal(selectedDateKey)}
              className={`inline-flex items-center gap-1.5 px-gutter-sm py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90 ${tactileMotion} whitespace-nowrap shrink-0`}
            >
              <SquarePen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-label text-label-sm">Open Day</span>
            </button>
          </header>

          {/* Day Detail Preview */}
          <div className="flex flex-col gap-gutter-md min-w-0">
            {/* MEALS Summary */}
            <div className="flex flex-col gap-gutter-xs min-w-0">
              <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                MEALS
              </span>
              <div className="flex flex-col gap-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface min-w-0">
                {selectedMeaningful ? (
                  formattedMealLines.map((line, i) => (
                    <div
                      key={i}
                      className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant font-body text-body-md break-words [overflow-wrap:anywhere]"
                    >
                      {line}
                    </div>
                  ))
                ) : (
                  <div className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No meals logged
                  </div>
                )}
              </div>
            </div>

            {/* What I Did Today */}
            <div className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  What I Did Today
                </span>
                {selectedNotesStrokesCount > 0 && (
                  <span className="font-mono text-mono-sm text-[#0E7490] dark:text-[#22D3EE]">
                    Pencil sketch ({selectedNotesStrokesCount})
                  </span>
                )}
              </div>
              {completedTodoSections.map((section) => (
                <div key={section.id} className="flex flex-col gap-1 min-w-0">
                  {section.title.trim() && <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{section.title}</span>}
                  <ul className="flex flex-col gap-1 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {section.items.map((item) => <li key={item.id} className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${item.child ? 'pl-4' : ''}`}>✓ {item.text}</li>)}
                  </ul>
                </div>
              ))}
              {(Boolean(selectedEntry?.notes.trim()) || selectedNotesStrokesCount > 0 || completedTodoSections.length === 0) && <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed whitespace-pre-line break-words">
                {selectedMeaningful && selectedEntry?.notes.trim()
                  ? selectedEntry.notes
                  : selectedNotesStrokesCount > 0
                    ? 'Handwritten notes saved on dot-grid paper. Tap Open Day to view.'
                    : 'No journal entry for this day yet. Tap Open Day to start writing or sketching.'}
              </p>}
            </div>

            {/* Gratitude Journal */}
            <div className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant min-w-0">
              <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Gratitude Journal
              </span>
              <ul className="flex flex-col gap-1 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant break-words">
                {nonEmptyGratitude.length > 0 ? (
                  nonEmptyGratitude.map((g) => (
                    <li key={g.num}>
                      {g.num} {g.text}
                    </li>
                  ))
                ) : (
                  <li>No gratitude entries yet</li>
                )}
              </ul>
            </div>

            {/* One Happy Moment */}
            <div className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  One Happy Moment
                </span>
                {selectedHighlightStrokesCount > 0 && (
                  <span className="font-mono text-mono-sm text-[#0E7490] dark:text-[#22D3EE]">
                    Pencil sketch ({selectedHighlightStrokesCount})
                  </span>
                )}
              </div>
              <p className="font-body text-body-md text-pretty break-words text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {selectedMeaningful && selectedEntry?.happyMoment.trim()
                  ? selectedEntry.happyMoment
                  : selectedHighlightStrokesCount > 0
                    ? 'Handwritten highlight sketch saved. Tap Open Day to view.'
                    : "Waiting for today's highlight..."}
              </p>
            </div>
          </div>
        </article>
      </aside>
    </div>
  );
};
