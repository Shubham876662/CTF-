const ENV = (import.meta as unknown as { env?: Record<string, string> }).env ?? {};
// VITE_API_BASE_URL is the documented name (.env.example); VITE_API_BASE is
// accepted as a legacy alias. Falls back to the same-origin /api proxy.
const RAW_API_BASE = ENV.VITE_API_BASE_URL || ENV.VITE_API_BASE || '/api';
const API_BASE = RAW_API_BASE.trim().replace(/\/+$/, '') || '/api';
const TOKEN_KEY = 'autoctf_backend_token_v1';

export function getBackendToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setBackendToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getBackendToken();
  const headers = new Headers(init.headers || {});
  if (!(init.body instanceof FormData) && !headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const resp = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!resp.ok) {
    let detail = `HTTP ${resp.status}`;
    try {
      const data = await resp.json();
      detail = data?.detail || JSON.stringify(data);
    } catch {
      detail = await resp.text().catch(() => detail);
    }
    throw new Error(detail);
  }
  return (await resp.json()) as T;
}

export interface BackendEventSummary {
  id: string;
  name: string;
  slug: string;
  description?: string;
  max_team_size?: number;
  status: string;
  challenge_count?: number;
  created_at?: string;
}

export interface BackendTemplateInfo {
  id: string;
  category: string;
  delivery: string;
  version: string;
  status: string;
  difficulties: string[];
  themes: string[];
  description: string;
}

export interface BackendArtifactPreview {
  name: string;
  size_bytes: number;
  mime_type: string;
  content_preview: string;
  data_url?: string;
}

export interface BackendAdminChallenge {
  id: string;
  event_id: string;
  template_id: string;
  title: string;
  description: string;
  category: string;
  delivery: string;
  difficulty: string;
  points: number;
  status: string;
  image_digest?: string | null;
  created_at: string;
  design?: {
    seed?: number;
    source?: string;
    design_hash?: string;
    design_json?: Record<string, any>;
  };
  quality_report?: Record<string, any> | null;
  difficulty_prediction?: {
    predicted_level: string;
    rule_version: string;
    features: Record<string, any>;
  } | null;
  hints?: { level: number; content: string; penalty_points: number }[];
  artifacts?: BackendArtifactPreview[];
}

export interface BackendPlayerChallenge {
  id: string;
  event_id?: string;
  template_id?: string;
  title: string;
  description?: string;
  category: string;
  delivery: string;
  difficulty: string;
  points: number;
  solved?: boolean;
  hints?: { level: number; penalty_points: number }[];
  active_instance?: {
    instance_id: string;
    access_url: string;
    expires_at: string;
  } | null;
}

