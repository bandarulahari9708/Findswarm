/**
 * Campus Lost & Found store seeded with 6 realistic BESTIU campus items,
 * backed by Supabase Postgres persistence with seamless in-memory fallback.
 */
import {
  getSupabaseConfig,
  isSupabaseSynced,
  loadStateFromSupabase,
  resetSupabaseDemo,
  syncLogToSupabase,
} from '../utils/supabaseClient.js';

const BASE_NOW = new Date('2026-12-09T11:30:00+05:30').getTime();
const hoursAgo = (h) => new Date(BASE_NOW - h * 60 * 60 * 1000).toISOString();

export const CAMPUS_LOCATIONS = [
  'Central Library 2nd Floor',
  'Main Cafeteria',
  'CSE Lab Block B',
  'Auditorium Lobby',
  'Sports Complex',
  'Main Gate Security Desk',
];

export const CAMPUS_LOCKERS = {
  'Central Library 2nd Floor': 'Central Library Helpdesk — Locker #02',
  'Main Cafeteria': 'Main Block Security Desk — Locker #04',
  'CSE Lab Block B': 'CSE Lab Block B Coordinator Desk — Locker #07',
  'Auditorium Lobby': 'Main Block Security Desk — Locker #01',
  'Sports Complex': 'Sports Complex Warden Desk — Locker #03',
  'Main Gate Security Desk': 'Main Gate Security Desk — Locker #05',
};

