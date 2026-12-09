import { createClient } from '@supabase/supabase-js';

let client = null;
let lastSyncOk = false;

export function getSupabaseConfig() {
  if (process.env.FINDSWARM_OFFLINE_TEST === '1') {
    return { url: null, key: null, projectRef: null, configured: false, usingServiceRole: false };
  }
  const url = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const key =
    serviceRoleKey ||
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim();

  const projectRef = url ? url.replace(/^https?:\/\//, '').split('.')[0] : null;
  return {
    url,
    key,
    projectRef,
    configured: Boolean(url && key),
    usingServiceRole: Boolean(serviceRoleKey),
  };
}

export function getSupabaseClient() {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) return null;
  if (!client) {
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

export function isSupabaseSynced() {
  return lastSyncOk;
}

function itemToRow(item) {
  return {
    id: item.id,
    type: item.type,
    title: item.title,
    description: item.description,
    location: item.location,
    reported_at: item.timestamp,
    contact_email: item.contactEmail,
    image_url: item.imageUrl,
    status: item.status,
    handover_status: item.handover_status ?? null,
    handover_pin: item.handover_pin ?? null,
    pickup_point: item.pickup_point ?? null,
    hidden_verification_details: item.hidden_verification_details || [],
    hidden_clues_count:
      item.hidden_verification_details?.length ||
      item.extracted_attributes?.hidden_quiz_clues?.length ||
      0,
    extracted_attributes: item.extracted_attributes || {},
    updated_at: new Date().toISOString(),
  };
}

function rowToItem(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    description: row.description,
    location: row.location,
    timestamp: row.reported_at,
    contactEmail: row.contact_email,
    imageUrl: row.image_url,
    status: row.status,
    handover_status: row.handover_status,
    handover_pin: row.handover_pin,
    pickup_point: row.pickup_point,
    hidden_verification_details: Array.isArray(row.hidden_verification_details)
      ? row.hidden_verification_details
      : [],
    extracted_attributes: row.extracted_attributes || null,
  };
}

function matchToRow(m) {
  return {
    match_id: m.matchId,
    lost_item_id: m.lostItemId,
    found_item_id: m.foundItemId,
    lost_title: m.lostTitle,
    found_title: m.foundTitle,
    lost_image_url: m.lostImageUrl,
    found_image_url: m.foundImageUrl,
    lost_location: m.lostLocation,
    found_location: m.foundLocation,
    confidence_score: m.confidence_score,
    matching_attributes: m.matching_attributes || [],
    location_proximity: m.location_proximity || '',
    time_alignment: m.time_alignment || '',
    reasoning: m.reasoning || '',
    ai_mode: m.ai_mode || 'hybrid-fallback',
    status: m.status,
    handover_pin: m.handover_pin ?? null,
    pickup_point: m.pickup_point ?? null,
    notifications: m.notifications ?? null,
    updated_at: m.updatedAt || new Date().toISOString(),
  };
}

function rowToMatch(row) {
  return {
    matchId: row.match_id,
    lostItemId: row.lost_item_id,
    foundItemId: row.found_item_id,
    lostTitle: row.lost_title,
    foundTitle: row.found_title,
    lostImageUrl: row.lost_image_url,
    foundImageUrl: row.found_image_url,
    lostLocation: row.lost_location,
    foundLocation: row.found_location,
    confidence_score: row.confidence_score,
    matching_attributes: Array.isArray(row.matching_attributes) ? row.matching_attributes : [],
    location_proximity: row.location_proximity,
    time_alignment: row.time_alignment,
    reasoning: row.reasoning,
    ai_mode: row.ai_mode,
    status: row.status,
    handover_pin: row.handover_pin ?? undefined,
    pickup_point: row.pickup_point ?? undefined,
    notifications: row.notifications ?? undefined,
    updatedAt: row.updated_at,
  };
}

function challengeToRow(c) {
  return {
    match_id: c.matchId,
    lost_item_id: c.lostItemId,
    found_item_id: c.foundItemId,
    status: c.status,
    questions: c.questions || [],
    expected_clues: c.expected_clues || [],
    ai_mode: c.ai_mode || 'hybrid-fallback',
    score: c.score ?? null,
    feedback: c.feedback ?? null,
    created_at: c.createdAt || new Date().toISOString(),
  };
}

function rowToChallenge(row) {
  return {
    matchId: row.match_id,
    lostItemId: row.lost_item_id,
    foundItemId: row.found_item_id,
    status: row.status,
    questions: Array.isArray(row.questions) ? row.questions : [],
    expected_clues: Array.isArray(row.expected_clues) ? row.expected_clues : [],
    ai_mode: row.ai_mode,
    score: row.score,
    feedback: row.feedback,
    createdAt: row.created_at,
  };
}

function logToRow(entry) {
  return {
    id: entry.id,
    created_at: entry.timestamp,
    agent: entry.agent,
    stage: entry.stage,
    level: entry.level,
    message: entry.message,
    item_id: entry.itemId ?? null,
    match_id: entry.matchId ?? null,
  };
}

function rowToLog(row) {
  return {
    id: row.id,
    timestamp: row.created_at,
    agent: row.agent,
    stage: row.stage,
    level: row.level,
    message: row.message,
    itemId: row.item_id,
    matchId: row.match_id,
  };
}

export async function loadStateFromSupabase() {
  const sb = getSupabaseClient();
  if (!sb) return null;

  try {
    const [itemsRes, matchesRes, challengesRes, logsRes] = await Promise.all([
      sb.from('findswarm_items').select('*').order('reported_at', { ascending: false }),
      sb.from('findswarm_matches').select('*').order('confidence_score', { ascending: false }),
      sb.from('findswarm_challenges').select('*'),
      sb.from('findswarm_agent_logs').select('*').order('created_at', { ascending: false }).limit(120),
    ]);

    if (itemsRes.error || matchesRes.error || challengesRes.error || logsRes.error) {
      throw itemsRes.error || matchesRes.error || challengesRes.error || logsRes.error;
    }

    lastSyncOk = true;
    return {
      items: (itemsRes.data || []).map(rowToItem),
      matches: (matchesRes.data || []).map(rowToMatch),
      challenges: (challengesRes.data || []).map(rowToChallenge),
      agent_logs: (logsRes.data || []).map(rowToLog),
    };
  } catch (err) {
    lastSyncOk = false;
    console.warn('[Supabase] Read fallback to in-memory store:', err?.message || err);
    return null;
  }
}

export async function syncItemToSupabase(item) {
  const sb = getSupabaseClient();
  if (!sb || !item) return;
  try {
    const { error } = await sb.from('findswarm_items').upsert(itemToRow(item), { onConflict: 'id' });
    if (error) throw error;
    lastSyncOk = true;
  } catch (err) {
    console.warn('[Supabase] Item upsert failed:', err?.message || err);
  }
}

export async function syncMatchesToSupabase(matches) {
  const sb = getSupabaseClient();
  if (!sb || !matches || matches.length === 0) return;
  try {
    const { error } = await sb
      .from('findswarm_matches')
      .upsert(matches.map(matchToRow), { onConflict: 'match_id' });
    if (error) throw error;
    lastSyncOk = true;
  } catch (err) {
    console.warn('[Supabase] Matches upsert failed:', err?.message || err);
  }
}

export async function syncChallengeToSupabase(challenge) {
  const sb = getSupabaseClient();
  if (!sb || !challenge) return;
  try {
    const { error } = await sb
      .from('findswarm_challenges')
      .upsert(challengeToRow(challenge), { onConflict: 'match_id' });
    if (error) throw error;
    lastSyncOk = true;
  } catch (err) {
    console.warn('[Supabase] Challenge upsert failed:', err?.message || err);
  }
}

export async function syncLogToSupabase(entry) {
  const sb = getSupabaseClient();
  if (!sb || !entry) return;
  try {
    const { error } = await sb
      .from('findswarm_agent_logs')
      .upsert(logToRow(entry), { onConflict: 'id' });
    if (error) throw error;
    lastSyncOk = true;
  } catch (err) {
    console.warn('[Supabase] Log insert failed:', err?.message || err);
  }
}

export async function resetSupabaseDemo(seedItems, seedLogs) {
  const sb = getSupabaseClient();
  if (!sb) return;
  try {
    await sb.from('findswarm_challenges').delete().neq('match_id', '');
    await sb.from('findswarm_matches').delete().neq('match_id', '');
    await sb.from('findswarm_agent_logs').delete().neq('id', '');
    await sb.from('findswarm_items').delete().neq('id', '');

    if (seedItems?.length) {
      const { error: itemErr } = await sb
        .from('findswarm_items')
        .upsert(seedItems.map(itemToRow), { onConflict: 'id' });
      if (itemErr) throw itemErr;
    }
    if (seedLogs?.length) {
      const { error: logErr } = await sb
        .from('findswarm_agent_logs')
        .upsert(seedLogs.map(logToRow), { onConflict: 'id' });
      if (logErr) throw logErr;
    }
    lastSyncOk = true;
  } catch (err) {
    console.warn('[Supabase] Demo reset failed:', err?.message || err);
  }
}
