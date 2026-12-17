import React from 'react';
import {
  BookOpen,
  Calendar,
  Database,
  HelpCircle,
  Keyboard,
  Moon,
  PenTool,
  Sun,
  SunMoon,
} from 'lucide-react';
import { AppView, InputMode, ThemeMode } from '../types/journal';
import { AuroraLogo } from './AuroraLogo';

interface HeaderProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  inputMode: InputMode;
  onChangeInputMode: (mode: InputMode) => void;
  canHandwrite: boolean;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onOpenBackup: () => void;
  onOpenGuide: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onChangeView,
  inputMode,
  onChangeInputMode,
  canHandwrite,
  themeMode,
  onChangeThemeMode,
  onOpenBackup,
  onOpenGuide,
}) => {
  const isPencil = canHandwrite && inputMode === 'pencil';

  const themeBtnClass = (mode: ThemeMode, isCompact = false) => {
    const active = themeMode === mode;
    const base = isCompact
      ? 'w-7 h-7 rounded-full flex items-center justify-center transition-colors duration-state-change'
      : 'inline-flex items-center justify-center w-7 h-7 rounded-full transition-colors duration-state-change';

    if (active) {
      return `${base} bg-light-surface-container-lowest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant`;
    }
    return `${base} text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface`;
  };

  const viewTabClass = (view: AppView, compact = false) => {
    const active = activeView === view;
    const pad = compact
      ? 'px-gutter-sm py-gutter-xs'
      : 'px-gutter-sm lg:px-gutter-md py-gutter-xs';
    if (active) {
      return `${pad} w-full inline-flex items-center justify-center gap-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0`;
    }
    return `${pad} w-full inline-flex items-center justify-center gap-gutter-xs rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0`;
  };

  return (
    <header className="sticky top-0 z-20 bg-light-surface-container-low/95 dark:bg-dark-surface/95 border-b border-light-outline-variant dark:border-dark-outline-variant">
      {/* Desktop & iPad Header */}
      <div className="hidden md:block px-gutter-md lg:px-gutter-lg py-gutter-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-gutter-sm lg:gap-gutter-md flex-nowrap">
          {/* Left: Brand + Daily / Calendar View Tabs */}
          <div className="flex items-center gap-gutter-sm lg:gap-gutter-md shrink-0">
            <button
              type="button"
              onClick={() => onChangeView('daily')}
              className="flex items-center gap-gutter-xs text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded-md shrink-0"
            >
              <AuroraLogo />
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                Aurora
              </span>
            </button>

            <div
              role="tablist"
              aria-label="Journal Views"
              className="inline-grid grid-cols-2 items-center gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeView === 'daily'}
                onClick={() => onChangeView('daily')}
                className={viewTabClass('daily')}
              >
                <BookOpen className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="font-label text-label-sm lg:text-label-lg">Daily</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeView === 'calendar'}
                onClick={() => onChangeView('calendar')}
                className={viewTabClass('calendar')}
              >
                <Calendar className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="font-label text-label-sm lg:text-label-lg">Calendar</span>
              </button>
            </div>
          </div>

          {/* Right: Input Mode (Tablet only) + Theme Switcher + Backup */}
          <div className="flex items-center gap-gutter-xs lg:gap-gutter-sm shrink-0">
            {canHandwrite && activeView === 'daily' && (
              <div
                role="tablist"
                aria-label="Input Mode"
                className="hidden md:inline-flex xl:hidden items-center gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shrink-0"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isPencil}
                  onClick={() => onChangeInputMode('type')}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-sm lg:px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 ${
                    !isPencil
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <Keyboard className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="font-label text-label-sm lg:text-label-lg">Type</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isPencil}
                  onClick={() => onChangeInputMode('pencil')}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-sm lg:px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 ${
                    isPencil
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <PenTool className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="font-label text-label-sm lg:text-label-lg">Pencil</span>
                </button>
              </div>
            )}

            {/* Theme Switcher */}
            <div
              role="group"
              aria-label="Appearance"
              className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shrink-0"
            >
              <button
                type="button"
                onClick={() => onChangeThemeMode('auto')}
                title="Auto (follow system)"
                aria-label="Auto appearance"
                className={themeBtnClass('auto')}
              >
                <SunMoon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onChangeThemeMode('light')}
                title="Light mode"
                aria-label="Light mode"
                className={themeBtnClass('light')}
              >
                <Sun className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onChangeThemeMode('dark')}
                title="Dark mode"
                aria-label="Dark mode"
                className={themeBtnClass('dark')}
              >
                <Moon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenBackup}
              title="Data & Backup (Import / Export)"
              aria-label="Data and Backup"
              className="inline-flex items-center justify-center gap-gutter-xs w-9 lg:w-auto lg:px-gutter-sm h-9 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <Database className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden lg:inline font-label text-label-sm">Backup</span>
            </button>

            <button
              type="button"
              onClick={onOpenGuide}
              title="Quick Guide"
              aria-label="Quick Guide"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary transition-colors duration-state-change shrink-0"
            >
              <HelpCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Header */}
      <div className="md:hidden px-gutter-md py-gutter-sm flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={() => onChangeView('daily')}
            className="flex items-center gap-gutter-xs"
          >
            <AuroraLogo />
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Aurora
            </span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenGuide}
              title="Quick Guide"
              aria-label="Quick Guide"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
            >
              <HelpCircle className="w-[15px] h-[15px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenBackup}
              title="Data & Backup"
              aria-label="Data and Backup"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
            >
              <Database className="w-[15px] h-[15px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>

            <div
              role="group"
              aria-label="Appearance"
              className="inline-flex items-center gap-1 p-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            >
              <button
                type="button"
                onClick={() => onChangeThemeMode('auto')}
                aria-label="Auto"
                className={themeBtnClass('auto', true)}
              >
                <SunMoon className="w-[15px] h-[15px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onChangeThemeMode('light')}
                aria-label="Light mode"
                className={themeBtnClass('light', true)}
              >
                <Sun className="w-[15px] h-[15px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onChangeThemeMode('dark')}
                aria-label="Dark mode"
                className={themeBtnClass('dark', true)}
              >
                <Moon className="w-[15px] h-[15px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Journal Views"
          className="grid grid-cols-2 items-center gap-1 p-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'daily'}
            onClick={() => onChangeView('daily')}
            className={viewTabClass('daily', true)}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-label text-label-sm">Daily</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'calendar'}
            onClick={() => onChangeView('calendar')}
            className={viewTabClass('calendar', true)}
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-label text-label-sm">Calendar</span>
          </button>
        </div>
      </div>
    </header>
  );
};