export const autoctfApi = {
  async checkHealth(): Promise<boolean> {
    try {
      const resp = await fetch(`${API_BASE}/healthz`);
      return resp.ok;
    } catch {
      return false;
    }
  },

  login(email: string, password: string) {
    return apiFetch<{ access_token: string; role: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  register(full_name: string, email: string, password: string, role: 'admin' | 'player') {
    return apiFetch<{ id: string; email: string; role: string; access_token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ full_name, email, password, role }),
    });
  },

  me() {
    return apiFetch<{ id: string; full_name: string; email: string; role: string }>('/me');
  },

  listEvents() {
    return apiFetch<BackendEventSummary[]>('/events');
  },

  createEvent(payload: { name: string; slug: string; description: string; max_team_size: number }) {
    return apiFetch<{ id: string; name: string; slug: string; status: string }>('/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateEvent(eventId: string, patch: { name?: string; description?: string; status?: string }) {
    return apiFetch<{ id: string; name: string; slug: string; status: string }>(`/events/${eventId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  registerForEvent(eventId: string) {
    return apiFetch<{ status: string; registration_id: string }>(`/events/${eventId}/register`, {
      method: 'POST',
    });
  },

  createTeam(eventId: string, name: string) {
    return apiFetch<{ id: string; name: string; invite_code: string }>('/teams', {
      method: 'POST',
      body: JSON.stringify({ event_id: eventId, name }),
    });
  },

  listAdminTemplates() {
    return apiFetch<BackendTemplateInfo[]>('/admin/templates');
  },

  generateChallenges(payload: {
    event_id: string;
    category: string;
    challenge_type?: string | null;
    difficulty: string;
    theme?: string;
    count?: number;
    seed?: number;
    points?: number;
    llm_provider?: string;
  }) {
    // 202 Accepted: generation runs asynchronously; poll getJob() for results.
    return apiFetch<{ job_id: string; status: string; challenge_ids: string[] | null }>(
      '/admin/generate',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  getGenerationJob(jobId: string) {
    return apiFetch<{ job_id: string; status: string; challenge_ids: string[] | null; error?: string | null }>(
      `/admin/jobs/${jobId}`
    );
  },

  listAdminEventChallenges(eventId: string) {
    return apiFetch<BackendAdminChallenge[]>(`/admin/events/${eventId}/challenges`);
  },

  publishChallenge(challengeId: string) {
    return apiFetch<{ challenge_id: string; status: string }>(`/admin/publish/${challengeId}`, {
      method: 'POST',
    });
  },

  rejectChallenge(challengeId: string) {
    return apiFetch<{ challenge_id: string; status: string }>(`/admin/reject/${challengeId}`, {
      method: 'POST',
    });
  },

  disableChallenge(challengeId: string) {
    return apiFetch<{ challenge_id: string; status: string }>(`/admin/challenges/${challengeId}/disable`, {
      method: 'POST',
    });
  },

  updateAdminChallenge(
    challengeId: string,
    patch: { title?: string; description?: string; difficulty?: string; points?: number }
  ) {
    return apiFetch<{ id: string; title: string; difficulty: string; points: number }>(
      `/admin/challenges/${challengeId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
  },

  listAdminInstances(eventId: string) {
    return apiFetch<
      {
        id: string;
        event_id: string;
        challenge_id: string;
        team_id: string;
        container_id: string;
        access_url: string;
        status: string;
        expires_at: string;
      }[]
    >(`/admin/events/${eventId}/instances`);
  },

  listPlayerEventChallenges(eventId: string) {
    return apiFetch<BackendPlayerChallenge[]>(`/events/${eventId}/challenges`);
  },

  getPlayerChallenge(challengeId: string) {
    return apiFetch<BackendPlayerChallenge>(`/challenges/${challengeId}`);
  },

  getPlayerArtifacts(challengeId: string) {
    return apiFetch<{ files: BackendArtifactPreview[] }>(`/challenges/${challengeId}/artifacts`);
  },

  async downloadChallengeZip(challengeId: string): Promise<Blob> {
    const token = getBackendToken();
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const resp = await fetch(`${API_BASE}/challenges/${challengeId}/file`, { headers });
    if (!resp.ok) throw new Error(`Download failed (${resp.status})`);
    return await resp.blob();
  },

  unlockHint(challengeId: string, level: number) {
    return apiFetch<{ level: number; content: string; penalty_points: number }>(
      `/challenges/${challengeId}/hints/${level}`,
      { method: 'POST' }
    );
  },

  startInstance(challengeId: string) {
    return apiFetch<{ instance_id: string; access_url: string; expires_at: string }>(
      `/challenges/${challengeId}/start`,
      { method: 'POST' }
    );
  },

  stopInstance(instanceId: string) {
    return apiFetch<{ instance_id: string; status: string }>(`/instances/${instanceId}/stop`, {
      method: 'POST',
    });
  },

  demoTarget(challengeId: string, payload: Record<string, unknown>) {
    return apiFetch<{ success: boolean; output: string; dynamic_flag?: string | null }>(
      `/challenges/${challengeId}/demo-target`,
      {
        method: 'POST',
        body: JSON.stringify({ payload }),
      }
    );
  },

  submitFlag(challengeId: string, flag: string) {
    return apiFetch<{ correct: boolean; already_solved: boolean; points_awarded: number }>(
      `/challenges/${challengeId}/submit`,
      {
        method: 'POST',
        body: JSON.stringify({ flag }),
      }
    );
  },

  getScoreboard(eventId: string) {
    return apiFetch<
      { team_id: string; team_name: string; solved: number; points: number; last_solve: string }[]
    >(`/scoreboard/${eventId}`);
  },
};
