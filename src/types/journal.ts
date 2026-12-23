export type ThemeMode = 'auto' | 'light' | 'dark';

export type AppView = 'daily' | 'calendar';

export type InputMode = 'type' | 'pencil';

export type PencilTool = 'pen' | 'highlighter' | 'eraser';

export type MealSource = 'Home' | 'Takeout' | 'Out' | null;

export type MealSlotKey = 'am' | 'noon' | 'pm' | 'bedtime';

export interface MealSlot {
  source: MealSource;
  text: string;
  medLabel: string;
  medTaken: boolean;
  medOptional?: boolean;
  optionalMedLabel?: string;
  optionalMedTaken?: boolean;
  imageUrl?: string | null;
}

export interface TodoSubtask {
  id: string;
  text: string;
  done: boolean;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  subtasks?: TodoSubtask[];
  movedDirection?: 'previous' | 'next';
}

export interface TodoSection {
  id: string;
  title: string;
  items: TodoItem[];
}

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
}

export interface Stroke {
  tool: PencilTool;
  points: StrokePoint[];
}

export interface DailyJournalEntry {
  dateKey: string; // YYYY-MM-DD
  meals: {
    am: MealSlot;
    noon: MealSlot;
    pm: MealSlot;
    bedtime: MealSlot;
  };
  notes: string;
  feelings?: string;
  todos?: TodoSection[];
  smoking?: { am: number; noon: number; pm: number; bedtime: number };
  gratitude: [string, string, string, string, string];
  happyMoment: string;
  strokes: {
    notes: Stroke[];
    highlight: Stroke[];
  };
}

export interface DefaultMedLabels {
  am: string;
  noon: string;
  pm: string;
  bedtime: string;
}

export interface AuroraStoreData {
  entries: Record<string, DailyJournalEntry>;
  defaultMedLabels?: DefaultMedLabels;
}
