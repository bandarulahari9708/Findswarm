export type ItemType = 'LOST' | 'FOUND';
export type ItemStatus = 'OPEN' | 'MATCH_FOUND' | 'VERIFIED' | 'RECOVERED';

export interface ExtractedAttributes {
  category: string;
  brand_or_model: string;
  primary_colors: string[];
  distinctive_marks?: string[];
  hidden_quiz_clues?: string[];
  summary_tags: string[];
}

export interface CampusItem {
  id: string;
  type: ItemType;
  title: string;
  description: string;
  location: string;
  timestamp: string;
  contactEmail: string;
  imageUrl: string;
  status: ItemStatus;
  handover_status: string | null;
  handover_pin: string | null;
  pickup_point: string | null;
  hidden_clues_count: number;
  extracted_attributes?: ExtractedAttributes | null;
}

export interface NotificationPreview {
  to: string;
  subject: string;
  smsPreview: string;
  emailBody: string;
}

export interface MatchRecord {
  matchId: string;
  lostItemId: string;
  foundItemId: string;
  lostTitle: string;
  foundTitle: string;
  lostImageUrl: string;
  foundImageUrl: string;
  lostLocation: string;
  foundLocation: string;
  confidence_score: number;
  matching_attributes: string[];
  location_proximity: string;
  time_alignment: string;
  reasoning: string;
  ai_mode: string;
  status: 'CANDIDATE' | 'VERIFICATION_REQUIRED' | 'VERIFIED' | 'RECOVERED';
  handover_pin?: string;
  pickup_point?: string;
  notifications?: {
    owner: NotificationPreview;
    finder: NotificationPreview;
  };
  updatedAt: string;
}

export interface ChallengeQuestion {
  id: string;
  prompt: string;
  hint_topic: string;
}

export interface VerificationChallenge {
  matchId: string;
  lostItemId: string;
  foundItemId: string;
  status: 'PENDING' | 'VERIFIED' | 'FAILED';
  questions: ChallengeQuestion[];
  score: number | null;
  feedback: string | null;
  createdAt: string;
}

export interface AgentLogEntry {
  id: string;
  timestamp: string;
  agent: string;
  stage: string;
  level: 'info' | 'success' | 'warning' | 'error';
  message: string;
  itemId?: string | null;
  matchId?: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  campusId?: string | null;
}

export interface SwarmState {
  lostItems: CampusItem[];
  foundItems: CampusItem[];
  matches: MatchRecord[];
  challenges: VerificationChallenge[];
  agent_logs: AgentLogEntry[];
  campusLocations: string[];
  geminiEnabled: boolean;
  supabase?: {
    configured: boolean;
    synced: boolean;
    projectRef: string | null;
  };
}
