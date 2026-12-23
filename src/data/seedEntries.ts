import { DailyJournalEntry, DefaultMedLabels, Stroke } from '../types/journal';

export const INITIAL_MED_LABELS: DefaultMedLabels = {
  am: 'Vit D',
  noon: 'Fish Oil',
  pm: 'Night',
  bedtime: 'Bedtime',
};

export function createEmptyEntry(
  dateKey: string,
  medLabels: DefaultMedLabels = INITIAL_MED_LABELS
): DailyJournalEntry {
  return {
    dateKey,
    meals: {
      am: { source: null, text: '', medLabel: medLabels.am, medTaken: false, medOptional: false, imageUrl: null },
      noon: { source: null, text: '', medLabel: medLabels.noon, medTaken: false, medOptional: false, imageUrl: null },
      pm: { source: null, text: '', medLabel: medLabels.pm, medTaken: false, medOptional: false, imageUrl: null },
      bedtime: { source: null, text: '', medLabel: medLabels.bedtime, medTaken: false, medOptional: false, optionalMedLabel: '', optionalMedTaken: false, imageUrl: null },
    },
    notes: '',
    feelings: '',
    todos: [],
    smoking: { am: 0, noon: 0, pm: 0, bedtime: 0 },
    gratitude: ['', '', '', '', ''],
    happyMoment: '',
    strokes: {
      notes: [],
      highlight: [],
    },
  };
}

const sampleHandwrittenStroke = (offsetX = 0, offsetY = 0): Stroke[] => [
  {
    tool: 'pen',
    points: [
      { x: 24 + offsetX, y: 280 + offsetY, pressure: 0.55 },
      { x: 46 + offsetX, y: 266 + offsetY, pressure: 0.65 },
      { x: 74 + offsetX, y: 274 + offsetY, pressure: 0.6 },
      { x: 108 + offsetX, y: 260 + offsetY, pressure: 0.55 },
      { x: 148 + offsetX, y: 272 + offsetY, pressure: 0.5 },
    ],
  },
];

