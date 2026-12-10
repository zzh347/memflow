import type {
  AIChatResponse,
  AISessionItem,
  Card,
  CardTypeItem,
  DeckNode,
  GeneratedCard,
  IntervalOption,
  OverviewStats,
  QueueResponse,
  SortOrder,
  User,
  UserDefaultDeckSettings,
} from '../types';

const TOKEN_KEY = 'memflow_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const json = await res.json().catch(() => ({ message: '网络响应解析失败' }));
  if (!res.ok) {
    if (res.status === 401) {
      clearToken();
    }
    throw new Error(json.message || `请求失败 (${res.status})`);
  }
  return json.data as T;
}

export const api = {
  // Auth
  register: (username: string, email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    }),
  login: (username: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  me: () => request<User>('/auth/me'),

  // Stats
  overview: () => request<OverviewStats>('/stats/overview'),

  // Decks
  getDeckTree: () => request<DeckNode[]>('/decks'),
  getDeckDefaults: () => request<UserDefaultDeckSettings>('/decks/defaults'),
  createDeck: (data: {
    name: string;
    description?: string;
    parent_id?: number | null;
    daily_new_limit?: number;
    daily_review_limit?: number;
    study_sort_order?: SortOrder;
    review_sort_order?: SortOrder;
    interval_options?: IntervalOption[];
    save_as_default?: boolean;
  }) =>
    request<DeckNode>('/decks', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateDeck: (
    id: number,
    data: {
      name?: string;
      description?: string;
      parent_id?: number | null;
      daily_new_limit?: number;
      daily_review_limit?: number;
      study_sort_order?: SortOrder;
      review_sort_order?: SortOrder;
      interval_options?: IntervalOption[];
      save_as_default?: boolean;
    }
  ) =>
    request<DeckNode>(`/decks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteDeck: (id: number) =>
    request<{ deleted: number }>(`/decks/${id}`, {
      method: 'DELETE',
    }),

  // Cards
  listCards: (deckId: number, params?: { include_children?: boolean; search?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.include_children) qs.set('include_children', 'true');
    if (params?.search) qs.set('search', params.search);
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<Card[]>(`/decks/${deckId}/cards${query}`);
  },
  createCard: (data: { deck_id: number; front: string; back: string; card_type?: string }) =>
    request<Card>('/cards', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  batchCreateCards: (deck_id: number, cards: GeneratedCard[]) =>
    request<{ imported_count: number }>('/cards/batch', {
      method: 'POST',
      body: JSON.stringify({ deck_id, cards }),
    }),
  updateCard: (id: number, data: { deck_id?: number; front?: string; back?: string; card_type?: string }) =>
    request<Card>(`/cards/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteCard: (id: number) =>
    request<{ deleted: number }>(`/cards/${id}`, {
      method: 'DELETE',
    }),

  // Study & Review
  getStudyQueue: (deckId: number, opts?: { include_children?: boolean; ignore_limit?: boolean }) => {
    const qs = new URLSearchParams();
    if (opts?.include_children) qs.set('include_children', 'true');
    if (opts?.ignore_limit) qs.set('ignore_limit', 'true');
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<QueueResponse>(`/decks/${deckId}/study${query}`);
  },
  getReviewQueue: (deckId: number, opts?: { include_children?: boolean; ignore_limit?: boolean; ahead?: boolean }) => {
    const qs = new URLSearchParams();
    if (opts?.include_children) qs.set('include_children', 'true');
    if (opts?.ignore_limit) qs.set('ignore_limit', 'true');
    if (opts?.ahead) qs.set('ahead', 'true');
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<QueueResponse>(`/decks/${deckId}/review${query}`);
  },
  rateCard: (cardId: number, interval_minutes: number) =>
    request<Card>(`/cards/${cardId}/rate`, {
      method: 'POST',
      body: JSON.stringify({ interval_minutes }),
    }),

  // AI Agent
  createAISession: (title?: string) =>
    request<AISessionItem>('/ai/sessions', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),
  listAISessions: () => request<AISessionItem[]>('/ai/sessions'),
  getAISession: (sessionId: string) => request<AIChatResponse>(`/ai/sessions/${sessionId}`),
  chatAI: (sessionId: string, message: string) =>
    request<AIChatResponse>(`/ai/sessions/${sessionId}/chat`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  retryAI: (sessionId: string) =>
    request<AIChatResponse>(`/ai/sessions/${sessionId}/retry`, {
      method: 'POST',
    }),

  // Card Types
  listCardTypes: () => request<CardTypeItem[]>('/card-types'),
  createCardType: (name: string, prompt: string) =>
    request<CardTypeItem>('/card-types', {
      method: 'POST',
      body: JSON.stringify({ name, prompt }),
    }),
  updateCardType: (id: number, name: string, prompt: string) =>
    request<CardTypeItem>(`/card-types/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ name, prompt }),
    }),
  deleteCardType: (id: number) =>
    request<{ deleted: number }>(`/card-types/${id}`, {
      method: 'DELETE',
    }),
  resetCardTypes: () =>
    request<CardTypeItem[]>('/card-types/reset', {
      method: 'POST',
    }),
};
