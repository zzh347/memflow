export interface User {
  id: number;
  username: string;
  email: string;
  created_at: string;
}

export interface IntervalOption {
  label: string;
  minutes: number;
}

export type SortOrder =
  | 'created_desc'
  | 'created_asc'
  | 'random'
  | 'study_count_desc'
  | 'study_count_asc'
  | 'last_studied_desc'
  | 'last_studied_asc';

export interface DeckNode {
  id: number;
  user_id: number;
  parent_id: number | null;
  name: string;
  description: string;
  daily_new_limit: number;
  daily_review_limit: number;
  sort_order: SortOrder;
  study_sort_order: SortOrder;
  review_sort_order: SortOrder;
  interval_options: IntervalOption[];
  total_count: number;
  new_count: number;
  review_due_count: number;
  today_new_done: number;
  today_review_done: number;
  children: DeckNode[];
  created_at: string;
}

export interface Card {
  id: number;
  deck_id: number;
  user_id: number;
  front: string;
  back: string;
  card_type: string;
  study_count: number;
  next_review_at: string | null;
  last_studied_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface QueueResponse {
  deck: DeckNode;
  mode: 'study' | 'review';
  daily_limit: number;
  done_today: number;
  remaining_today: number;
  limit_reached: boolean;
  cards: Card[];
}

export interface DailyActivity {
  date: string;
  study_count: number;
  review_count: number;
  total_count: number;
}

export interface OverviewStats {
  total_decks: number;
  total_cards: number;
  new_cards: number;
  review_due_cards: number;
  today_studied: number;
  today_reviewed: number;
  heatmap: DailyActivity[];
}

export interface AgentMessage {
  role: 'user' | 'ai' | 'agent';
  content: string;
  timestamp: string;
}

export interface GeneratedCard {
  front: string;
  back: string;
  card_type: string;
}

export interface AIChatResponse {
  session_id: string;
  assistant_reply: string;
  summary: string;
  generated_cards: GeneratedCard[];
  messages: AgentMessage[];
}

export interface AISessionItem {
  id: number;
  agent_session_id: string;
  title: string;
  created_at: string;
}

export interface UserDefaultDeckSettings {
  daily_new_limit: number;
  daily_review_limit: number;
  study_sort_order: SortOrder;
  review_sort_order: SortOrder;
  interval_options: IntervalOption[];
}

export interface CardTypeItem {
  id: number;
  user_id: number;
  name: string;
  prompt: string;
  created_at: string;
  updated_at: string;
}
