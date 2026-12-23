import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Highlighter,
  Pen,
  Pencil,
  PenTool,
  RefreshCw,
  Trash2,
  Undo2,
  ImagePlus,
  Plus,
  X,
} from 'lucide-react';
import {
  DailyJournalEntry,
  InputMode,
  MealSlotKey,
  MealSource,
  PencilTool,
  Stroke,
  TodoSection,
  TodoSubtask,
} from '../types/journal';
import {
  supportsTodoSections,
  formatSlashDate,
  getTodayDateKey,
  getWeekdayFull,
  getWeekdayShort,
  parseSlashDateInput,
  shiftDateKey,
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
  onSelectDateKey: (dateKey: string) => void;
  onJumpToday: () => void;
  onOpenCalendar: () => void;
  onToggleMealSource: (
    slot: MealSlotKey,
    source: Exclude<MealSource, null>
  ) => void;
  onChangeMealText: (slot: MealSlotKey, text: string) => void;
  onToggleMedTaken: (slot: MealSlotKey) => void;
  onToggleMedOptional: (slot: MealSlotKey) => void;
  onChangeOptionalMedLabel: (slot: MealSlotKey, label: string) => void;
  onToggleOptionalMedTaken: (slot: MealSlotKey) => void;
  onChangeMedLabel: (slot: MealSlotKey, label: string) => void;
  onChangeMealImage: (slot: MealSlotKey, file: File | null) => Promise<void>;
  onOpenMealImage: (slot: MealSlotKey, path: string) => Promise<string | null>;
  onRemoveMealImage: (slot: MealSlotKey) => void;
  onChangeNotes: (notes: string) => void;
  onChangeFeelings: (feelings: string) => void;
  onChangeTodos: (todos: TodoSection[]) => void;
  onChangeTodosAll: (headers: Pick<TodoSection, 'id' | 'title'>[], rename?: { id: string; before: string }) => void;
  onChangeSmoking: (slot: 'am' | 'noon' | 'pm' | 'bedtime', value: number) => void;
  onMoveTodoToTomorrow: (sectionId: string, itemId: string, subtaskId?: string) => void;
  onMoveTodoToYesterday: (sectionId: string, itemId: string, subtaskId?: string) => void;
  onClearDay: () => void;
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
  {
    key: 'bedtime',
    label: 'BEDTIME',
    placeholder: 'Optional · Tea, snack, or status...',
    ariaLabel: 'Bedtime',
  },
];

const CORE_MEAL_KEYS: MealSlotKey[] = ['am', 'noon', 'pm'];

const MEAL_SOURCES: Exclude<MealSource, null>[] = ['Home', 'Takeout', 'Out'];

function EditableJournalText({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className,
  editingClassName = className,
  minHeightPx,
  allowFlexGrow = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  className: string;
  editingClassName?: string;
  minHeightPx?: number;
  allowFlexGrow?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return <AutoResizeTextarea
      autoFocus allowFlexGrow={allowFlexGrow} minHeightPx={minHeightPx} value={value}
      onChange={(e) => onChange(e.target.value)} onBlur={() => setEditing(false)}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); setEditing(false); } }}
      aria-label={ariaLabel} placeholder={placeholder} className={editingClassName}
    />;
  }
  return <button type="button" onDoubleClick={() => setEditing(true)}
    aria-label={`${ariaLabel}. Double click to edit`} title="双击修改"
    className={`text-left whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${className}`}>
    {value || <span className="text-light-outline dark:text-dark-outline">{placeholder}</span>}
  </button>;
}

