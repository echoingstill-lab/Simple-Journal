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
  formatSlashDate,
  getMonthLabel,
  getMonthMatrix,
  getWeekdayShort,
  parseDateKey,
  TODAY_DATE_KEY,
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

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const jumpToToday = () => {
    const today = parseDateKey(TODAY_DATE_KEY);
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    onSelectDateKey(TODAY_DATE_KEY);
  };

  const selectedEntry = entries[selectedDateKey];
  const selectedMeaningful = isEntryMeaningful(selectedEntry);
  const selectedIsToday = selectedDateKey === TODAY_DATE_KEY;
  const selectedMedsCount = selectedEntry
    ? (['am', 'noon', 'pm'] as const).filter(
        (s) => selectedEntry.meals[s].medTaken
      ).length
    : 0;

  const formattedMealLines = selectedEntry
    ? (['am', 'noon', 'pm'] as const).map((slot) => {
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

  return (
    <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start">
      {/* Left 7 cols: Monthly Calendar Grid */}
      <section className="md:col-span-7 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-sm md:gap-gutter-md">
        {/* Month Header + Controls */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
          <div className="flex items-baseline gap-gutter-md min-w-0">
            <h1 className="font-display text-display-lg-mobile lg:text-display-lg italic text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
              {getMonthLabel(viewYear, viewMonth)}
            </h1>
            <span className="hidden lg:inline font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
              {monthEntryCount} {monthEntryCount === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          <div className="flex items-center gap-gutter-xs shrink-0">
            <button
              type="button"
              onClick={jumpToToday}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm md:px-gutter-md py-1 md:py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary transition-colors duration-state-change whitespace-nowrap"
            >
              <CalendarCheck2 className="hidden md:inline-block w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-label text-label-sm">Today</span>
            </button>

            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="inline-flex items-center justify-center w-8 h-8 md:w-9 md:h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors"
            >
              <ChevronLeft className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="inline-flex items-center justify-center w-8 h-8 md:w-9 md:h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors"
            >
              <ChevronRight className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1 md:gap-gutter-xs text-center">
          {WEEKDAYS_LONG_HEADER.map((w, idx) => (
            <span
              key={w}
              className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-xs"
            >
              <span className="hidden md:inline">{w}</span>
              <span className="md:hidden">{WEEKDAYS_MOBILE_HEADER[idx]}</span>
            </span>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-gutter-xs md:gap-gutter-sm">
          {cells.map((dateKey, idx) => {
            if (!dateKey) {
              return <div key={`empty-${idx}`} />;
            }

            const dayNumber = parseDateKey(dateKey).getDate();
            const entry = entries[dateKey];
            const hasEntry = isEntryMeaningful(entry);
            const hasPencil = hasHandwriting(entry);
            const isSelected = dateKey === selectedDateKey;
            const isToday = dateKey === TODAY_DATE_KEY;

            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => onSelectDateKey(dateKey)}
                aria-current={isToday ? 'date' : undefined}
                className={`h-11 md:h-12 lg:h-14 xl:h-16 rounded-md md:p-1.5 lg:p-2 border flex flex-col items-center justify-center md:items-start md:justify-between gap-1 transition-colors ${
                  isSelected
                    ? isToday
                      ? 'border-transparent bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary ring-2 ring-offset-2 ring-light-tertiary dark:ring-dark-tertiary ring-offset-light-surface-container-lowest dark:ring-offset-dark-surface-container'
                      : 'border-transparent bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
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
                  className="h-2 flex items-center justify-center md:justify-start gap-1"
                  aria-hidden="true"
                >
                  {hasEntry && (
                    <span
                      className={`w-1.5 h-1.5 md:w-2 md:h-2 rounded-full ${
                        isSelected
                          ? 'bg-light-on-primary dark:bg-dark-on-primary'
                          : 'bg-light-secondary dark:bg-dark-secondary'
                      }`}
                    />
                  )}
                  {hasEntry && hasPencil && (
                    <span
                      className={`hidden md:inline-block w-2 h-2 rounded-full ${
                        isSelected
                          ? 'bg-light-primary-container dark:bg-dark-primary-container'
                          : 'bg-light-primary dark:bg-dark-primary'
                      }`}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Legend (Desktop / iPad) */}
        <div className="hidden md:flex flex-wrap items-center gap-gutter-lg pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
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
            <span className="w-2 h-2 rounded-full bg-light-secondary dark:bg-dark-secondary" />
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Journal Entry
            </span>
          </div>
          <div className="flex items-center gap-gutter-xs">
            <span className="w-2 h-2 rounded-full bg-light-primary dark:bg-dark-primary" />
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Handwritten
            </span>
          </div>
        </div>
      </section>

      {/* Right 5 cols: Selected Day Detail Preview */}
      <aside className="md:col-span-5 min-w-0 flex flex-col">
        <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md min-w-0">
          <div className="flex flex-col gap-gutter-md min-w-0">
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
                  MEDS {selectedMedsCount}/3
                </span>
              </div>

              <button
                type="button"
                onClick={() => onOpenDayInJournal(selectedDateKey)}
                className="inline-flex items-center gap-1.5 px-gutter-sm py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90 transition-opacity duration-state-change whitespace-nowrap shrink-0"
              >
                <SquarePen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="font-label text-label-sm">Open Day</span>
              </button>
            </header>

            {/* Mobile compact preview */}
            <p className="md:hidden font-body text-body-md text-balance break-words text-light-on-surface dark:text-dark-on-surface">
              {selectedMeaningful && selectedEntry?.notes.trim()
                ? selectedEntry.notes
                : selectedMeaningful && selectedEntry?.happyMoment.trim()
                  ? selectedEntry.happyMoment
                  : 'No journal entry for this day yet. Tap below to start writing.'}
            </p>

            {/* Desktop / iPad expanded preview */}
            <div className="hidden md:flex flex-col gap-gutter-md min-w-0">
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
                        className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-body text-body-md break-words"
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
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  What I Did Today
                </span>
                <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface leading-relaxed whitespace-pre-line break-words">
                  {selectedMeaningful && selectedEntry?.notes.trim()
                    ? selectedEntry.notes
                    : 'No journal entry for this day yet. Tap below to start writing or sketching.'}
                </p>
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
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  One Happy Moment
                </span>
                <p className="font-body text-body-md text-pretty break-words text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {selectedMeaningful && selectedEntry?.happyMoment.trim()
                    ? selectedEntry.happyMoment
                    : "Waiting for today's highlight..."}
                </p>
              </div>
            </div>
          </div>
        </article>
      </aside>
    </div>
  );
};
