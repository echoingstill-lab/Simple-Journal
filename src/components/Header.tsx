import React from 'react';
import { cloud, type Account as User } from '../cloud';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  Cloud,
  CloudOff,
  Database,
  BookMarked,
  Keyboard,
  Moon,
  PenTool,
  RefreshCw,
  Sun,
  SunMoon,
} from 'lucide-react';
import { SaveState, SaveTarget, SyncStatus } from '../hooks/useJournalStore';
import { AppView, InputMode, ThemeMode } from '../types/journal';
import { AuroraLogo } from './AuroraLogo';
import { PWAInstallButton } from './PWAInstallButton';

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
  user: User | null;
  syncStatus: SyncStatus;
  saveState: SaveState;
  saveTarget: SaveTarget;
  onSignIn: () => void;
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
  user,
  syncStatus,
  saveState,
  saveTarget,
  onSignIn,
}) => {
  const isPencil = canHandwrite && inputMode === 'pencil';

  const tactileMotion =
    'transition-[transform,background-color,color,border-color,opacity,box-shadow] duration-state-change ease-state-change active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60';

  const themeBtnClass = (mode: ThemeMode, isCompact = false) => {
    const active = themeMode === mode;
    const base = isCompact
      ? `relative z-10 w-7 h-7 rounded-full flex items-center justify-center ${tactileMotion}`
      : `relative z-10 inline-flex items-center justify-center w-7 h-7 rounded-full ${tactileMotion}`;

    if (active) {
      return `${base} text-light-on-surface dark:text-dark-on-surface`;
    }
    return `${base} text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface`;
  };

  const viewTabClass = (view: AppView, compact = false) => {
    const active = activeView === view;
    const pad = compact
      ? 'px-gutter-sm py-gutter-xs'
      : 'px-gutter-sm lg:px-gutter-md py-gutter-xs';
    if (active) {
      return `${pad} relative z-10 w-full inline-flex items-center justify-center gap-1.5 rounded-full text-light-on-primary dark:text-dark-on-primary ${tactileMotion} whitespace-nowrap shrink-0`;
    }
    return `${pad} relative z-10 w-full inline-flex items-center justify-center gap-1.5 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface ${tactileMotion} whitespace-nowrap shrink-0`;
  };

  const themeTranslateClass =
    themeMode === 'auto'
      ? 'translate-x-0'
      : themeMode === 'light'
        ? 'translate-x-full'
        : 'translate-x-[200%]';

  const saveLabel =
    saveState === 'saving'
      ? 'Saving...'
      : saveState === 'error'
        ? 'Save failed'
        : saveTarget === 'cloud'
          ? 'Saved to cloud'
          : saveTarget === 'offline'
            ? 'Saved offline'
            : 'Saved';

  return (
    <header className="sticky top-0 z-20 bg-light-surface-container-low/95 dark:bg-dark-surface/95 backdrop-blur-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
      {/* Desktop & iPad Header */}
      <div className="hidden md:block px-gutter-md lg:px-gutter-lg py-gutter-sm">
        <div className="max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1680px] mx-auto flex items-center justify-between gap-gutter-sm lg:gap-gutter-md flex-nowrap">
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
              className="relative inline-grid grid-cols-2 items-center p-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shrink-0"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-light-primary dark:bg-dark-primary shadow-xs transition-transform duration-[360ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${
                  activeView === 'calendar' ? 'translate-x-full' : 'translate-x-0'
                }`}
              />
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

          {/* Right: Input Mode + Theme Switcher + Backup */}
          <div className="flex items-center gap-gutter-xs lg:gap-gutter-sm shrink-0">
            {canHandwrite && activeView === 'daily' && (
              <div
                role="tablist"
                aria-label="Input Mode"
                className="relative inline-grid grid-cols-2 items-center p-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shrink-0"
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-light-primary dark:bg-dark-primary shadow-xs transition-transform duration-[360ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${
                    isPencil ? 'translate-x-full' : 'translate-x-0'
                  }`}
                />
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isPencil}
                  onClick={() => onChangeInputMode('type')}
                  className={`relative z-10 w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-sm lg:px-gutter-md py-gutter-xs rounded-full ${tactileMotion} whitespace-nowrap shrink-0 ${
                    !isPencil
                      ? 'text-light-on-primary dark:text-dark-on-primary'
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
                  className={`relative z-10 w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-sm lg:px-gutter-md py-gutter-xs rounded-full ${tactileMotion} whitespace-nowrap shrink-0 ${
                    isPencil
                      ? 'text-light-on-primary dark:text-dark-on-primary'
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
              className="relative inline-grid grid-cols-3 items-center p-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shrink-0"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-highest border border-light-outline-variant dark:border-dark-outline-variant shadow-xs transition-transform duration-[360ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${themeTranslateClass}`}
              />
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

            <PWAInstallButton />

            {user ? (
              <button
                type="button"
                onClick={onOpenBackup}
                title={`Cloud Sync (${user.email ?? 'Signed in'}) — ${syncStatus}`}
                aria-label="Cloud Sync and Backup"
                className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-sm h-9 rounded-full bg-light-secondary-container/70 dark:bg-dark-secondary-container/70 border border-light-outline-variant dark:border-dark-outline-variant text-light-on-secondary-container dark:text-dark-on-secondary-container hover:border-light-primary dark:hover:border-dark-primary hover:bg-light-secondary-container dark:hover:bg-dark-secondary-container ${tactileMotion} whitespace-nowrap shrink-0`}
              >
                {syncStatus === 'syncing' ? (
                  <RefreshCw className="w-4 h-4 shrink-0 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                ) : syncStatus === 'offline' ? (
                  <CloudOff className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Cloud className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span className="hidden lg:inline font-label text-label-sm max-w-[96px] truncate">
                  {user.displayName?.split(' ')[0] || 'Account'}
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={cloud ? onOpenBackup : onSignIn}
                  title="Sign in for Cloud Sync"
                  aria-label="Sign in for Cloud Sync"
                  className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-sm h-9 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90 ${tactileMotion} whitespace-nowrap shrink-0`}
                >
                  <Cloud className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden lg:inline font-label text-label-sm">
                    Sign In
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenBackup}
                  title="Data & Backup (Import / Export)"
                  aria-label="Data and Backup"
                  className={`inline-flex items-center justify-center gap-gutter-xs w-9 lg:w-auto lg:px-gutter-sm h-9 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high ${tactileMotion} whitespace-nowrap shrink-0`}
                >
                  <Database className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden lg:inline font-label text-label-sm">Backup</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onOpenGuide}
              title="Quick Guide"
              aria-label="Quick Guide"
              className={`inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high ${tactileMotion} shrink-0`}
            >
              <BookMarked className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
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
            <PWAInstallButton compact />

            <button
              type="button"
              onClick={onOpenGuide}
              title="Quick Guide"
              aria-label="Quick Guide"
              className={`w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface ${tactileMotion}`}
            >
              <BookMarked className="w-[15px] h-[15px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenBackup}
              title={user ? 'Cloud Sync & Backup' : 'Sign In & Backup'}
              aria-label="Sync and Backup"
              className={`w-8 h-8 rounded-full inline-flex items-center justify-center border border-light-outline-variant dark:border-dark-outline-variant ${tactileMotion} ${
                user
                  ? 'bg-light-secondary-container/80 dark:bg-dark-secondary-container/80 text-light-on-secondary-container dark:text-dark-on-secondary-container'
                  : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {user ? (
                syncStatus === 'offline' ? (
                  <CloudOff className="w-[15px] h-[15px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Cloud className="w-[15px] h-[15px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                )
              ) : (
                <Database className="w-[15px] h-[15px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            <div
              role="group"
              aria-label="Appearance"
              className="relative inline-grid grid-cols-3 items-center p-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc((100%-4px)/3)] rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-highest border border-light-outline-variant dark:border-dark-outline-variant shadow-xs transition-transform duration-[360ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${themeTranslateClass}`}
              />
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

        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label="Journal Views"
            className="relative flex-1 grid grid-cols-2 items-center p-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-light-primary dark:bg-dark-primary shadow-xs transition-transform duration-[360ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${
                activeView === 'calendar' ? 'translate-x-full' : 'translate-x-0'
              }`}
            />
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

          {canHandwrite && activeView === 'daily' && (
            <div
              role="tablist"
              aria-label="Input Mode"
              className="relative inline-grid grid-cols-2 items-center p-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shrink-0"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-light-primary dark:bg-dark-primary shadow-xs transition-transform duration-[360ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none ${
                  isPencil ? 'translate-x-full' : 'translate-x-0'
                }`}
              />
              <button
                type="button"
                role="tab"
                aria-selected={!isPencil}
                onClick={() => onChangeInputMode('type')}
                className={`relative z-10 w-full inline-flex items-center justify-center gap-1 px-2.5 py-gutter-xs rounded-full ${tactileMotion} whitespace-nowrap shrink-0 ${
                  !isPencil
                    ? 'text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <Keyboard className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="font-label text-label-sm">Type</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isPencil}
                onClick={() => onChangeInputMode('pencil')}
                className={`relative z-10 w-full inline-flex items-center justify-center gap-1 px-2.5 py-gutter-xs rounded-full ${tactileMotion} whitespace-nowrap shrink-0 ${
                  isPencil
                    ? 'text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <PenTool className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="font-label text-label-sm">Pencil</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Transient Auto-Save Status Indicator (fades out after saving) */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none absolute inset-x-0 top-full z-30"
      >
        <div className="max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1680px] mx-auto px-gutter-sm sm:px-gutter-md lg:px-gutter-lg pt-2 flex justify-end">
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border shadow-sm backdrop-blur-sm font-label text-label-sm whitespace-nowrap transition-[opacity,transform] duration-200 ease-out ${
              saveState === 'idle'
                ? 'opacity-0 -translate-y-1.5 scale-95'
                : 'opacity-100 translate-y-0 scale-100'
            } ${
              saveState === 'error'
                ? 'bg-light-error-container/95 dark:bg-dark-error-container/95 border-light-error/35 dark:border-dark-error/35 text-light-on-error-container dark:text-dark-on-error-container'
                : saveState === 'saved'
                  ? 'bg-light-secondary-container/95 dark:bg-dark-secondary-container/95 border-light-secondary/30 dark:border-dark-secondary/30 text-light-on-secondary-container dark:text-dark-on-secondary-container'
                  : 'bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-high/95 border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            {saveState === 'saving' ? (
              <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" strokeWidth={2} aria-hidden="true" />
            ) : saveState === 'error' ? (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
            )}
            <span>{saveLabel}</span>
          </div>
        </div>
      </div>
    </header>
  );
};
