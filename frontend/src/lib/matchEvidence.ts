import type { MatchRecord } from '@/types/findswarm';

export interface EvidenceTag {
  label: string;
  tone: string;
}

const SIMULATION_PRESETS: { keywords: string[]; ownerAnswers: [string, string] }[] = [
  {
    keywords: ['headphone', 'sony'],
    ownerAnswers: [
      'Small silver diagonal scratch on the left earcup',
      'Dark grey soft zip pouch with a spare AUX cable inside',
    ],
  },
  {
    keywords: ['wildcraft', 'calculator', 'backpack'],
    ownerAnswers: [
      'Orange circular CSE keychain tag on the side zipper',
      'Casio fx-991EX scientific calculator and yellow spiral OS & DBMS notebook',
    ],
  },
];

const DEFAULT_OWNER_ANSWERS: [string, string] = [
  'Navy blue BESTIU lanyard strap with transparent vertical PVC sleeve',
  'Red library barcode sticker on the back and CSE-AI department',
];

const IMPOSTOR_ANSWERS: [string, string] = [
  'No marks, completely brand new',
  'Nothing else inside, just plain',
];

/**
 * Derives transparent AI match evidence badges from a cross-modal match record.
 */
export function buildEvidenceTags(match: MatchRecord): EvidenceTag[] {
  const tags: EvidenceTag[] = [];
  const text = `${match.foundTitle} ${match.lostTitle} ${match.matching_attributes.join(' ')}`.toLowerCase();

  if (text.includes('headphone') || text.includes('sony')) {
    tags.push({
      label: 'Shared Item: Headphones',
      tone: 'border-sky-400/40 bg-sky-950/60 text-sky-200',
    });
  } else if (text.includes('calculator') || text.includes('wildcraft') || text.includes('backpack')) {
    tags.push({
      label: 'Shared Item: Calculator & Bag',
      tone: 'border-sky-400/40 bg-sky-950/60 text-sky-200',
    });
  } else if (
    text.includes('id') ||
    text.includes('card') ||
    text.includes('lanyard') ||
    text.includes('wallet')
  ) {
    tags.push({
      label: 'Shared Item: Smart ID / Wallet',
      tone: 'border-sky-400/40 bg-sky-950/60 text-sky-200',
    });
  } else {
    tags.push({
      label: 'Shared Item Category',
      tone: 'border-sky-400/40 bg-sky-950/60 text-sky-200',
    });
  }

  const colorAttr = match.matching_attributes.find((a) => a.toLowerCase().includes('color'));
  if (colorAttr) {
    const cleanedColor = colorAttr.replace(/color match:\s*/i, '');
    tags.push({
      label: `Color: ${cleanedColor}`,
      tone: 'border-violet-400/40 bg-violet-950/60 text-violet-200',
    });
  } else if (text.includes('blue')) {
    tags.push({
      label: 'Color: Blue',
      tone: 'border-violet-400/40 bg-violet-950/60 text-violet-200',
    });
  } else if (text.includes('black')) {
    tags.push({
      label: 'Color: Matte Black',
      tone: 'border-violet-400/40 bg-violet-950/60 text-violet-200',
    });
  }

  if (match.lostLocation === match.foundLocation) {
    tags.push({
      label: 'Exact Campus Zone',
      tone: 'border-emerald-400/40 bg-emerald-950/60 text-emerald-200',
    });
  } else if (match.location_proximity?.toLowerCase().includes('adjacent')) {
    tags.push({
      label: 'Nearby Campus Zone',
      tone: 'border-emerald-400/40 bg-emerald-950/60 text-emerald-200',
    });
  } else {
    tags.push({
      label: 'Campus-Wide Match',
      tone: 'border-slate-600 bg-slate-800 text-slate-200',
    });
  }

  if (match.time_alignment) {
    tags.push({
      label: 'Time Window Aligned',
      tone: 'border-amber-400/40 bg-amber-950/60 text-amber-200',
    });
  }

  return tags;
}

/**
 * Returns user-facing match status copy free of internal engineering terms.
 */
export function getUserFacingMatchLabel(match: MatchRecord): string {
  if (match.status === 'RECOVERED') return 'Verified Match • Returned';
  if (match.status === 'VERIFIED') return 'Verified Match • Locker Ready';
  if (match.confidence_score > 65) return 'High-Confidence Match';
  return 'Candidate Match';
}

/**
 * Picks realistic owner or impostor verification answers for interactive hackathon demos.
 */
export function resolveSimulationAnswers(
  match: MatchRecord,
  mode: 'owner' | 'impostor'
): [string, string] {
  if (mode === 'impostor') {
    return IMPOSTOR_ANSWERS;
  }
  const text = `${match.foundTitle} ${match.lostTitle}`.toLowerCase();
  const matched = SIMULATION_PRESETS.find((preset) =>
    preset.keywords.some((kw) => text.includes(kw))
  );
  return matched ? matched.ownerAnswers : DEFAULT_OWNER_ANSWERS;
}