export const SEED_ENTRIES: Record<string, DailyJournalEntry> = {
  '2026-12-02': {
    dateKey: '2026-12-02',
    meals: {
      am: { source: 'Home', text: 'Avocado toast', medLabel: 'Vit D', medTaken: true },
      noon: { source: 'Out', text: 'Pasta', medLabel: 'Fish Oil', medTaken: true },
      pm: { source: 'Home', text: 'Vegetable soup', medLabel: 'Night', medTaken: true },
      bedtime: { source: 'Home', text: 'Chamomile tea', medLabel: 'Bedtime', medTaken: true },
    },
    notes:
      'Picked up a new dot-grid refill and tested fountain pen inks while mapping out December goals.',
    gratitude: [
      'Package arrived right on time',
      'Smooth paper feel with zero bleed',
      '',
      '',
      '',
    ],
    happyMoment: 'Testing smooth new paper with a fresh nib.',
    strokes: {
      notes: sampleHandwrittenStroke(12, 10),
      highlight: [],
    },
  },
  '2026-12-05': {
    dateKey: '2026-12-05',
    meals: {
      am: { source: 'Home', text: 'Hot latte', medLabel: 'Vit D', medTaken: true },
      noon: { source: 'Out', text: 'Teishoku set', medLabel: 'Fish Oil', medTaken: true },
      pm: { source: 'Takeout', text: 'Salad bowl', medLabel: 'Night', medTaken: false },
      bedtime: { source: null, text: 'Wind down & stretch', medLabel: 'Bedtime', medTaken: false },
    },
    notes:
      'Visited the bookbinding & paper craft exhibition at the museum and took layout notes.',
    gratitude: [
      'Quiet galleries all afternoon',
      'Found two favorite postcards',
      '',
      '',
      '',
    ],
    happyMoment: 'Sitting in the museum cafe with winter sunlight.',
    strokes: {
      notes: [],
      highlight: [],
    },
  },
  '2026-12-08': {
    dateKey: '2026-12-08',
    meals: {
      am: { source: 'Home', text: 'Oatmeal', medLabel: 'Vit D', medTaken: true },
      noon: { source: 'Takeout', text: 'Beef bowl', medLabel: 'Fish Oil', medTaken: true },
      pm: {
        source: 'Home',
        text: 'Mulled wine & roast chicken',
        medLabel: 'Night',
        medTaken: true,
      },
      bedtime: { source: 'Home', text: 'Warm water', medLabel: 'Bedtime', medTaken: true },
    },
    notes:
      'Wrapped up year-end tasks and swapped in a warm desk lamp for evening journaling.',
    gratitude: [
      'Project review passed smoothly',
      'Cozy warm room at night',
      '',
      '',
      '',
    ],
    happyMoment: 'Simmering spiced mulled wine after work.',
    strokes: {
      notes: sampleHandwrittenStroke(0, 0),
      highlight: [],
    },
  },
  '2026-12-12': {
    dateKey: '2026-12-12',
    meals: {
      am: { source: 'Home', text: 'Soy milk & pastry', medLabel: 'Vit D', medTaken: true },
      noon: { source: 'Home', text: 'Tomato egg noodles', medLabel: 'Fish Oil', medTaken: true },
      pm: { source: 'Out', text: 'Hot pot', medLabel: 'Night', medTaken: true },
      bedtime: { source: 'Home', text: 'Herbal tea', medLabel: 'Bedtime', medTaken: true },
    },
    notes: 'Weekend reset: fresh linen sheets and reorganized the bookshelf by color.',
    gratitude: [
      'Crisp sunny winter morning',
      'Tidy, calm room',
      '',
      '',
      '',
    ],
    happyMoment: 'Crawling into sun-warmed sheets after a hot shower.',
    strokes: {
      notes: [],
      highlight: [],
    },
  },
  '2026-12-15': {
    dateKey: '2026-12-15',
    meals: {
      am: { source: 'Home', text: 'Pour-over & croissant', medLabel: 'Vit D', medTaken: true },
      noon: { source: 'Takeout', text: 'Salmon poke bowl', medLabel: 'Fish Oil', medTaken: true },
      pm: { source: 'Out', text: 'Bistro dinner', medLabel: 'Night', medTaken: true },
      bedtime: { source: null, text: 'Early lights out', medLabel: 'Bedtime', medTaken: true },
    },
    notes:
      'Dinner with friends in the old quarter, planning our spring trip to Kyoto and picking up vintage journal stickers.',
    gratitude: [
      'Warm chestnut cake from a friend',
      'Caught the sunset on the walk over',
      'Locked in our spring travel dates',
      '',
      '',
    ],
    happyMoment: 'Walking home under warm streetlamps with a light heart.',
    strokes: {
      notes: sampleHandwrittenStroke(20, -20),
      highlight: [],
    },
  },
  '2026-12-16': {
    dateKey: '2026-12-16',
    meals: {
      am: {
        source: 'Home',
        text: 'Pour-over coffee + whole wheat toast',
        medLabel: 'Vit D',
        medTaken: true,
      },
      noon: {
        source: 'Takeout',
        text: 'Teriyaki chicken soba',
        medLabel: 'Fish Oil',
        medTaken: true,
      },
      pm: {
        source: null,
        text: '',
        medLabel: 'Night',
        medTaken: false,
      },
      bedtime: {
        source: null,
        text: '',
        medLabel: 'Bedtime',
        medTaken: false,
      },
    },
    notes:
      '1. Refined Aurora journal app layout with calendar overview and daily tracking.\n2. Read Chapter 4 of "Designing Design" in the afternoon sun and jotted down layout notes.\n3. Planning a simple tomato beef stew for dinner and an early night.',
    gratitude: [
      'Warm morning sunlight streaming across my desk',
      'A colleague surprised me with a hot Americano',
      'Solved the two-day layout puzzle with a clean structure',
      '',
      '',
    ],
    happyMoment:
      'Met the neighborhood orange cat sunbathing downstairs—gave it chin scratches and heard the sweetest purr.',
    strokes: {
      notes: [],
      highlight: [],
    },
  },
};