function createSeedItems() {
  return [
    // ================= 3 FOUND ITEMS =================
    {
      id: 'found-1',
      type: 'FOUND',
      title: 'Matte Black Sony WH-1000XM4 Headphones',
      description:
        'Found resting on Quiet Study Carrel #14 near the window. Matte black over-ear wireless noise-cancelling headphones with copper Sony accent rings and a small silver scratch on the outer left earcup. Left inside a dark grey soft zip pouch.',
      location: 'Central Library 2nd Floor',
      timestamp: hoursAgo(1.5),
      contactEmail: 'library.desk@bestiu.edu.in',
      imageUrl: 'http://localhost:5000/uploads/sony-wh1000xm4.svg',
      status: 'OPEN',
      handover_status: null,
      handover_pin: null,
      pickup_point: null,
      hidden_verification_details: [
        'Small diagonal silver scratch on the left earcup shell',
        'Stored inside a dark grey zippered soft carrying pouch with a spare AUX cable',
        'Copper/gold Sony logo accent ring on the earcups',
      ],
      extracted_attributes: {
        category: 'Audio / Headphones',
        brand_or_model: 'Sony WH-1000XM4',
        primary_colors: ['Matte Black', 'Copper', 'Silver'],
        distinctive_marks: [
          'Small silver scratch on left earcup',
          'Copper Sony accent ring',
          'Dark grey zippered soft pouch',
        ],
        hidden_quiz_clues: [
          'Distinct silver diagonal scratch located on the left earcup',
          'Carrying pouch color is dark grey with an extra AUX audio cable inside',
        ],
        summary_tags: ['sony', 'wh-1000xm4', 'headphones', 'wireless', 'anc', 'black', 'scratch', 'library'],
      },
    },
    {
      id: 'found-2',
      type: 'FOUND',
      title: 'Blue Wildcraft Backpack with Calculator & Notebook',
      description:
        'Unattended blue Wildcraft backpack discovered under workstation #12 in Lab 204. Front pocket contains a black Casio fx-991EX ClassWiz scientific calculator, a yellow spiral notebook labeled OS & DBMS, and an orange CSE keychain tag on the side zipper.',
      location: 'CSE Lab Block B',
      timestamp: hoursAgo(2.0),
      contactEmail: 'cse.labcoord@bestiu.edu.in',
      imageUrl: 'http://localhost:5000/uploads/wildcraft-backpack.svg',
      status: 'OPEN',
      handover_status: null,
      handover_pin: null,
      pickup_point: null,
      hidden_verification_details: [
        'Casio fx-991EX ClassWiz black scientific calculator in the front pocket',
        'Yellow spiral-bound notebook with handwritten OS & DBMS notes',
        'Orange circular CSE keychain tag attached to the side zipper',
      ],
      extracted_attributes: {
        category: 'Bags & Stationery',
        brand_or_model: 'Wildcraft Backpack + Casio fx-991EX',
        primary_colors: ['Royal Blue', 'Yellow', 'Orange'],
        distinctive_marks: [
          'Orange CSE keychain tag on side zipper',
          'Casio fx-991EX calculator inside front pocket',
          'Yellow spiral notebook',
        ],
        hidden_quiz_clues: [
          'Orange circular keychain tag reading CSE on the side zipper',
          'Yellow spiral notebook containing OS & DBMS notes alongside a Casio fx-991EX',
        ],
        summary_tags: ['wildcraft', 'backpack', 'bag', 'blue', 'casio', 'calculator', 'fx-991ex', 'notebook', 'cse'],
      },
    },
    {
      id: 'found-3',
      type: 'FOUND',
      title: 'BESTIU Student ID & Smart Access Card in Lanyard',
      description:
        'Transparent PVC vertical card sleeve on a navy blue BESTIU lanyard strap found near the Main Cafeteria espresso counter. Contains a campus RFID smart access ID card with a gold chip and a library barcode sticker on the back.',
      location: 'Main Cafeteria',
      timestamp: hoursAgo(0.8),
      contactEmail: 'cafeteria.supervisor@bestiu.edu.in',
      imageUrl: 'http://localhost:5000/uploads/student-id-lanyard.svg',
      status: 'OPEN',
      handover_status: null,
      handover_pin: null,
      pickup_point: null,
      hidden_verification_details: [
        'Navy blue BESTIU strap attached to a transparent vertical PVC sleeve',
        'Gold RFID chip on the front and a red library barcode sticker on the reverse',
        'Department code CSE-AI printed below the student photo',
      ],
      extracted_attributes: {
        category: 'ID / Wallet & Cards',
        brand_or_model: 'BESTIU RFID Student Smart ID',
        primary_colors: ['Navy Blue', 'White', 'Transparent'],
        distinctive_marks: [
          'Transparent vertical PVC pouch',
          'Navy blue university lanyard strap',
          'Red library barcode sticker on back',
        ],
        hidden_quiz_clues: [
          'Navy blue BESTIU lanyard strap with a transparent vertical sleeve',
          'Red library barcode sticker placed on the reverse side of the card',
        ],
        summary_tags: ['student id', 'smart card', 'rfid', 'lanyard', 'wallet', 'card holder', 'cafeteria', 'bestiu'],
      },
    },

    // ================= 3 LOST REPORTS =================
    {
      id: 'lost-1',
      type: 'LOST',
      title: 'Lost Wireless Noise-Cancelling Headphones near Library',
      description:
        'Left my matte black Sony wireless ANC headphones on the second floor of Central Library after my 9 AM study session. They were inside a dark grey soft zip case with an AUX cable and have a tiny silver scuff on the left earcup.',
      location: 'Central Library 2nd Floor',
      timestamp: hoursAgo(3.2),
      contactEmail: 'aarav.sharma@bestiu.edu.in',
      imageUrl: 'http://localhost:5000/uploads/lost-headphones-sketch.svg',
      status: 'OPEN',
      handover_status: null,
      handover_pin: null,
      pickup_point: null,
      hidden_verification_details: [
        'Sony WH-1000XM4 matte black headphones',
        'Small silver scratch on left earcup',
        'Dark grey zip pouch with AUX cable',
      ],
      extracted_attributes: {
        category: 'Audio / Headphones',
        brand_or_model: 'Sony WH-1000XM4 (ANC)',
        primary_colors: ['Matte Black', 'Dark Grey'],
        distinctive_marks: [
          'Tiny silver scuff/scratch on left earcup',
          'Dark grey soft zip case with AUX cable',
        ],
        hidden_quiz_clues: [
          'Left earcup has a small silver scratch',
          'Dark grey zip pouch includes an AUX cable',
        ],
        summary_tags: ['sony', 'headphones', 'wireless', 'anc', 'noise-cancelling', 'black', 'library', 'scratch'],
      },
    },
    {
      id: 'lost-2',
      type: 'LOST',
      title: 'Lost Scientific Calculator & Blue Bag',
      description:
        'Misplaced my blue Wildcraft college backpack between Auditorium Lobby and CSE Lab Block B during the lab break. Inside the front zip are my Casio scientific calculator (fx-991EX) and yellow OS & DBMS spiral notebook. Has an orange CSE keychain.',
      location: 'Auditorium Lobby',
      timestamp: hoursAgo(3.5),
      contactEmail: 'priya.nair@bestiu.edu.in',
      imageUrl: 'http://localhost:5000/uploads/lost-calculator-bag.svg',
      status: 'OPEN',
      handover_status: null,
      handover_pin: null,
      pickup_point: null,
      hidden_verification_details: [
        'Blue Wildcraft backpack with orange CSE tag',
        'Casio fx-991EX scientific calculator inside',
        'Yellow spiral notebook for OS & DBMS',
      ],
      extracted_attributes: {
        category: 'Bags & Stationery',
        brand_or_model: 'Blue Wildcraft Bag + Casio Calculator',
        primary_colors: ['Blue', 'Yellow', 'Orange'],
        distinctive_marks: [
          'Orange CSE keychain',
          'Casio fx-991EX inside front zip',
          'Yellow OS & DBMS spiral notebook',
        ],
        hidden_quiz_clues: [
          'Orange CSE keychain attached to zipper',
          'Yellow spiral notebook for OS & DBMS inside',
        ],
        summary_tags: ['blue', 'bag', 'backpack', 'wildcraft', 'calculator', 'casio', 'notebook', 'cse', 'auditorium'],
      },
    },
    {
      id: 'lost-3',
      type: 'LOST',
      title: 'Lost Wallet / Card Holder near Cafeteria',
      description:
        'Dropped my transparent BESTIU student ID card holder / lanyard somewhere between the Sports Complex and Main Cafeteria while grabbing lunch. Card has my RFID smart chip, navy strap, and a red library barcode sticker on the back.',
      location: 'Sports Complex',
      timestamp: hoursAgo(1.8),
      contactEmail: 'rohan.verma@bestiu.edu.in',
      imageUrl: 'http://localhost:5000/uploads/lost-card-wallet.svg',
      status: 'OPEN',
      handover_status: null,
      handover_pin: null,
      pickup_point: null,
      hidden_verification_details: [
        'Transparent PVC sleeve on navy lanyard',
        'RFID student smart card with red library sticker on back',
      ],
      extracted_attributes: {
        category: 'ID / Wallet & Cards',
        brand_or_model: 'BESTIU Student ID Card Holder',
        primary_colors: ['Navy Blue', 'Transparent'],
        distinctive_marks: [
          'Navy BESTIU strap',
          'Red library barcode sticker on reverse',
        ],
        hidden_quiz_clues: [
          'Navy strap with transparent vertical holder',
          'Red library barcode sticker on the back',
        ],
        summary_tags: ['wallet', 'card holder', 'student id', 'smart card', 'lanyard', 'cafeteria', 'sports complex'],
      },
    },
  ];
}

