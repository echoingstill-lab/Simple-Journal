import React, { useEffect } from 'react';
import {
  CalendarDays,
  Database,
  PenTool,
  Pill,
  Utensils,
  X,
} from 'lucide-react';

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
}

const GUIDE_ITEMS = [
  {
    icon: CalendarDays,
    title: '1. Today by Default · Past Dates via Calendar',
    titleCn: '每日默认今日，补写过往进日历',
    description:
      'Daily mode automatically opens and fills in today’s date. To view or write entries for past dates, switch to Calendar, pick the day, and tap Open Day.',
  },
  {
    icon: Utensils,
    title: '2. Daily Meals & Bedtime Check-in',
    titleCn: '三餐必记与睡前状态',
    description:
      'AM, NOON, and PM meal rows are required daily fields, with an optional BEDTIME row for late tea, snacks, or bedtime status. Choose a source tag (Home, Takeout, or Out) and write down what you had.',
  },
  {
    icon: Pill,
    title: '3. Medications Auto-Sync Across Days',
    titleCn: '药品名称自动默认同步',
    description:
      'Tap any medication label in the MEDS column to rename it. Your updated medication name automatically syncs as the default for new and upcoming days.',
  },
  {
    icon: PenTool,
    title: '4. Tablet & Desktop Pencil Mode',
    titleCn: '平板与桌面端支持点阵手写',
    description:
      'Use the Type | Pencil toggle in the top bar on iPad or desktop to handwrite, highlight, undo, or sketch directly on the dot-grid note areas.',
  },
  {
    icon: Database,
    title: '5. Cloud Sync, Offline PWA & Backup',
    titleCn: '跨设备云同步、离线安装与备份',
    description:
      'Sign in to sync automatically across iPad, phone, and desktop, install Aurora to your Home Screen for offline use, or export/import JSON backups anytime.',
  },
];

export const GuideModal: React.FC<GuideModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const tactileMotion =
    'transition-[transform,background-color,color,border-color,opacity,box-shadow] duration-state-change ease-state-change active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60';

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-40 flex items-center justify-center p-gutter-md bg-light-on-surface/35 dark:bg-black/55"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-lg p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex items-center justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
          <div>
            <h2
              id="guide-modal-title"
              className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
            >
              Aurora Quick Guide · 基础教程
            </h2>
            <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              How daily journaling, meals, and medication sync work
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide dialog"
            className={`w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high ${tactileMotion} shrink-0`}
          >
            <X className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>

        <div className="flex flex-col gap-gutter-sm">
          {GUIDE_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <section
                key={item.title}
                className="rounded-md bg-light-surface-container/60 dark:bg-dark-surface-container-high/70 border border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm md:p-gutter-md flex items-start gap-gutter-sm"
              >
                <div className="w-8 h-8 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <h3 className="font-title text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {item.title}
                  </h3>
                  <p className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                    {item.titleCn}
                  </p>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed mt-0.5">
                    {item.description}
                  </p>
                </div>
              </section>
            );
          })}
        </div>

        <details className="text-sm leading-relaxed">
          <summary className="cursor-pointer font-semibold">Apple 提醒事项 · What I Did Today 双向同步</summary>
          <p className="my-2">在一台 iPhone 安装 Scriptable，复制脚本后点 +，粘贴并运行。登录 Journal，允许访问提醒事项。脚本会创建独立清单，请保持清单私密。</p>
          <button type="button" className="underline" onClick={async e => {
            const button = e.currentTarget;
            try {
              await navigator.clipboard.write([new ClipboardItem({ 'text/plain': fetch('/Journal.js', { cache: 'no-store' }).then(async r => {
                const text = await r.text();
                if (!r.ok || !text.startsWith('// Simple Journal')) throw Error();
                return new Blob([text], { type: 'text/plain' });
              }) })]);
              button.textContent = '已复制，去 Scriptable 粘贴';
            } catch { button.textContent = '请打开右侧脚本，全选复制'; }
          }}>复制脚本</button> · <a className="underline" href="/Journal.js" target="_blank" rel="noreferrer">查看脚本</a>
          <p className="mt-2">每次运行时同步标题、日期和完成状态。首次从今天开始。苹果端新增请设日期，默认归入 LIFE，也可写 [WORK &amp; STUDY] 任务名。保留备注中的同步标识。删除不联动，双端冲突请手动改成一致。仅用一台设备运行脚本，其他设备通过 iCloud 查看。</p>
        </details>
        <footer className="flex justify-end pt-gutter-xs">
          <button
            type="button"
            onClick={onClose}
            className={`px-gutter-lg py-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 ${tactileMotion}`}
          >
            Got it
          </button>
        </footer>
      </div>
    </div>
  );
};