function SubtaskList({ subtasks, onChange, onMovePrevious, onMoveNext }: { subtasks: TodoSubtask[]; onChange: (next: TodoSubtask[]) => void; onMovePrevious: (subtaskId: string) => void; onMoveNext: (subtaskId: string) => void }) {
  const id = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
  const pendingFocus = useRef<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  useEffect(() => {
    if (!pendingFocus.current) return;
    const target = document.querySelector<HTMLTextAreaElement>(`[data-todo-subtask-id="${pendingFocus.current}"]`);
    pendingFocus.current = null;
    target?.focus();
  }, [subtasks]);
  const add = (index: number) => {
    const nextItem = { id: id(), text: '', done: false };
    pendingFocus.current = nextItem.id;
    onChange([...subtasks.slice(0, index + 1), nextItem, ...subtasks.slice(index + 1)]);
    setEditingId(nextItem.id);
  };
  return <div className="basis-full ml-7 mt-1 flex flex-col gap-1.5 border-l border-light-outline-variant/35 dark:border-dark-outline-variant pl-3">
    {subtasks.map((subtask, index) => editingId === subtask.id ? (
      <AutoResizeTextarea key={subtask.id} autoFocus data-todo-subtask-id={subtask.id} value={subtask.text}
        onChange={(e) => onChange(subtasks.map((x) => x.id === subtask.id ? { ...x, text: e.target.value } : x))}
        onBlur={() => { if (!subtask.text.trim()) onChange(subtasks.filter((x) => x.id !== subtask.id)); setEditingId((current) => current === subtask.id ? null : current); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); add(index); } else if (e.key === 'Escape') { e.preventDefault(); if (!subtask.text.trim()) onChange(subtasks.filter((x) => x.id !== subtask.id)); setEditingId(null); } }}
        placeholder="子任务" aria-label="Edit subtask" className="w-full min-w-0 bg-transparent border-0 p-0 font-body text-body-sm leading-relaxed focus:ring-0 whitespace-pre-wrap break-words [overflow-wrap:anywhere]" />
    ) : (
      <div key={subtask.id} className="flex items-start gap-2 min-w-0">
        <input type="checkbox" checked={subtask.done} onChange={(e) => onChange(subtasks.map((x) => x.id === subtask.id ? { ...x, done: e.target.checked } : x))} className="mt-1 shrink-0" aria-label="Complete subtask" />
        <button type="button" onDoubleClick={() => setEditingId(subtask.id)} title="双击修改子任务" className={`flex-1 min-w-0 text-left font-body text-body-sm leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${subtask.done ? 'line-through opacity-50' : ''}`}>{subtask.text || '子任务'}</button>
        <button type="button" onClick={() => onMovePrevious(subtask.id)} aria-label="Move subtask to yesterday" title="Move main TODO to yesterday" className="opacity-60 hover:opacity-100"><ChevronLeft className="w-3 h-3" /></button>
        <button type="button" onClick={() => onMoveNext(subtask.id)} aria-label="Move subtask to tomorrow" title="Move main TODO to tomorrow" className="opacity-60 hover:opacity-100"><ChevronRight className="w-3 h-3" /></button>
        <button type="button" onClick={() => onChange(subtasks.filter((x) => x.id !== subtask.id))} aria-label="Delete subtask" title="Delete subtask" className="opacity-60 hover:opacity-100"><X className="w-3 h-3" /></button>
      </div>
    ))}
  </div>;
}
function TodoEditor({ grouped, sections, onChange, onChangeAll, onMoveItem, onMovePreviousItem }: { grouped: boolean; sections: TodoSection[]; onChange: (next: TodoSection[]) => void; onChangeAll: DailyJournalViewProps['onChangeTodosAll']; onMoveItem: (sectionId: string, itemId: string, subtaskId?: string) => void; onMovePreviousItem: (sectionId: string, itemId: string, subtaskId?: string) => void }) {
  const id = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
  const pendingFocus = useRef<string | null>(null);
  const pendingSubtaskFocus = useRef<string | null>(null);
  const pressTimer = useRef<number | null>(null);
  const draggingSection = useRef<string | null>(null);
  const draggingItem = useRef<{ sectionId: string; itemId: string } | null>(null);
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<{ sectionId: string; itemId: string } | null>(null);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [activeItemId, setActiveItemId] = useState<{ sectionId: string; itemId: string } | null>(null);
  const editOriginal = useRef<{ sectionId: string; itemId?: string; text: string } | null>(null);
  const [expandedSubtasks, setExpandedSubtasks] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!pendingFocus.current) return;
    const target = document.querySelector<HTMLTextAreaElement>(`[data-todo-item-id="${pendingFocus.current}"]`);
    pendingFocus.current = null;
    target?.focus();
  }, [sections]);
  useEffect(() => {
    if (!pendingSubtaskFocus.current) return;
    const target = document.querySelector<HTMLTextAreaElement>(`[data-todo-subtask-id="${pendingSubtaskFocus.current}"]`);
    pendingSubtaskFocus.current = null;
    target?.focus();
  }, [sections]);
  useEffect(() => () => { if (pressTimer.current !== null) window.clearTimeout(pressTimer.current); }, []);

  const clearPress = () => { if (pressTimer.current !== null) window.clearTimeout(pressTimer.current); pressTimer.current = null; };
  const beginLongPress = (kind: 'section' | 'item', sectionId: string, itemId?: string) => {
    clearPress();
    pressTimer.current = window.setTimeout(() => {
      if (kind === 'section') draggingSection.current = sectionId;
      else if (itemId) draggingItem.current = { sectionId, itemId };
      pressTimer.current = null;
    }, 500);
  };
  const endPointer = () => { clearPress(); draggingSection.current = null; draggingItem.current = null; };
  const update = (index: number, patch: Partial<TodoSection>) => onChange(sections.map((s, i) => i === index ? { ...s, ...patch } : s));
  const addItem = (index: number, focus = false) => {
    const newItem = { id: id(), text: '', done: false, subtasks: [] as TodoSubtask[] };
    if (focus) pendingFocus.current = newItem.id;
    update(index, { items: [...sections[index].items, newItem] });
    setActiveItemId({ sectionId: sections[index].id, itemId: newItem.id });
    setEditingItemId({ sectionId: sections[index].id, itemId: newItem.id });
  };
  const addSubtask = (sectionIndex: number, itemIndex: number, focus = false) => {
    const section = sections[sectionIndex];
    const item = section.items[itemIndex];
    const newSubtask = { id: id(), text: '', done: false };
    const subtasks = [...(item.subtasks ?? []), newSubtask];
    if (focus) pendingSubtaskFocus.current = newSubtask.id;
    update(sectionIndex, { items: section.items.map((x, i) => i === itemIndex ? { ...x, subtasks } : x) });
    setExpandedSubtasks((current) => new Set(current).add(item.id));
  };
  const reorderSections = (targetId: string) => {
    const sourceId = draggingSection.current;
    if (!sourceId || sourceId === targetId) return;
    const from = sections.findIndex((s) => s.id === sourceId), to = sections.findIndex((s) => s.id === targetId);
    if (from < 0 || to < 0) return;
    const next = [...sections]; const [picked] = next.splice(from, 1); next.splice(to, 0, picked);
    onChange(next);
    if (window.confirm('将这个分区顺序应用到所有使用分区的日记（从 2026/12/23 起）？选择“取消”则仅调整今天。')) onChangeAll(next.map(({ id, title }) => ({ id, title })));
  };
  const reorderItems = (targetSectionId: string, targetItemId: string) => {
    const source = draggingItem.current;
    if (!source || source.sectionId !== targetSectionId || source.itemId === targetItemId) return;
    const si = sections.findIndex((s) => s.id === targetSectionId); if (si < 0) return;
    const items = [...sections[si].items]; const from = items.findIndex((x) => x.id === source.itemId), to = items.findIndex((x) => x.id === targetItemId);
    if (from < 0 || to < 0) return;
    const [picked] = items.splice(from, 1); items.splice(to, 0, picked); update(si, { items });
  };

  const hasText = (item: TodoSection['items'][number]) =>
    item.text.trim() || item.subtasks?.some(child => child.text.trim()) || editingItemId?.itemId === item.id;
  if (!grouped && !sections.some(section => section.items.some(hasText))) return null;
  return <div className={grouped ? "flex flex-col gap-3 text-body-md" : "text-body-md"}>
    {sections.map((section, si) => {
      if (!grouped && !section.items.some(hasText)) return null;
      const isSectionEditing = editingSectionId === section.id, sectionActive = activeSectionId === section.id;
      return <div key={section.id} onPointerEnter={() => reorderSections(section.id)} onPointerUp={endPointer}
        className={!grouped ? "contents" : `group border border-light-outline-variant/25 p-3 ${draggingSection.current === section.id ? 'opacity-60' : ''}`}>
        {grouped && <div className="flex items-start gap-3 min-w-0">
          {isSectionEditing ? <input autoFocus value={section.title} onChange={(e) => update(si, { title: e.target.value })} onBlur={() => { if (editOriginal.current?.sectionId === section.id && editOriginal.current.text !== section.title && window.confirm('将标题应用到使用分区的日期（从 2026/12/23 起）？选择“取消”则仅修改今天。')) onChangeAll(sections.map(({ id, title }) => ({ id, title })), { id: section.id, before: editOriginal.current.text }); editOriginal.current = null; setEditingSectionId(null); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} placeholder="分区标题，例如 工作" aria-label={`TODO section ${si + 1} title`} className="flex-1 min-w-0 bg-transparent border-0 p-0 font-display text-title-md italic font-normal tracking-wide focus:ring-0" />
            : <button type="button" onClick={() => setActiveSectionId(section.id)} onDoubleClick={() => { editOriginal.current = { sectionId: section.id, text: section.title }; setEditingSectionId(section.id); }} onPointerDown={() => beginLongPress('section', section.id)} onPointerUp={clearPress} onPointerCancel={endPointer} className="flex-1 min-w-0 text-left select-none touch-none bg-transparent border-0 p-0 font-display text-title-md italic font-normal tracking-wide break-words [overflow-wrap:anywhere]" title="单击显示操作，双击修改，长按拖拽排序">{section.title || '未命名分区'}</button>}
          <button type="button" onClick={() => { onChange(sections.filter((_, i) => i !== si)); }} aria-label={`Delete TODO section ${si + 1}`} className={`${sectionActive ? 'opacity-100' : 'opacity-0'} group-hover:opacity-100 transition-opacity shrink-0`}><X className="w-4 h-4" /></button>
        </div>}
        {section.items.map((item, ii) => {
          if (!grouped && !hasText(item)) return null;
          const itemEditing = editingItemId?.sectionId === section.id && editingItemId.itemId === item.id, itemActive = activeItemId?.sectionId === section.id && activeItemId.itemId === item.id;
          return <div key={item.id} onPointerEnter={() => reorderItems(section.id, item.id)} onPointerUp={endPointer} className={`group/item flex flex-wrap items-start gap-3 py-2 min-w-0 ${draggingItem.current?.itemId === item.id ? 'opacity-60' : ''}`}>
            <input type="checkbox" checked={item.done} onChange={(e) => update(si, { items: section.items.map((x, i) => i === ii ? { ...x, done: e.target.checked } : x) })} aria-label={`Complete ${item.text || `TODO ${ii + 1}`}`} className="mt-1 shrink-0" />
            {itemEditing ? <AutoResizeTextarea autoFocus data-todo-item-id={item.id} value={item.text} onChange={(e) => update(si, { items: section.items.map((x, i) => i === ii ? { ...x, text: e.target.value } : x) })} onBlur={() => { editOriginal.current = null; if (!item.text.trim()) update(si, { items: section.items.filter((_, i) => i !== ii) }); setEditingItemId((current) => current?.itemId === item.id ? null : current); }} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); if (!item.text.trim()) update(si, { items: section.items.filter((_, i) => i !== ii) }); else setEditingItemId(null); } else if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); addSubtask(si, ii, true); } else if (e.key === 'Enter') { e.preventDefault(); addItem(si, true); } }} placeholder="今天要做什么？" aria-label={item.text || `TODO ${ii + 1}`} className={`flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-body-md leading-relaxed resize-none focus:ring-0 break-words [overflow-wrap:anywhere] ${item.done ? 'line-through opacity-50' : ''}`} />
              : <button type="button" onClick={() => setActiveItemId({ sectionId: section.id, itemId: item.id })} onDoubleClick={() => { editOriginal.current = { sectionId: section.id, itemId: item.id, text: item.text }; setEditingItemId({ sectionId: section.id, itemId: item.id }); }} onPointerDown={() => beginLongPress('item', section.id, item.id)} onPointerUp={clearPress} onPointerCancel={endPointer} className={`flex-1 min-w-0 text-left select-none touch-none bg-transparent border-0 p-0 font-body text-body-md leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${item.done ? 'line-through opacity-50' : item.movedDirection ? 'opacity-60' : ''}`} title="单击显示操作，双击修改，长按拖拽排序">{item.movedDirection && <span className="mr-1" aria-hidden="true">{item.movedDirection === 'next' ? '→' : '←'}</span>}{item.text || '今天要做什么？'}</button>}
            <div className={`${itemActive ? 'opacity-100' : 'opacity-0'} group-hover/item:opacity-100 transition-opacity flex items-center gap-1 shrink-0`}>
              <button type="button" onClick={(e) => { e.stopPropagation(); addSubtask(si, ii); }} aria-label="Add subtask" title="Add subtask"><Plus className="w-3 h-3" /></button>
              <button type="button" onClick={(e) => { e.stopPropagation(); if (window.confirm('将这个 TODO 复制到前一天？')) onMovePreviousItem(section.id, item.id); }} aria-label="Move TODO to yesterday" title="Move to yesterday"><ChevronLeft className="w-3 h-3" /></button>
              <button type="button" onClick={(e) => { e.stopPropagation(); if (window.confirm('将这个 TODO 复制到明天？')) onMoveItem(section.id, item.id); }} aria-label="Move TODO to tomorrow" title="Move to tomorrow"><ChevronRight className="w-3 h-3" /></button>
              <button type="button" onClick={(e) => { e.stopPropagation(); update(si, { items: section.items.filter((_, i) => i !== ii) }); }} aria-label="Delete TODO" title="Delete TODO"><X className="w-3 h-3" /></button>
            </div>
            {(expandedSubtasks.has(item.id) || (item.subtasks?.length ?? 0) > 0) && <SubtaskList subtasks={item.subtasks ?? []} onChange={(subtasks) => update(si, { items: section.items.map((x, i) => i === ii ? { ...x, subtasks } : x) })} onMovePrevious={(subtaskId) => { if (window.confirm('将这个主 TODO 和当前子任务复制到前一天？')) onMovePreviousItem(section.id, item.id, subtaskId); }} onMoveNext={(subtaskId) => { if (window.confirm('将这个主 TODO 和当前子任务复制到明天？')) onMoveItem(section.id, item.id, subtaskId); }} />}
          </div>;
        })}
        {grouped && <button type="button" className="inline-flex items-center gap-1 font-body text-body-sm opacity-75" onClick={() => addItem(si)}><Plus className="w-3 h-3" /> Add item</button>}
      </div>;
    })}
    {grouped && <button type="button" className="inline-flex items-center gap-1 self-start rounded-full px-2 py-1 font-body text-body-sm font-medium opacity-85 hover:bg-light-surface-container dark:hover:bg-dark-surface-container" onClick={() => onChange([...sections, { id: id(), title: '', items: [{ id: id(), text: '', done: false, subtasks: [] }] }])}><Plus className="w-4 h-4" /> Add section</button>}
  </div>;
}
export const DailyJournalView: React.FC<DailyJournalViewProps> = ({
  dateKey,
  entry,
  inputMode,
  canHandwrite,
  pencilTool,
  onChangePencilTool,
  onSelectDateKey,
  onJumpToday,
  onOpenCalendar,
  onToggleMealSource,
  onChangeMealText,
  onToggleMedTaken,
  onToggleMedOptional,
  onChangeOptionalMedLabel,
  onToggleOptionalMedTaken,
  onChangeMedLabel,
  onChangeMealImage,
  onOpenMealImage,
  onRemoveMealImage,
  onChangeNotes,
  onChangeFeelings,
  onChangeTodos,
  onChangeTodosAll,
  onChangeSmoking,
  onMoveTodoToTomorrow,
  onMoveTodoToYesterday,
  onClearDay,
  onChangeGratitude,
  onChangeHappyMoment,
  onChangeStrokes,
  onClearCanvases,
}) => {
  const [editingMedSlot, setEditingMedSlot] = useState<MealSlotKey | null>(null);
  const [editingMedValue, setEditingMedValue] = useState('');
  const [editingOptionalMedSlot, setEditingOptionalMedSlot] = useState<MealSlotKey | null>(null);
  const [editingOptionalMedValue, setEditingOptionalMedValue] = useState('');
  const medClickTimer = useRef<number | null>(null);
  const medLongPressTimer = useRef<number | null>(null);
  const suppressMedClick = useRef(false);
  const [dateInput, setDateInput] = useState(() => formatSlashDate(dateKey));
  const [strokeHistory, setStrokeHistory] = useState<('notes' | 'highlight')[]>([]);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [medNotice, setMedNotice] = useState('');

  useEffect(() => {
    setEditingMedSlot(null);
    setEditingOptionalMedSlot(null);
    setDateInput(formatSlashDate(dateKey));
    setStrokeHistory([]);
    setConfirmingClear(false);
    setPreviewImage(null);
  }, [dateKey]);

  useEffect(() => {
    if (!confirmingClear) return;
    const timer = window.setTimeout(() => setConfirmingClear(false), 3000);
    return () => window.clearTimeout(timer);
  }, [confirmingClear]);

  useEffect(() => {
    if (!medNotice) return;
    const timer = window.setTimeout(() => setMedNotice(''), 2200);
    return () => window.clearTimeout(timer);
  }, [medNotice]);

  const startEditingMed = (slot: MealSlotKey, currentLabel: string) => {
    setEditingMedSlot(slot);
    setEditingMedValue(currentLabel);
  };

  const startEditingOptionalMed = (slot: MealSlotKey, currentLabel: string) => {
    setEditingOptionalMedSlot(slot);
    setEditingOptionalMedValue(currentLabel);
  };

  const commitEditingMed = (slot: MealSlotKey, fallbackLabel: string) => {
    const trimmed = editingMedValue.trim();
    onChangeMedLabel(slot, trimmed || fallbackLabel);
    setEditingMedSlot(null);
  };

  const commitEditingOptionalMed = (slot: MealSlotKey) => {
    onChangeOptionalMedLabel(slot, editingOptionalMedValue.trim());
    setEditingOptionalMedSlot(null);
  };

  const clearMedPressTimers = () => {
    if (medClickTimer.current !== null) window.clearTimeout(medClickTimer.current);
    if (medLongPressTimer.current !== null) window.clearTimeout(medLongPressTimer.current);
    medClickTimer.current = null;
    medLongPressTimer.current = null;
  };

  const queueMedToggle = (toggle: () => void) => {
    if (suppressMedClick.current) {
      suppressMedClick.current = false;
      return;
    }
    if (medClickTimer.current !== null) window.clearTimeout(medClickTimer.current);
    medClickTimer.current = window.setTimeout(() => {
      medClickTimer.current = null;
      toggle();
    }, 220);
  };

  const startMedLongPress = (edit: () => void) => {
    clearMedPressTimers();
    medLongPressTimer.current = window.setTimeout(() => {
      suppressMedClick.current = true;
      medLongPressTimer.current = null;
      edit();
    }, 550);
  };

  const commitDateInput = () => {
    const parsed = parseSlashDateInput(dateInput);
    if (parsed) {
      onSelectDateKey(parsed);
      setDateInput(formatSlashDate(parsed));
    } else {
      setDateInput(formatSlashDate(dateKey));
    }
  };

  const handleCanvasStrokesChange = (
    target: 'notes' | 'highlight',
    nextStrokes: Stroke[]
  ) => {
    const prevLen = entry.strokes[target].length;
    if (nextStrokes.length > prevLen) {
      setStrokeHistory((prev) => [...prev, target]);
    }
    setConfirmingClear(false);
    onChangeStrokes(target, nextStrokes);
  };

  const canUndoStroke =
    entry.strokes.notes.length > 0 || entry.strokes.highlight.length > 0;

  const handleUndoStroke = () => {
    if (!canUndoStroke) return;
    let target: 'notes' | 'highlight' | undefined;
    const nextHistory = [...strokeHistory];
    while (nextHistory.length > 0) {
      const candidate = nextHistory.pop()!;
      if (entry.strokes[candidate].length > 0) {
        target = candidate;
        break;
      }
    }
    if (!target) {
      target = entry.strokes.notes.length > 0 ? 'notes' : 'highlight';
    }
    setStrokeHistory(nextHistory);
    setConfirmingClear(false);
    onChangeStrokes(target, entry.strokes[target].slice(0, -1));
  };

  const handleClearClick = () => {
    if (!canUndoStroke) return;
    if (!confirmingClear) {
      setConfirmingClear(true);
      return;
    }
    setStrokeHistory([]);
    setConfirmingClear(false);
    onClearCanvases();
  };

  const isPencil = canHandwrite && inputMode === 'pencil';
  const tactileMotion =
    'transition-[transform,background-color,color,border-color,opacity,box-shadow] duration-state-change ease-state-change active:scale-[0.97] disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60';
  const slashDate = formatSlashDate(dateKey);
  const weekdayFull = getWeekdayFull(dateKey);
  const weekdayShort = getWeekdayShort(dateKey);
  const isToday = dateKey === getTodayDateKey();
  const loggedMealsCount = CORE_MEAL_KEYS.filter(
    (key) =>
      Boolean(entry.meals[key].text.trim()) || entry.meals[key].source !== null
  ).length;
  const smokingValues = entry.smoking ?? { am: 0, noon: 0, pm: 0, bedtime: 0 };
  const smokingTotal = Object.values(smokingValues).reduce((sum, value) => sum + (Number(value) || 0), 0);
  const todos = entry.todos ?? [];
  const updateTodo = (next: TodoSection[]) => onChangeTodos(next);

  return (
    <>
      {medNotice && (
        <div role="status" className="fixed top-20 left-1/2 z-40 -translate-x-1/2 rounded-full bg-light-surface-container-high/95 dark:bg-dark-surface-container-high/95 px-4 py-2 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface shadow-md backdrop-blur-sm">
          {medNotice}
        </div>
      )}
      {/* Date Quick Bar — Desktop / iPad */}
      <div className="hidden md:flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={() => onSelectDateKey(shiftDateKey(dateKey, -1))}
            aria-label="Previous day"
            title="Previous day"
            className={`w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high ${tactileMotion}`}
          >
            <ChevronLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => { if (confirm('Delete all records for this day?')) onClearDay(); }} aria-label="Delete this day" title="Delete this day"
            className={`w-8 h-8 rounded-full inline-flex items-center justify-center border border-light-error/40 text-light-error hover:bg-light-error-container ${tactileMotion}`}>
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>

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

          <button
            type="button"
            onClick={() => onSelectDateKey(shiftDateKey(dateKey, 1))}
            aria-label="Next day"
            title="Next day"
            className={`w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high ${tactileMotion}`}
          >
            <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </button>
          {!isToday && (
            <button
              type="button"
              onClick={onJumpToday}
              className={`inline-flex items-center justify-center gap-1.5 px-gutter-sm py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90 ${tactileMotion} whitespace-nowrap`}
            >
              <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-label text-label-sm">Back to Today</span>
            </button>
          )}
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

          <button
            type="button"
            onClick={onOpenCalendar}
            className={`shrink-0 inline-flex items-center justify-center gap-1.5 px-gutter-sm py-1 rounded-full bg-light-secondary-container/75 dark:bg-dark-secondary-container/75 text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-secondary/25 dark:border-dark-secondary/25 hover:bg-light-secondary-container dark:hover:bg-dark-secondary-container ${tactileMotion} whitespace-nowrap`}
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-label text-label-sm">Pick Past Date</span>
          </button>
          <button type="button" onClick={() => { if (confirm('Delete all records for this day?')) onClearDay(); }} aria-label="Delete this day" title="Delete this day"
            className={`w-7 h-7 rounded-full inline-flex items-center justify-center border border-light-error/40 text-light-error hover:bg-light-error-container ${tactileMotion}`}>
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Date Bar — Mobile */}
      <div className="flex md:hidden items-center justify-between gap-gutter-xs">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={() => onSelectDateKey(shiftDateKey(dateKey, -1))}
            aria-label="Previous day"
            className={`w-7 h-7 rounded-full inline-flex items-center justify-center border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface ${tactileMotion} shrink-0`}
          >
            <ChevronLeft className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <span className="font-mono text-mono-md tabular-nums text-light-on-surface dark:text-dark-on-surface whitespace-nowrap px-0.5">
            {slashDate}
          </span>
          <button
            type="button"
            onClick={() => onSelectDateKey(shiftDateKey(dateKey, 1))}
            aria-label="Next day"
            className={`w-7 h-7 rounded-full inline-flex items-center justify-center border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface ${tactileMotion} shrink-0`}
          >
            <ChevronRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap ml-0.5">
            {weekdayShort}
          </span>
          {!isToday && (
            <button
              type="button"
              onClick={onJumpToday}
              className={`px-2 py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90 font-label text-label-sm ${tactileMotion} whitespace-nowrap`}
            >
              Back to Today
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCalendar}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface font-label text-label-sm ${tactileMotion} whitespace-nowrap`}
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Past</span>
          </button>
        </div>
      </div>

      {/* Combined Two-Column Daily Journal Spread (Landscape / Desktop) & Stacked Sheet (Mobile) */}
      <section className="flex-1 flex flex-col">
        <article className="flex-1 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm sm:p-gutter-md lg:p-gutter-lg grid grid-cols-1 relative md:grid-cols-2 md:grid-rows-[repeat(7,auto)_1fr] gap-gutter-md lg:gap-gutter-lg md:gap-x-8 lg:gap-x-12 items-stretch md:before:absolute md:before:inset-y-gutter-md lg:before:inset-y-gutter-lg md:before:left-1/2 md:before:border-l md:before:border-light-outline-variant md:dark:before:border-dark-outline-variant">
          {/* Left Column: DATE, WEEKDAY, MEALS & MEDS + * What I Did Today */}
          <div className="min-w-0 flex flex-col gap-gutter-md lg:gap-gutter-lg">
            {/* DATE / WEEKDAY Header (Desktop / iPad Spread) */}
            <header className="hidden md:flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-xs shrink-0">
              <div className="flex items-baseline justify-start gap-1.5 min-w-0">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                  DATE
                </span>
                <input
                  type="text"
                  value={dateInput}
                  readOnly
                  aria-readonly="true"
                  title="Use the day buttons or Pick Past Date to change the date"
                  aria-label="Date"
                  className="w-32 lg:w-36 min-w-0 bg-transparent border-0 border-b border-light-outline-variant dark:border-dark-outline-variant focus:border-light-primary dark:focus:border-dark-primary px-0 py-0 font-mono text-mono-md tabular-nums text-light-on-surface dark:text-dark-on-surface focus:ring-0 transition-colors"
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
                  className="w-24 lg:w-28 min-w-0 text-left bg-transparent border-0 border-b border-light-outline-variant dark:border-dark-outline-variant px-0 py-0 font-mono text-mono-sm uppercase text-light-on-surface dark:text-dark-on-surface focus:ring-0"
                />
              </div>
            </header>

            {/* MEALS & MEDS Table */}
            <div className="shrink-0 border-t border-light-outline dark:border-dark-outline flex flex-col md:grid md:row-span-5 md:grid-rows-subgrid md:gap-y-0">
              {/* Table Header */}
              <div className="grid grid-cols-[56px_minmax(0,1fr)_minmax(96px,.85fr)_minmax(92px,.75fr)] sm:grid-cols-[62px_minmax(0,1.1fr)_minmax(104px,.85fr)_minmax(100px,.75fr)] md:grid-cols-[62px_minmax(0,1.15fr)_minmax(110px,.9fr)_minmax(104px,.75fr)] lg:grid-cols-[70px_minmax(0,1.2fr)_minmax(132px,1fr)_minmax(116px,.8fr)] border-b border-light-outline-variant dark:border-dark-outline-variant py-gutter-xs">
                <div />
                <div className="pl-gutter-xs sm:pl-gutter-sm pr-gutter-xs border-l border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                      MEALS
                    </span>
                    <span
                      title="Required"
                      aria-label="Required"
                      className="inline-flex items-center text-light-tertiary dark:text-dark-tertiary shrink-0"
                    >
                      <Pencil className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                    </span>
                  </div>
                  <span
                    className={`font-mono text-mono-sm tabular-nums whitespace-nowrap ${
                      loggedMealsCount === 3
                        ? 'text-light-secondary dark:text-dark-secondary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {loggedMealsCount}/3
                  </span>
                </div>
                <div className="pl-gutter-xs sm:pl-gutter-sm border-l border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-1 min-w-0">
                  <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                    MEDS
                  </span>
                  <span
                    title="Synced across days"
                    aria-label="Synced"
                    className="inline-flex items-center text-light-outline dark:text-dark-outline shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                  </span>
                </div>
                <div className="pl-1 border-l border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center min-w-0">
                  <span className="font-label text-[10px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant text-center leading-tight">Optional med</span>
                </div>
              </div>

              {MEAL_ROWS.map((row, idx) => {
                const slot = entry.meals[row.key];
                const isLast = idx === MEAL_ROWS.length - 1;
                return (
                  <div
                    key={row.key}
                    className={`grid grid-cols-[56px_minmax(0,1fr)_minmax(96px,.85fr)_minmax(92px,.75fr)] sm:grid-cols-[62px_minmax(0,1.1fr)_minmax(104px,.85fr)_minmax(100px,.75fr)] md:grid-cols-[62px_minmax(0,1.15fr)_minmax(110px,.9fr)_minmax(104px,.75fr)] lg:grid-cols-[70px_minmax(0,1.2fr)_minmax(132px,1fr)_minmax(116px,.8fr)] ${
                      !isLast
                        ? 'border-b border-light-outline-variant dark:border-dark-outline-variant'
                        : 'border-b border-light-outline dark:border-dark-outline'
                    } py-gutter-sm lg:py-gutter-md items-start`}
                  >
                    <div className="pt-0.5 pr-1 min-w-0">
                      <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                        {row.label}
                      </span>
                    </div>

                    <div className="pl-gutter-xs sm:pl-gutter-sm pr-gutter-xs border-l border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs md:gap-gutter-sm min-w-0">
                      <div className="flex flex-wrap items-center gap-1 md:gap-gutter-xs">
                        {MEAL_SOURCES.map((src) => {
                          const active = slot.source === src;
                          return (
                            <button
                              key={src}
                              type="button"
                              onClick={() => onToggleMealSource(row.key, src)}
                              className={`px-2 md:px-gutter-sm py-0.5 rounded-full border font-label text-label-sm ${tactileMotion} whitespace-nowrap shrink-0 ${
                                active
                                  ? 'border-light-secondary/45 dark:border-dark-secondary/45 bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container shadow-2xs'
                                  : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container/80 dark:hover:bg-dark-surface-container-high/80'
                              }`}
                            >
                              {src}
                            </button>
                          );
                        })}
                      </div>

                      <EditableJournalText
                        value={slot.text}
                        onChange={(value) => onChangeMealText(row.key, value)}
                        ariaLabel={row.ariaLabel}
                        placeholder={row.placeholder}
                        className="w-full min-w-0 bg-transparent border-0 p-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-0"
                      />
                      <div className="flex items-center gap-2 min-h-5 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <label className="inline-flex items-center gap-1 cursor-pointer" title="Add meal image">
                          <ImagePlus className="w-4 h-4" aria-hidden="true" />
                          <input className="sr-only" type="file" accept="image/*" onChange={(e) => void onChangeMealImage(row.key, e.target.files?.[0] ?? null)} />
                        </label>
                        {slot.imageUrl && <>
                          <button type="button" onClick={async () => setPreviewImage(await onOpenMealImage(row.key, slot.imageUrl ?? ''))} aria-label={`Open ${row.label} meal image`} className="text-xs underline">view image</button>
                          <button type="button" onClick={() => onRemoveMealImage(row.key)} aria-label={`Remove ${row.label} meal image`}><X className="w-3 h-3" /></button>
                        </>}
                      </div>
                    </div>

                    <div className="pl-gutter-xs sm:pl-gutter-sm border-l border-light-outline-variant dark:border-dark-outline-variant flex items-start justify-between gap-1.5 min-w-0">
                      {editingMedSlot === row.key ? (
                        <AutoResizeTextarea
                          value={editingMedValue}
                          maxLength={80}
                          autoFocus
                          onFocus={(e) => {
                            const len = e.currentTarget.value.length;
                            e.currentTarget.setSelectionRange(0, len);
                          }}
                          onChange={(e) => setEditingMedValue(e.target.value)}
                          onBlur={() => commitEditingMed(row.key, slot.medLabel)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                              e.preventDefault();
                              commitEditingMed(row.key, slot.medLabel);
                            } else if (e.key === 'Escape') {
                              setEditingMedSlot(null);
                            }
                          }}
                          aria-label={`Edit ${row.label} medication name`}
                          className="flex-1 min-w-0 w-full bg-transparent border-0 border-b border-light-primary dark:border-dark-primary px-0 py-0 font-body text-body-md leading-snug text-light-on-surface dark:text-dark-on-surface focus:ring-0 break-words [overflow-wrap:anywhere]"
                        />
                      ) : (
                        <>
                        <button
                          type="button"
                          onClick={() => queueMedToggle(() => {
                            const next = !slot.medTaken;
                            onToggleMedTaken(row.key);
                            setMedNotice(next ? '已完成' : '已取消完成');
                          })}
                          onDoubleClick={() => { clearMedPressTimers(); startEditingMed(row.key, slot.medLabel); }}
                          onPointerDown={() => startMedLongPress(() => startEditingMed(row.key, slot.medLabel))}
                          onPointerUp={clearMedPressTimers}
                          onPointerLeave={clearMedPressTimers}
                          aria-pressed={slot.medTaken}
                          title={slot.medTaken ? '已完成，点击取消完成' : '点击标记完成，双击或长按修改'}
                          className={`flex-1 min-w-0 text-left font-body text-body-md leading-snug text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface whitespace-pre-wrap break-words [overflow-wrap:anywhere] transition-colors ${slot.medTaken ? 'line-through decoration-2 opacity-60' : ''}`}
                        >
                          {slot.medLabel}
                        </button>
                        </>
                      )}
                    </div>
                    <div className="pl-1 border-l border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-1 min-w-0">
                      {editingOptionalMedSlot === row.key ? (
                        <AutoResizeTextarea
                          value={editingOptionalMedValue}
                          autoFocus
                          onChange={(e) => setEditingOptionalMedValue(e.target.value)}
                          onBlur={() => commitEditingOptionalMed(row.key)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); commitEditingOptionalMed(row.key); }
                            else if (e.key === 'Escape') setEditingOptionalMedSlot(null);
                          }}
                          aria-label={`${row.label} optional medication name`}
                          className="w-full min-w-0 bg-transparent border-0 p-0 font-body text-body-md leading-snug text-light-on-surface-variant dark:text-dark-on-surface-variant focus:ring-0 whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
                        />
                      ) : (
                        <>
                        <button
                          type="button"
                          onClick={() => queueMedToggle(() => {
                            if (!slot.optionalMedLabel?.trim()) return;
                            const next = !slot.optionalMedTaken;
                            onToggleOptionalMedTaken(row.key);
                            setMedNotice(next ? '已完成' : '已取消完成');
                          })}
                          onDoubleClick={() => { clearMedPressTimers(); startEditingOptionalMed(row.key, slot.optionalMedLabel ?? ''); }}
                          onPointerDown={() => startMedLongPress(() => startEditingOptionalMed(row.key, slot.optionalMedLabel ?? ''))}
                          onPointerUp={clearMedPressTimers}
                          onPointerLeave={clearMedPressTimers}
                          aria-pressed={slot.optionalMedTaken}
                          title={slot.optionalMedTaken ? '已完成，点击取消完成' : '点击标记完成，双击或长按修改'}
                          className={`w-full min-w-0 text-left bg-transparent border-0 p-0 font-body text-body-md leading-snug text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${slot.optionalMedTaken ? 'line-through decoration-2 opacity-60' : ''}`}
                        >
                          {slot.optionalMedLabel || '无'}
                        </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex-none flex flex-col gap-2 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 pt-3">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md italic text-light-on-surface dark:text-dark-on-surface">* Smoking</h2>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Total: {smokingTotal}</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {([['am', 'AM'], ['noon', 'NOON'], ['pm', 'PM'], ['bedtime', 'BEDTIME']] as const).map(([slot, label]) => (
                  <label key={slot} className="flex flex-col items-center gap-1 text-center font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {label}
                    <input type="text" inputMode="numeric" pattern="[0-9]*" value={smokingValues[slot]} onChange={(e) => { const digits = e.target.value.replace(/\D/g, "").slice(0, 2); onChangeSmoking(slot, digits === "" ? 0 : Number(digits)); }} className="w-full rounded-md border border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-transparent px-2 py-1 font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-center focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary" />
                  </label>
                ))}
              </div>
            </div>

            {/* * What I Did Today */}
            <div className="flex-none min-h-[360px] flex flex-col gap-gutter-xs min-w-0">
              <div className="flex items-baseline justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs shrink-0">
                <h2 className="font-headline text-headline-md italic text-light-on-surface dark:text-dark-on-surface">
                  * What I Did Today
                </h2>
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                  NOTES
                </span>
              </div>
              <div className="relative flex-none min-h-[300px] paper-dot-grid rounded-md p-gutter-xs md:p-gutter-sm flex flex-col gap-2">
                <TodoEditor key={dateKey} grouped={supportsTodoSections(dateKey)} sections={todos} onChange={updateTodo} onChangeAll={onChangeTodosAll} onMoveItem={onMoveTodoToTomorrow} onMovePreviousItem={onMoveTodoToYesterday} />
                <EditableJournalText
                  allowFlexGrow minHeightPx={204} value={entry.notes}
                  onChange={onChangeNotes} ariaLabel="What I Did Today"
                  placeholder={canHandwrite ? 'Type what you did today, or switch to Pencil in the top bar to handwrite...' : 'Type what you did today...'}
                  className="w-full min-h-16 min-w-0 p-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface leading-relaxed"
                />
                <HandwritingCanvas
                  active={isPencil}
                  tool={pencilTool}
                  strokes={entry.strokes.notes}
                  onChangeStrokes={(s) => handleCanvasStrokesChange('notes', s)}
                  ariaLabel="Handwriting layer for What I Did Today"
                />
              </div>
            </div>

          </div>

          {/* Right Column: * Gratitude Journal 01-04 + * One Happy Moment */}
          <div className="min-w-0 flex flex-col gap-gutter-md lg:gap-gutter-lg">
            {/* * Gratitude Journal (01-04) */}
            <div className="flex-none flex flex-col gap-gutter-sm min-w-0">
              <div className="flex items-baseline justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-headline-md italic text-light-on-surface dark:text-dark-on-surface">
                  * Gratitude Journal
                </h2>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                  01-04
                </span>
              </div>

              <div className="flex flex-col gap-gutter-md pt-gutter-xs">
                {entry.gratitude.slice(0, 4).map((val, idx) => {
                  const num = String(idx + 1).padStart(2, '0');
                  return (
                    <div
                      key={num}
                      className="flex items-start gap-gutter-sm md:gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs md:items-center md:py-gutter-sm md:last:border-light-outline md:dark:last:border-dark-outline min-w-0"
                    >
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums pt-[3px] md:pt-0 shrink-0">
                        {num}
                      </span>
                      <div className="flex-1 min-w-0">
                        <EditableJournalText
                          value={val} onChange={(value) => onChangeGratitude(idx, value)}
                          placeholder={`Add gratitude ${num}...`} ariaLabel={`Gratitude ${num}`}
                          className="w-full min-w-0 bg-transparent border-0 p-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-0"
                        />
                        {idx === 3 && entry.gratitude[4]?.trim() && (
                          <details className="mt-gutter-xs text-body-sm">
                            <summary className="cursor-pointer">Previous fifth entry</summary>
                            <p className="whitespace-pre-wrap break-words">{entry.gratitude[4]}</p>
                          </details>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex-none min-h-[300px] flex flex-col gap-gutter-xs min-w-0">
              <div className="flex items-baseline justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-headline-md italic">* Feelings</h2>
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">MOOD</span>
              </div>
              <div className="relative flex-1 min-h-[250px] paper-dot-grid rounded-md p-gutter-xs md:p-gutter-sm flex flex-col">
                <EditableJournalText allowFlexGrow minHeightPx={230} value={entry.feelings ?? ''} onChange={onChangeFeelings} ariaLabel="Feelings" placeholder="How are you feeling today?" className="w-full flex-1 bg-transparent border-0 p-0 font-body text-body-md leading-relaxed" />
              </div>
            </div>

            {/* * One Happy Moment */}
            <div className="flex-none min-h-[190px] flex flex-col gap-gutter-xs min-w-0">
              <div className="flex items-baseline justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs shrink-0">
                <h2 className="font-headline text-headline-md italic text-light-on-surface dark:text-dark-on-surface">
                  * One Happy Moment
                </h2>
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                  HIGHLIGHT
                </span>
              </div>
              <div className="relative flex-1 min-h-[140px] paper-dot-grid rounded-md p-gutter-xs md:p-gutter-sm flex flex-col">
                <EditableJournalText
                  allowFlexGrow minHeightPx={110} value={entry.happyMoment} onChange={onChangeHappyMoment}
                  ariaLabel="One Happy Moment"
                  placeholder={canHandwrite ? "Capture today's happiest moment, or switch to Pencil to sketch..." : "Capture today's happiest moment..."}
                  className="w-full flex-1 min-w-0 p-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface leading-relaxed"
                />
                <HandwritingCanvas
                  active={isPencil}
                  tool={pencilTool}
                  strokes={entry.strokes.highlight}
                  onChangeStrokes={(s) => handleCanvasStrokesChange('highlight', s)}
                  ariaLabel="Handwriting layer for One Happy Moment"
                />
              </div>
            </div>
          </div>
        </article>
      </section>

      {previewImage && <div className="fixed inset-0 z-50 bg-black/50 p-4 flex items-center justify-center" role="dialog" aria-label="Meal image preview" onClick={() => setPreviewImage(null)}>
        <div className="relative max-h-[90vh] max-w-[90vw] rounded-lg bg-light-surface p-2" onClick={(e) => e.stopPropagation()}>
          <button type="button" aria-label="Close meal image" onClick={() => setPreviewImage(null)} className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white"><X className="w-4 h-4" /></button>
          <img src={previewImage} alt="Meal" className="max-h-[86vh] max-w-[86vw] object-contain" />
        </div>
      </div>}

      {/* Floating Pencil Dock */}
      {isPencil && (
        <div
          role="toolbar"
          aria-label="Pencil Tools"
          className="animate-dock-in fixed bottom-5 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-24px)] flex items-center gap-1 sm:gap-gutter-xs md:gap-gutter-sm px-2.5 sm:px-gutter-md py-gutter-xs sm:py-gutter-sm rounded-full bg-light-surface-container-high/95 dark:bg-dark-surface-container-high/95 backdrop-blur-sm border border-light-outline-variant dark:border-dark-outline-variant shadow-md"
        >
          <button
            type="button"
            title="Pen"
            aria-label="Pen"
            onClick={() => onChangePencilTool('pen')}
            className={`inline-flex items-center gap-gutter-xs px-2.5 sm:px-gutter-sm py-gutter-xs rounded-full ${tactileMotion} whitespace-nowrap shrink-0 ${
              pencilTool === 'pen'
                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-xs'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-highest/60'
            }`}
          >
            <Pen className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline font-label text-label-sm">Pen</span>
          </button>

          <button
            type="button"
            title="Highlighter"
            aria-label="Highlighter"
            onClick={() => onChangePencilTool('highlighter')}
            className={`inline-flex items-center gap-gutter-xs px-2.5 sm:px-gutter-sm py-gutter-xs rounded-full ${tactileMotion} whitespace-nowrap shrink-0 ${
              pencilTool === 'highlighter'
                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-xs'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-highest/60'
            }`}
          >
            <Highlighter className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline font-label text-label-sm">Highlighter</span>
          </button>

          <button
            type="button"
            title="Eraser"
            aria-label="Eraser"
            onClick={() => onChangePencilTool('eraser')}
            className={`inline-flex items-center gap-gutter-xs px-2.5 sm:px-gutter-sm py-gutter-xs rounded-full ${tactileMotion} whitespace-nowrap shrink-0 ${
              pencilTool === 'eraser'
                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-xs'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-highest/60'
            }`}
          >
            <Eraser className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline font-label text-label-sm">Eraser</span>
          </button>

          <span
            className="w-px h-5 bg-light-outline-variant dark:bg-dark-outline-variant shrink-0"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={handleUndoStroke}
            disabled={!canUndoStroke}
            title="Undo last stroke"
            aria-label="Undo last stroke"
            className={`inline-flex items-center gap-gutter-xs px-2.5 sm:px-gutter-sm py-gutter-xs rounded-full ${tactileMotion} whitespace-nowrap shrink-0 ${
              canUndoStroke
                ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-highest'
                : 'text-light-outline/50 dark:text-dark-outline/50 cursor-not-allowed'
            }`}
          >
            <Undo2 className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline font-label text-label-sm">Undo</span>
          </button>

          <button
            type="button"
            onClick={handleClearClick}
            disabled={!canUndoStroke}
            title={confirmingClear ? 'Confirm clear strokes' : 'Clear strokes'}
            aria-label={confirmingClear ? 'Confirm clear strokes' : 'Clear strokes'}
            className={`sm:min-w-[92px] inline-flex items-center justify-center gap-gutter-xs px-2.5 sm:px-gutter-sm py-gutter-xs rounded-full ${tactileMotion} whitespace-nowrap shrink-0 ${
              !canUndoStroke
                ? 'text-light-outline/50 dark:text-dark-outline/50 cursor-not-allowed'
                : confirmingClear
                  ? 'bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error shadow-xs'
                  : 'text-light-error dark:text-dark-error hover:bg-light-error-container dark:hover:bg-dark-error-container'
            }`}
          >
            <Trash2 className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className={`${confirmingClear ? 'inline' : 'hidden sm:inline'} font-label text-label-sm`}>
              {confirmingClear ? 'Confirm?' : 'Clear'}
            </span>
          </button>
        </div>
      )}
    </>
  );
};