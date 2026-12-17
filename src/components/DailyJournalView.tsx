import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CalendarCheck2,
  Check,
  Eraser,
  Highlighter,
  Pen,
  PenTool,
  Trash2,
} from 'lucide-react';
import {
  DailyJournalEntry,
  InputMode,
  MealSlotKey,
  MealSource,
  PencilTool,
  Stroke,
} from '../types/journal';
import {
  formatSlashDate,
  getTodayDateKey,
  getWeekdayFull,
  getWeekdayShort,
} from '../utils/dateUtils';
import { AutoResizeTextarea } from './AutoResizeTextarea';
import { HandwritingCanvas } from './HandwritingCanvas';

interface DailyJournalViewProps {
  dateKey: string;
  entry: DailyJournalEntry;
  inputMode: InputMode;
  canHandwrite: boolean;
  pencilTool: PencilTool;
  onChangePencilTool: (tool: PencilTool) => void;
  onJumpToday: () => void;
  onOpenCalendar: () => void;
  onToggleMealSource: (
    slot: MealSlotKey,
    source: Exclude<MealSource, null>
  ) => void;
  onChangeMealText: (slot: MealSlotKey, text: string) => void;
  onToggleMedTaken: (slot: MealSlotKey) => void;
  onChangeMedLabel: (slot: MealSlotKey, label: string) => void;
  onChangeNotes: (notes: string) => void;
  onChangeGratitude: (index: number, value: string) => void;
  onChangeHappyMoment: (happyMoment: string) => void;
  onChangeStrokes: (target: 'notes' | 'highlight', strokes: Stroke[]) => void;
  onClearCanvases: () => void;
}

const MEAL_ROWS: {
  key: MealSlotKey;
  label: string;
  placeholder: string;
  ariaLabel: string;
}[] = [
  { key: 'am', label: 'AM', placeholder: 'Required · Log breakfast...', ariaLabel: 'Breakfast' },
  { key: 'noon', label: 'NOON', placeholder: 'Required · Log lunch...', ariaLabel: 'Lunch' },
  { key: 'pm', label: 'PM', placeholder: 'Required · Log dinner...', ariaLabel: 'Dinner' },
];

const MEAL_SOURCES: Exclude<MealSource, null>[] = ['Home', 'Takeout', 'Out'];