function createSeedLogs() {
  return [
    {
      id: 'log-seed-1',
      timestamp: hoursAgo(0.5),
      agent: 'Swarm Coordinator',
      stage: 'BOOT',
      level: 'info',
      message:
        'FindSwarm AI initialized with 6 BESTIU campus reports (3 FOUND, 3 LOST) across Central Library 2nd Floor, Main Cafeteria, CSE Lab Block B, Auditorium Lobby, Sports Complex, and Main Gate Security Desk.',
    },
    {
      id: 'log-seed-2',
      timestamp: hoursAgo(0.4),
      agent: 'Agent 1 — Vision & Metadata',
      stage: 'INDEXED',
      level: 'success',
      message:
        'Pre-indexed visual embeddings & hidden verification clues for all 6 seeded items. Ready for autonomous matching or live multimodal image uploads.',
    },
  ];
}

export const store = {
  items: createSeedItems(),
  matches: [],
  challenges: new Map(),
  agent_logs: createSeedLogs(),
};

let logSeq = 100;

export function appendLog({ agent, stage, level = 'info', message, itemId = null, matchId = null }) {
  const entry = {
    id: `log-${Date.now()}-${logSeq++}`,
    timestamp: new Date().toISOString(),
    agent,
    stage,
    level,
    message,
    itemId,
    matchId,
  };
  store.agent_logs.unshift(entry);
  if (store.agent_logs.length > 120) {
    store.agent_logs.length = 120;
  }
  void syncLogToSupabase(entry);
  return entry;
}

