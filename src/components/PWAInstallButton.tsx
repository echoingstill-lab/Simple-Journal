import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const tactileMotion =
    'transition-[transform,background-color,color,border-color,opacity,box-shadow] duration-state-change ease-state-change active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60';

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="Install Aurora App"
        aria-label="Install Aurora App"
        className={
          compact
            ? `w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface ${tactileMotion} shrink-0`
            : `inline-flex items-center justify-center gap-gutter-xs w-9 lg:w-auto lg:px-gutter-sm h-9 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high ${tactileMotion} whitespace-nowrap shrink-0`
        }
      >
        <Download
          className={compact ? 'w-[15px] h-[15px] shrink-0' : 'w-4 h-4 shrink-0'}
          strokeWidth={1.75}
          aria-hidden="true"
        />
        {!compact && (
          <span className="hidden lg:inline font-label text-label-sm">
            Install
          </span>
        )}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Add Aurora to Home Screen"
          aria-label="Add Aurora to Home Screen"
          className={
            compact
              ? `w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface ${tactileMotion} shrink-0`
              : `inline-flex items-center justify-center gap-gutter-xs w-9 lg:w-auto lg:px-gutter-sm h-9 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high ${tactileMotion} whitespace-nowrap shrink-0`
          }
        >
          <Download
            className={compact ? 'w-[15px] h-[15px] shrink-0' : 'w-4 h-4 shrink-0'}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          {!compact && (
            <span className="hidden lg:inline font-label text-label-sm">
              Install
            </span>
          )}
        </button>

        {showIOSGuide && (
          <div
            className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-light-on-surface/35 dark:bg-black/55"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
              onClick={(e) => e.stopPropagation()}
              className="animate-modal-in w-full max-w-sm rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-lg p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex items-center justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
                <h3
                  id="ios-install-title"
                  className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
                >
                  Install Aurora on iPad / iPhone
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high ${tactileMotion}`}
                >
                  <X className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
              <ol className="flex flex-col gap-gutter-sm font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <li className="flex items-start gap-2">
                  <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary pt-0.5">
                    01
                  </span>
                  <span>
                    Tap the{' '}
                    <strong className="inline-flex items-center gap-1 font-semibold text-light-on-surface dark:text-dark-on-surface">
                      Share <Share className="w-3.5 h-3.5 inline" aria-hidden="true" />
                    </strong>{' '}
                    button in Safari’s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary pt-0.5">
                    02
                  </span>
                  <span>
                    Scroll down and tap{' '}
                    <strong className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                      Add to Home Screen
                    </strong>
                    .
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className={`w-full py-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 ${tactileMotion}`}
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