export const DailyJournalView: React.FC<DailyJournalViewProps> = ({
  dateKey,
  entry,
  inputMode,
  canHandwrite,
  pencilTool,
  onChangePencilTool,
  onJumpToday,
  onOpenCalendar,
  onToggleMealSource,
  onChangeMealText,
  onToggleMedTaken,
  onChangeMedLabel,
  onChangeNotes,
  onChangeGratitude,
  onChangeHappyMoment,
  onChangeStrokes,
  onClearCanvases,
}) => {
  const [editingMedSlot, setEditingMedSlot] = useState<MealSlotKey | null>(null);
  const [editingMedValue, setEditingMedValue] = useState('');

  useEffect(() => {
    setEditingMedSlot(null);
  }, [dateKey]);

  const startEditingMed = (slot: MealSlotKey, currentLabel: string) => {
    setEditingMedSlot(slot);
    setEditingMedValue(currentLabel);
  };

  const commitEditingMed = (slot: MealSlotKey, fallbackLabel: string) => {
    const trimmed = editingMedValue.trim();
    onChangeMedLabel(slot, trimmed || fallbackLabel);
    setEditingMedSlot(null);
  };

  const isPencil = canHandwrite && inputMode === 'pencil';
  const slashDate = formatSlashDate(dateKey);
  const weekdayFull = getWeekdayFull(dateKey);
  const weekdayShort = getWeekdayShort(dateKey);
  const isToday = dateKey === getTodayDateKey();

  return (
    <>
      {/* Date Quick Bar — Desktop / iPad */}
      <div className="hidden md:flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <div className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-gutter-sm whitespace-nowrap">
            <span className="font-mono text-mono-md tabular-nums text-light-on-surface dark:text-dark-on-surface">
              {slashDate}
            </span>
            <span className="text-light-outline-variant dark:text-dark-outline-variant">
              |
            </span>
            <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {weekdayFull}
            </span>
          </div>

          <span
            className={`px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${
              isToday
                ? 'bg-light-tertiary-container dark:bg-dark-tertiary-container text-light-on-tertiary-container dark:text-dark-on-tertiary-container'
                : 'bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            {isToday ? 'Today' : 'Past Entry'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          {isPencil && (
            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container whitespace-nowrap">
              <PenTool className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-label text-label-sm">
                Apple Pencil Active
              </span>
            </span>
          )}

          {!isToday && (
            <button
              type="button"
              onClick={onJumpToday}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 px-gutter-sm py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90 transition-opacity duration-state-change whitespace-nowrap"
            >
              <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-label text-label-sm">Back to Today</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCalendar}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 px-gutter-sm py-1 rounded-full bg-light-secondary-container/75 dark:bg-dark-secondary-container/75 text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-secondary/25 dark:border-dark-secondary/25 hover:bg-light-secondary-container dark:hover:bg-dark-secondary-container transition-colors duration-state-change whitespace-nowrap"
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-label text-label-sm">Pick Past Date</span>
          </button>
        </div>
      </div>

      {/* Date Bar — Mobile */}
      <div className="flex md:hidden items-center justify-between gap-gutter-xs">
        <div className="flex items-center gap-gutter-xs min-w-0">
          <span className="font-mono text-mono-md tabular-nums text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
            {slashDate}
          </span>
          <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
            {weekdayShort}
          </span>
          {isToday && (
            <span className="px-1.5 py-0.5 rounded-full bg-light-tertiary-container dark:bg-dark-tertiary-container text-light-on-tertiary-container dark:text-dark-on-tertiary-container font-label text-[10px] uppercase whitespace-nowrap">
              Today
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isToday && (
            <button
              type="button"
              onClick={onJumpToday}
              className="px-2 py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap"
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCalendar}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm whitespace-nowrap"
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Past</span>
          </button>
        </div>
      </div>

      {/* Combined Two-Column Daily Journal Spread (Landscape / Desktop) & Stacked Sheet (Mobile) */}
      <section className="flex-1 flex flex-col">
        <article className="flex-1 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md md:p-gutter-lg grid grid-cols-1 md:grid-cols-12 gap-gutter-lg items-stretch">
          {/* Left Column (6 cols): DATE, WEEKDAY, MEALS & MEDS + * What I Did Today */}
          <div className="md:col-span-6 min-w-0 flex flex-col gap-gutter-lg">
            {/* DATE / WEEKDAY Header (Desktop / iPad Spread) */}
            <header className="hidden md:flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-xs">
              <div className="flex items-baseline gap-gutter-sm min-w-0">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                  DATE
                </span>
                <input
                  type="text"
                  readOnly
                  value={slashDate}
                  aria-label="Date"
                  className="w-32 lg:w-36 min-w-0 bg-transparent border-0 border-b border-light-outline-variant dark:border-dark-outline-variant px-0 py-0 font-mono text-mono-md tabular-nums text-light-on-surface dark:text-dark-on-surface focus:ring-0"
                />
              </div>
              <div className="flex items-baseline gap-gutter-sm min-w-0">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                  WEEKDAY
                </span>
                <input
                  type="text"
                  readOnly
                  value={weekdayFull}
                  aria-label="Weekday"
                  className="w-24 lg:w-28 min-w-0 text-right bg-transparent border-0 border-b border-light-outline-variant dark:border-dark-outline-variant px-0 py-0 font-mono text-mono-sm uppercase text-light-on-surface dark:text-dark-on-surface focus:ring-0"
                />
              </div>
            </header>

            {/* MEALS & MEDS Table */}
            <div className="flex-1 border-t border-b border-light-outline dark:border-dark-outline flex flex-col justify-between">
              {/* Table Header */}
              <div className="grid grid-cols-12 border-b border-light-outline-variant dark:border-dark-outline-variant py-gutter-xs">
                <div className="col-span-2" />
                <div className="col-span-7 pl-gutter-sm border-l border-light-outline-variant dark:border-dark-outline-variant flex items-baseline gap-1.5 min-w-0">
                  <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    MEALS
                  </span>
                  <span className="hidden sm:inline font-body text-[11px] text-light-tertiary dark:text-dark-tertiary truncate">
                    * Required
                  </span>
                </div>
                <div className="col-span-3 pl-gutter-xs md:pl-gutter-sm border-l border-light-outline-variant dark:border-dark-outline-variant flex items-baseline gap-1 min-w-0">
                  <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                    MEDS
                  </span>
                  <span className="hidden lg:inline font-body text-[11px] text-light-outline dark:text-dark-outline truncate">
                    Synced
                  </span>
                </div>
              </div>

              {MEAL_ROWS.map((row, idx) => {
                const slot = entry.meals[row.key];
                const isLast = idx === MEAL_ROWS.length - 1;
                return (
                  <div
                    key={row.key}
                    className={`flex-1 grid grid-cols-12 ${
                      !isLast
                        ? 'border-b border-light-outline-variant dark:border-dark-outline-variant'
                        : ''
                    } py-gutter-sm md:py-gutter-md items-start md:items-center`}
                  >
                    <div className="col-span-2 pt-1 md:pt-0 pr-1 min-w-0">
                      <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                        {row.label}
                      </span>
                    </div>

                    <div className="col-span-7 pl-gutter-sm pr-gutter-xs border-l border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs md:gap-gutter-sm min-w-0">
                      <div className="flex flex-wrap items-center gap-1 md:gap-gutter-xs">
                        {MEAL_SOURCES.map((src) => {
                          const active = slot.source === src;
                          return (
                            <button
                              key={src}
                              type="button"
                              onClick={() => onToggleMealSource(row.key, src)}
                              className={`px-2 md:px-gutter-sm py-0.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm transition-colors whitespace-nowrap shrink-0 ${
                                active
                                  ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                              }`}
                            >
                              {src}
                            </button>
                          );
                        })}
                      </div>

                      <AutoResizeTextarea
                        value={slot.text}
                        onChange={(e) => onChangeMealText(row.key, e.target.value)}
                        aria-label={row.ariaLabel}
                        placeholder={row.placeholder}
                        className="w-full bg-transparent border-0 p-0 font-body text-body-md md:text-body-lg text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline focus:ring-0 break-words"
                      />
                    </div>

                    <div className="col-span-3 pl-gutter-xs md:pl-gutter-sm border-l border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-1 pt-1 md:pt-0 min-w-0">
                      {editingMedSlot === row.key ? (
                        <input
                          type="text"
                          value={editingMedValue}
                          autoFocus
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => setEditingMedValue(e.target.value)}
                          onBlur={() => commitEditingMed(row.key, slot.medLabel)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              commitEditingMed(row.key, slot.medLabel);
                            } else if (e.key === 'Escape') {
                              setEditingMedSlot(null);
                            }
                          }}
                          aria-label={`Edit ${row.label} medication name`}
                          className="w-full min-w-0 bg-transparent border-0 border-b border-light-primary dark:border-dark-primary px-0 py-0 font-body text-xs lg:text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-0"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEditingMed(row.key, slot.medLabel)}
                          title="Click to edit medication name"
                          className="min-w-0 text-left font-body text-xs lg:text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface underline decoration-dotted decoration-light-outline-variant dark:decoration-dark-outline-variant underline-offset-4 truncate transition-colors"
                        >
                          {slot.medLabel}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleMedTaken(row.key)}
                        aria-pressed={slot.medTaken}
                        aria-label={`${row.label} Meds (${slot.medLabel})`}
                        className={`w-5 h-5 rounded-full border border-light-outline dark:border-dark-outline flex items-center justify-center transition-colors shrink-0 ${
                          slot.medTaken
                            ? 'bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary'
                            : 'text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* * What I Did Today */}
            <div className="flex flex-col gap-gutter-xs min-w-0">
              <div className="flex items-baseline justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-headline-md italic text-light-on-surface dark:text-dark-on-surface">
                  * What I Did Today
                </h2>
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                  NOTES
                </span>
              </div>
              <div className="relative min-h-[220px] md:min-h-[390px] paper-dot-grid rounded-md p-gutter-xs md:p-gutter-sm flex flex-col">
                <AutoResizeTextarea
                  minHeightPx={204}
                  value={entry.notes}
                  onChange={(e) => onChangeNotes(e.target.value)}
                  aria-label="What I Did Today"
                  placeholder={
                    canHandwrite
                      ? 'Type what you did today, or switch to Pencil in the top bar to handwrite...'
                      : 'Type what you did today...'
                  }
                  className="w-full flex-1 md:min-h-[374px] bg-transparent border-0 p-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline focus:ring-0 leading-relaxed"
                />
                <HandwritingCanvas
                  active={isPencil}
                  tool={pencilTool}
                  strokes={entry.strokes.notes}
                  onChangeStrokes={(s) => onChangeStrokes('notes', s)}
                  ariaLabel="Handwriting layer for What I Did Today"
                />
              </div>
            </div>
          </div>

          {/* Right Column (6 cols): * Gratitude Journal 01-05 + * One Happy Moment */}
          <div className="md:col-span-6 min-w-0 flex flex-col gap-gutter-lg md:border-l md:border-light-outline-variant md:dark:border-dark-outline-variant md:pl-gutter-lg">
            {/* * Gratitude Journal (01-05) */}
            <div className="flex-1 flex flex-col gap-gutter-sm min-w-0">
              <div className="flex items-baseline justify-between gap-gutter-sm md:border-b md:border-light-outline-variant md:dark:border-dark-outline-variant md:pb-gutter-xs">
                <h2 className="font-headline text-headline-md italic text-light-on-surface dark:text-dark-on-surface">
                  * Gratitude Journal
                </h2>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                  01-05
                </span>
              </div>

              <div className="flex-1 flex flex-col gap-gutter-md md:gap-gutter-sm md:justify-between pt-gutter-xs">
                {entry.gratitude.map((val, idx) => {
                  const num = String(idx + 1).padStart(2, '0');
                  const ordinalLabel =
                    idx === 3
                      ? "Add a 4th thing you're grateful for..."
                      : idx === 4
                        ? "Add a 5th thing you're grateful for..."
                        : `Add gratitude ${num}...`;
                  return (
                    <div
                      key={num}
                      className="flex items-start gap-gutter-sm md:gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs md:pb-gutter-sm min-w-0"
                    >
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums pt-[3px] md:pt-[5px] shrink-0">
                        {num}
                      </span>
                      <AutoResizeTextarea
                        value={val}
                        onChange={(e) => onChangeGratitude(idx, e.target.value)}
                        placeholder={ordinalLabel}
                        aria-label={`Gratitude ${num}`}
                        className="w-full min-w-0 bg-transparent border-0 p-0 font-body text-body-md md:text-body-lg text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline focus:ring-0 break-words"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* * One Happy Moment */}
            <div className="flex flex-col gap-gutter-xs min-w-0">
              <div className="flex items-baseline justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-headline-md italic text-light-on-surface dark:text-dark-on-surface">
                  * One Happy Moment
                </h2>
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                  HIGHLIGHT
                </span>
              </div>
              <div className="relative min-h-[180px] md:min-h-[390px] paper-dot-grid rounded-md p-gutter-xs md:p-gutter-sm flex flex-col">
                <AutoResizeTextarea
                  minHeightPx={164}
                  value={entry.happyMoment}
                  onChange={(e) => onChangeHappyMoment(e.target.value)}
                  aria-label="One Happy Moment"
                  placeholder={
                    canHandwrite
                      ? "Capture today's happiest moment, or switch to Pencil to sketch..."
                      : "Capture today's happiest moment..."
                  }
                  className="w-full flex-1 md:min-h-[374px] bg-transparent border-0 p-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline focus:ring-0 leading-relaxed"
                />
                <HandwritingCanvas
                  active={isPencil}
                  tool={pencilTool}
                  strokes={entry.strokes.highlight}
                  onChangeStrokes={(s) => onChangeStrokes('highlight', s)}
                  ariaLabel="Handwriting layer for One Happy Moment"
                />
              </div>
            </div>
          </div>
        </article>
      </section>

      {/* Floating Apple Pencil Dock */}
      {isPencil && (
        <div
          role="toolbar"
          aria-label="Apple Pencil Tools"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant"
        >
          <button
            type="button"
            onClick={() => onChangePencilTool('pen')}
            className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full transition-colors whitespace-nowrap shrink-0 ${
              pencilTool === 'pen'
                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <Pen className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-label text-label-sm">Pen</span>
          </button>

          <button
            type="button"
            onClick={() => onChangePencilTool('highlighter')}
            className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full transition-colors whitespace-nowrap shrink-0 ${
              pencilTool === 'highlighter'
                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <Highlighter className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-label text-label-sm">Highlighter</span>
          </button>

          <button
            type="button"
            onClick={() => onChangePencilTool('eraser')}
            className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full transition-colors whitespace-nowrap shrink-0 ${
              pencilTool === 'eraser'
                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <Eraser className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-label text-label-sm">Eraser</span>
          </button>

          <span
            className="w-px h-5 bg-light-outline-variant dark:bg-dark-outline-variant"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={onClearCanvases}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full text-light-error dark:text-dark-error hover:bg-light-error-container dark:hover:bg-dark-error-container transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-label text-label-sm">Clear</span>
          </button>
        </div>
      )}
    </>
  );
};