export async function hydrateStoreFromSupabase() {
  const remote = await loadStateFromSupabase();
  if (!remote) return false;

  if (remote.items.length > 0) {
    store.items = remote.items;
    store.matches = remote.matches;
    store.challenges = new Map(remote.challenges.map((c) => [c.matchId, c]));
    if (remote.agent_logs.length > 0) {
      store.agent_logs = remote.agent_logs;
    }
  } else {
    await resetSupabaseDemo(store.items, store.agent_logs);
  }
  return true;
}

export function getPublicItem(item) {
  // Never leak raw hidden verification secrets, distinctive marks, or handover PIN
  // on public feed items unless already verified/recovered.
  const isUnlocked = item.status === 'VERIFIED' || item.status === 'RECOVERED';
  const safeExtracted = item.extracted_attributes
    ? {
        ...item.extracted_attributes,
        distinctive_marks: isUnlocked ? item.extracted_attributes.distinctive_marks : undefined,
        hidden_quiz_clues: isUnlocked ? item.extracted_attributes.hidden_quiz_clues : undefined,
      }
    : undefined;
  return {
    ...item,
    extracted_attributes: safeExtracted,
    hidden_clues_count: item.hidden_verification_details?.length || item.extracted_attributes?.hidden_quiz_clues?.length || 0,
    hidden_verification_details: isUnlocked ? item.hidden_verification_details : undefined,
    handover_pin: null,
  };
}

export function getPublicChallenge(challenge) {
  if (!challenge) return null;
  return {
    matchId: challenge.matchId,
    lostItemId: challenge.lostItemId,
    foundItemId: challenge.foundItemId,
    status: challenge.status,
    questions: challenge.questions,
    score: challenge.score ?? null,
    feedback: challenge.feedback ?? null,
    createdAt: challenge.createdAt,
  };
}

export function getPublicState() {
  const lostItems = store.items.filter((i) => i.type === 'LOST').map(getPublicItem);
  const foundItems = store.items.filter((i) => i.type === 'FOUND').map(getPublicItem);
  const activeChallenges = Array.from(store.challenges.values()).map(getPublicChallenge);
  const sbConfig = getSupabaseConfig();
  return {
    lostItems,
    foundItems,
    matches: store.matches,
    challenges: activeChallenges,
    agent_logs: store.agent_logs,
    campusLocations: CAMPUS_LOCATIONS,
    geminiEnabled: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    supabase: {
      configured: sbConfig.configured,
      synced: isSupabaseSynced(),
      projectRef: sbConfig.projectRef,
    },
  };
}

export async function resetDemoStore() {
  store.items = createSeedItems();
  store.matches = [];
  store.challenges = new Map();
  store.agent_logs = createSeedLogs();
  await resetSupabaseDemo(store.items, store.agent_logs);
  return getPublicState();
}
