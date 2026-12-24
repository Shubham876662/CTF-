import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  autoctfApi,
  BackendAdminChallenge,
  BackendEventSummary,
  BackendTemplateInfo,
  getBackendToken,
  setBackendToken,
} from '../api/autoctfApi';
import { AutoCTFState, INITIAL_SEED_STATE } from '../data/seed';
import {
  CategorySlug,
  CertificateRecord,
  CertificateTemplate,
  Challenge,
  ChallengeArtifact,
  ChallengeHint,
  ChallengeInstance,
  DifficultyLevel,
  DifficultyPrediction,
  EnquiryStatus,
  EnquiryType,
  EventChallenge,
  EventRecord,
  EventStatus,
  GenerationJob,
  PlatformSettings,
  PricingPlan,
  QualityCheck,
  QualityStatus,
  User,
  UserRoleType,
} from '../types/database';

const STORAGE_KEY = 'autoctf_state_v2';
const AUTH_STORAGE_KEY = 'autoctf_auth_user_v1';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface GeneratePipelineInput {
  eventId: string;
  categories: CategorySlug[];
  modules: string[];
  totalCount: number;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
  pointsDistribution: { easy: number; medium: number; hard: number };
  enableHints: boolean;
  useSeedRandomization: boolean;
  randomSeed: string;
  theme?: string;
  llmProvider?: 'mock' | 'gemini' | 'ollama';
}

interface AutoCTFContextValue {
  state: AutoCTFState;
  currentUser: User | null;
  currentRole: UserRoleType | null;
  backendConnected: boolean;
  backendTemplates: BackendTemplateInfo[];
  syncBackendData: () => Promise<void>;
  fetchPlayerChallengeArtifacts: (challengeId: string) => Promise<ChallengeArtifact[]>;
  downloadRealChallengeZip: (challengeId: string, filename?: string) => Promise<void>;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (type: ToastMessage['type'], text: string) => void;

  // Auth
  login: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; role?: UserRoleType; error?: string }>;
  loginDemo: (role: 'admin' | 'player' | 'developer') => UserRoleType;
  registerAccount: (input: {
    fullName: string;
    email: string;
    password: string;
    organization: string;
    role: 'player' | 'organizer';
  }) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;

  // Public
  submitContactEnquiry: (input: {
    full_name: string;
    email: string;
    organization: string;
    phone?: string;
    enquiry_type: EnquiryType;
    subject: string;
    message: string;
  }) => { ok: boolean; error?: string };
  selectPlanSimulated: (planCode: string) => void;

  // Admin Event Management
  createEvent: (
    input: Omit<EventRecord, 'id' | 'organizer_id' | 'organizer_name' | 'created_at'>
  ) => Promise<EventRecord>;
  updateEvent: (eventId: string, patch: Partial<EventRecord>) => void;
  transitionEventStatus: (eventId: string, status: EventStatus) => void;

  // Admin Challenge Generator & Library
  startGenerationJob: (input: GeneratePipelineInput, onStep?: (step: number) => void) => Promise<GenerationJob>;
  updateChallenge: (challengeId: string, patch: Partial<Challenge>) => void;
  regenerateChallenge: (challengeId: string) => void;
  setChallengePublication: (challengeId: string, status: Challenge['publication_status']) => void;
  approveChallenge: (challengeId: string) => void;
  attachChallengeToEvent: (eventId: string, challengeId: string) => void;

  // Docker Instances
  startChallengeInstance: (
    eventId: string,
    challengeId: string
  ) => Promise<{ ok: boolean; instance?: ChallengeInstance; error?: string }>;
  stopChallengeInstance: (instanceId: string) => void;
  restartChallengeInstance: (instanceId: string) => void;

  // Player Registration & Teams
  registerForEvent: (
    eventId: string,
    mode: 'individual' | 'team',
    teamName?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  createTeamForEvent: (eventId: string, teamName: string) => { ok: boolean; error?: string; inviteCode?: string };
  joinTeamByCode: (eventId: string, inviteCode: string) => { ok: boolean; error?: string };

  // Dynamic Flag Verification (never leaks expected flags in public/player state getters)
  submitFlag: (
    eventId: string,
    challengeId: string,
    rawFlag: string
  ) => Promise<{
    ok: boolean;
    isCorrect: boolean;
    alreadySolved?: boolean;
    pointsAwarded: number;
    message: string;
  }>;
  // Simulated challenge runtime evaluator for playable Web container labs
  evaluateSimulatedWebTarget: (
    eventId: string,
    challengeId: string,
    payload: Record<string, string>
  ) => { success: boolean; output: string; dynamicFlag?: string };

  // Certificates
  createCertificateTemplate: (tpl: Omit<CertificateTemplate, 'id' | 'created_at'>) => void;
  issueCertificate: (input: {
    eventId: string;
    userId: string;
    templateId?: string;
    achievement: string;
    rankLabel: string;
  }) => CertificateRecord;
  autoGenerateCertificatesForEvent: (eventId: string, onlyScorers?: boolean) => number;
  revokeCertificate: (certificateId: string) => void;

  // Admin Pricing, Enquiries & Settings
  updatePricingPlan: (planId: string, patch: Partial<PricingPlan>) => void;
  updateEnquiryStatus: (messageId: string, status: EnquiryStatus) => void;
  updateProfile: (patch: Partial<Pick<User, 'full_name' | 'organization' | 'phone' | 'avatar_url'>>) => void;
  updateSettings: (patch: Partial<PlatformSettings>) => void;
  resetDemoDatabase: () => void;
}

const AutoCTFContext = createContext<AutoCTFContextValue | undefined>(undefined);

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36).slice(-4)}`;
}

function makeFlagToken(seedPart: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `CTF{${seedPart.toUpperCase().slice(0, 4)}_${code}}`;
}

function simpleHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `hmac_${(h >>> 0).toString(16).padStart(8, '0')}`;
}

// Polls an asynchronous backend generation job until it completes or fails.
async function pollGenerationJob(
  jobId: string,
  timeoutMs = 180_000,
  intervalMs = 1500
): Promise<{ status: string; challenge_ids: string[] | null; error?: string | null }> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const job = await autoctfApi.getGenerationJob(jobId);
    if (job.status === 'completed' || job.status === 'failed') return job;
    if (Date.now() >= deadline) {
      throw new Error(`Generation job ${jobId} timed out after ${Math.round(timeoutMs / 1000)}s.`);
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

export const AutoCTFProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AutoCTFState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AutoCTFState;
        return parsed;
      }
    } catch {
      // Fallback to initial seed if localStorage is corrupted
    }
    return INITIAL_SEED_STATE;
  });

  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(AUTH_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [rateWindow, setRateWindow] = useState<number[]>([]);
  const [backendConnected, setBackendConnected] = useState<boolean>(false);
  const [backendTemplates, setBackendTemplates] = useState<BackendTemplateInfo[]>([]);
  const [backendEventIds, setBackendEventIds] = useState<Set<string>>(new Set());
  // IDs of records that originated from the backend during the last sync.
  // They are excluded from the localStorage persistence blob so prototype
  // state and backend data never mix on disk, and they are the authoritative
  // discriminator for "is this challenge/instance backend-managed?".
  const backendChallengeIdsRef = useRef<Set<string>>(new Set());
  const backendInstanceIdsRef = useRef<Set<string>>(new Set());

  const mapAdminChallengeToState = (bc: BackendAdminChallenge) => {
    const qStatus: QualityStatus =
      bc.quality_report?.validation_status === 'rejected' ? 'failed' : 'passed_basic';
    const pubStatus: Challenge['publication_status'] =
      bc.status === 'approved' ? 'published' : bc.status === 'rejected' || bc.status === 'disabled' ? 'archived' : 'draft';

    const artifacts: ChallengeArtifact[] = (bc.artifacts || []).map((a) => ({
      name: a.name,
      size: `${Math.max(0.1, a.size_bytes / 1024).toFixed(1)} KB`,
      mime_type: a.mime_type,
      content_preview: a.content_preview,
      data_url: a.data_url,
    }));

    const challenge: Challenge = {
      id: bc.id,
      template_id: bc.template_id,
      category_slug: (bc.category as CategorySlug) || 'misc',
      module_type: bc.template_id,
      title: bc.title,
      description: bc.description,
      story_context: bc.design?.design_json?.scenario?.story || bc.description,
      difficulty: (bc.difficulty as DifficultyLevel) || 'easy',
      points: bc.points,
      requires_docker: bc.delivery === 'docker',
      parameters: {
        seed: bc.design?.seed ?? 1,
        source: bc.design?.source ?? 'mock_llm',
        design_hash: bc.design?.design_hash ?? '',
      },
      artifacts,
      quality_status: qStatus,
      publication_status: pubStatus,
      quality_report: bc.quality_report || null,
      design_info: bc.design || null,
      created_at: bc.created_at,
    };

    const hints: ChallengeHint[] = (bc.hints || []).map((h) => ({
      id: `${bc.id}-h-${h.level}`,
      challenge_id: bc.id,
      sort_order: h.level,
      content: h.content,
      cost_points: h.penalty_points,
    }));

    const qr = bc.quality_report || {};
    const checks: QualityCheck[] = [];
    if (qr.correctness) {
      const rawChecks = qr.correctness.checks;
      const checkDetails = Array.isArray(rawChecks)
        ? rawChecks.map((c: any) => `${c.name}: ${c.passed ? 'PASS' : 'FAIL'}`).join(' • ')
        : rawChecks && typeof rawChecks === 'object'
        ? Object.entries(rawChecks)
            .map(([k, v]) => `${k}: ${v ? 'PASS' : 'FAIL'}`)
            .join(' • ')
        : 'Verified';
      checks.push({
        id: `${bc.id}-qc-corr`,
        challenge_id: bc.id,
        check_name: 'Hard Gate: Correctness & Leak Checks',
        status: qr.correctness.passed ? 'pass' : 'fail',
        details: checkDetails || 'Verified',
        checked_at: bc.created_at,
      });
    }
    if (qr.solvability) {
      const steps: string[] = Array.isArray(qr.solvability.steps)
        ? qr.solvability.steps
        : Array.isArray(qr.solvability.solver_steps)
        ? qr.solvability.solver_steps
        : [];
      checks.push({
        id: `${bc.id}-qc-solv`,
        challenge_id: bc.id,
        check_name: 'Hard Gate: Reference Solver Proof',
        status: qr.solvability.passed ? 'pass' : 'fail',
        details: `Steps: ${steps.join(' -> ') || 'verified'}`,
        checked_at: bc.created_at,
      });
    }
    if (typeof qr.total_score === 'number') {
      checks.push({
        id: `${bc.id}-qc-score`,
        challenge_id: bc.id,
        check_name: `5D Quality Score: ${qr.total_score}/100 (${qr.design_source || bc.design?.source || 'hybrid'})`,
        status: qr.total_score >= 70 ? 'pass' : 'warn',
        details: `Clarity=${qr.clarity?.score ?? '-'} | Creativity=${qr.creativity?.score ?? '-'} | Writeup=${qr.writeup?.score ?? '-'} | Digest=${qr.image_digest || bc.image_digest || 'n/a'}`,
        checked_at: bc.created_at,
      });
    }

    const pred: DifficultyPrediction | null = bc.difficulty_prediction
      ? {
        id: `${bc.id}-dp`,
        challenge_id: bc.id,
        predicted_difficulty: (bc.difficulty_prediction.predicted_level as DifficultyLevel) || challenge.difficulty,
        confidence: 0.92,
        model_used: bc.difficulty_prediction.rule_version || 'rules-v1.0',
        feature_summary: Object.entries(bc.difficulty_prediction.features || {})
          .map(([k, v]) => `${k}=${v}`)
          .join(', '),
        predicted_at: bc.created_at,
      }
      : null;

    const eventLink: EventChallenge = {
      id: `ec-${bc.event_id}-${bc.id}`,
      event_id: bc.event_id,
      challenge_id: bc.id,
      is_visible: pubStatus === 'published',
      added_at: bc.created_at,
    };

    return { challenge, hints, checks, pred, eventLink };
  };

  const syncBackendData = async (roleHint?: UserRoleType, userIdHint?: string) => {
    const alive = await autoctfApi.checkHealth();
    setBackendConnected(alive);
    if (!alive) return;

    const token = getBackendToken();

    // The backend is reachable: a failed event fetch is a real error and must
    // be surfaced instead of silently continuing with stale local data.
    let beEvents: BackendEventSummary[];
    try {
      beEvents = await autoctfApi.listEvents();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'unknown error';
      notify('error', `Backend is reachable but failed to load events — data shown may be stale (${msg}).`);
      return;
    }
    try {
      setBackendEventIds(new Set(beEvents.map((e) => e.id)));

      const activeRole = roleHint || currentRole;
      const activeUid = userIdHint || currentUserId;
      let loadedTemplates: BackendTemplateInfo[] = [];
      const fetchedChallenges: Challenge[] = [];
      const fetchedHints: ChallengeHint[] = [];
      const fetchedChecks: QualityCheck[] = [];
      const fetchedPreds: DifficultyPrediction[] = [];
      const fetchedLinks: EventChallenge[] = [];
      const fetchedInstances: ChallengeInstance[] = [];

      if (token && (activeRole === 'admin' || activeRole === 'organizer')) {
        try {
          loadedTemplates = await autoctfApi.listAdminTemplates();
          setBackendTemplates(loadedTemplates);
        } catch {
          // ignore if token belongs to player
        }
        for (const ev of beEvents) {
          try {
            const adminChs = await autoctfApi.listAdminEventChallenges(ev.id);
            for (const bc of adminChs) {
              const mapped = mapAdminChallengeToState(bc);
              fetchedChallenges.push(mapped.challenge);
              fetchedHints.push(...mapped.hints);
              fetchedChecks.push(...mapped.checks);
              if (mapped.pred) fetchedPreds.push(mapped.pred);
              fetchedLinks.push(mapped.eventLink);
            }
            const insts = await autoctfApi.listAdminInstances(ev.id);
            for (const i of insts) {
              fetchedInstances.push({
                id: i.id,
                event_id: i.event_id,
                challenge_id: i.challenge_id,
                user_id: activeUid || 'usr-admin-1',
                team_id: i.team_id,
                container_id: i.container_id,
                access_url: i.access_url,
                status: i.status as ChallengeInstance['status'],
                cpu_usage_pct: 2.1,
                memory_usage_mb: 64,
                started_at: new Date().toISOString(),
                expires_at: i.expires_at,
              });
            }
          } catch {
            // ignore
          }
        }
      } else if (token) {
        for (const ev of beEvents) {
          try {
            // No silent auto-registration: the backend enforces a verified
            // event registration, so players must register explicitly via the
            // events UI. Unregistered events simply yield no challenges here.
            const pChs = await autoctfApi.listPlayerEventChallenges(ev.id);
            for (const pc of pChs) {
              fetchedChallenges.push({
                id: pc.id,
                template_id: pc.template_id,
                category_slug: (pc.category as CategorySlug) || 'misc',
                module_type: pc.template_id || pc.category,
                title: pc.title,
                description: pc.description || '',
                story_context: pc.description || '',
                difficulty: (pc.difficulty as DifficultyLevel) || 'easy',
                points: pc.points,
                requires_docker: pc.delivery === 'docker',
                parameters: {},
                artifacts: [],
                quality_status: 'passed_basic',
                publication_status: 'published',
                created_at: new Date().toISOString(),
              });
              fetchedLinks.push({
                id: `ec-${ev.id}-${pc.id}`,
                event_id: ev.id,
                challenge_id: pc.id,
                is_visible: true,
                added_at: new Date().toISOString(),
              });
            }
          } catch {
            // ignore
          }
        }
      }

      // Record which entities came from the backend so they can be excluded
      // from localStorage persistence and identified unambiguously later.
      backendChallengeIdsRef.current = new Set(fetchedChallenges.map((c) => c.id));
      backendInstanceIdsRef.current = new Set(fetchedInstances.map((i) => i.id));

      setState((prev) => {
        const beSlugs = new Set(beEvents.map((e) => e.slug));
        const keptEvents = prev.events.filter((e) => !beSlugs.has(e.slug) && !beEvents.some((b) => b.id === e.id));
        const mergedBackendEvents: EventRecord[] = beEvents.map((be) => {
          const existing = prev.events.find((e) => e.id === be.id || e.slug === be.slug);
          return {
            id: be.id,
            organizer_id: existing?.organizer_id || 'usr-admin-1',
            organizer_name: existing?.organizer_name || 'AutoCTF Platform',
            name: be.name,
            slug: be.slug,
            short_description: be.description || existing?.short_description || 'Live AutoCTF backend event',
            full_description: be.description || existing?.full_description || 'Live AutoCTF backend event powered by hybrid generation.',
            banner_theme: existing?.banner_theme || 'cyber',
            start_at: existing?.start_at || new Date(Date.now() - 3600_000).toISOString(),
            end_at: existing?.end_at || new Date(Date.now() + 7 * 86400_000).toISOString(),
            registration_deadline: existing?.registration_deadline || new Date(Date.now() + 6 * 86400_000).toISOString(),
            categories: existing?.categories || ['web', 'crypto', 'forensics', 'reverse', 'misc'],
            participation_type: existing?.participation_type || 'both',
            min_team_size: existing?.min_team_size || 1,
            max_team_size: be.max_team_size || existing?.max_team_size || 4,
            max_participants: existing?.max_participants || 500,
            rules: existing?.rules || '1. Do not attack platform infrastructure.\n2. Submit unique dynamic flags.',
            prizes: existing?.prizes || 'Top finishers receive verified merit certificates.',
            points_config: existing?.points_config || { easy: 100, medium: 250, hard: 500 },
            visibility: existing?.visibility || 'public',
            status: (be.status as EventStatus) || 'live',
            created_at: be.created_at || existing?.created_at || new Date().toISOString(),
          };
        });

        const fetchedChIds = new Set(fetchedChallenges.map((c) => c.id));
        const beEvIdSet = new Set(beEvents.map((b) => b.id));
        const keptChallenges = prev.challenges.filter(
          (c) => c.id.startsWith('chl-') && !fetchedChIds.has(c.id)
        );
        const keptLinks = prev.event_challenges.filter(
          (ec) => ec.challenge_id.startsWith('chl-') && !beEvIdSet.has(ec.event_id) && !fetchedChIds.has(ec.challenge_id)
        );
        const keptHints = prev.challenge_hints.filter(
          (h) => h.challenge_id.startsWith('chl-') && !fetchedChIds.has(h.challenge_id)
        );
        const keptChecks = prev.quality_checks.filter(
          (q) => q.challenge_id.startsWith('chl-') && !fetchedChIds.has(q.challenge_id)
        );
        const keptPreds = prev.difficulty_predictions.filter(
          (p) => p.challenge_id.startsWith('chl-') && !fetchedChIds.has(p.challenge_id)
        );

        // Local registrations are never fabricated for backend events; they
        // only reflect registrations the player actually performed.
        const nextRegs = prev.event_registrations;

        return {
          ...prev,
          events: [...mergedBackendEvents, ...keptEvents],
          challenges: fetchedChallenges.length > 0 ? [...fetchedChallenges, ...keptChallenges] : prev.challenges,
          event_challenges: fetchedLinks.length > 0 ? [...fetchedLinks, ...keptLinks] : prev.event_challenges,
          challenge_hints: fetchedHints.length > 0 ? [...fetchedHints, ...keptHints] : prev.challenge_hints,
          quality_checks: fetchedChecks.length > 0 ? [...fetchedChecks, ...keptChecks] : prev.quality_checks,
          difficulty_predictions: fetchedPreds.length > 0 ? [...fetchedPreds, ...keptPreds] : prev.difficulty_predictions,
          challenge_instances:
            fetchedInstances.length > 0
              ? [...fetchedInstances, ...prev.challenge_instances.filter((i) => !beEvIdSet.has(i.event_id))]
              : prev.challenge_instances,
          event_registrations: nextRegs,
        };
      });
    } catch {
      // keep existing state if backend fetch fails
    }
  };

  useEffect(() => {
    const boot = async () => {
      const alive = await autoctfApi.checkHealth();
      setBackendConnected(alive);
      if (!alive) return;

      if (getBackendToken()) {
        // Production: validate the persisted session against the backend and
        // reconcile the local role with the authoritative backend role.
        try {
          const me = await autoctfApi.me();
          const backendRole: UserRoleType = me.role === 'admin' ? 'admin' : 'player';
          const userId = mirrorBackendUser(me);
          setCurrentUserId(userId);
          void syncBackendData(backendRole, userId);
        } catch {
          setBackendToken(null);
          setCurrentUserId(null);
          notify('info', 'Your session expired. Please sign in again.');
        }
        return;
      }

      await syncBackendData();
    };
    void boot();
  }, []);

  useEffect(() => {
    try {
      // Persist prototype/local state only. Records that came from the backend
      // during the last sync are re-fetched on demand and must not leak into
      // localStorage, where they would masquerade as authoritative local data.
      const beEvents = backendEventIds;
      const beChallenges = backendChallengeIdsRef.current;
      const beInstances = backendInstanceIdsRef.current;
      const persistable: AutoCTFState = {
        ...state,
        events: state.events.filter((e) => !beEvents.has(e.id)),
        challenges: state.challenges.filter((c) => !beChallenges.has(c.id)),
        challenge_hints: state.challenge_hints.filter((h) => !beChallenges.has(h.challenge_id)),
        quality_checks: state.quality_checks.filter((q) => !beChallenges.has(q.challenge_id)),
        difficulty_predictions: state.difficulty_predictions.filter(
          (p) => !beChallenges.has(p.challenge_id)
        ),
        event_challenges: state.event_challenges.filter((ec) => !beChallenges.has(ec.challenge_id)),
        challenge_instances: state.challenge_instances.filter((i) => !beInstances.has(i.id)),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
    } catch {
      // Ignore storage quota errors
    }
  }, [state, backendEventIds]);

  useEffect(() => {
    try {
      if (currentUserId) localStorage.setItem(AUTH_STORAGE_KEY, currentUserId);
      else localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, [currentUserId]);

  const notify = (type: ToastMessage['type'], text: string) => {
    const id = uid('toast');
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === currentUserId) || null,
    [state.users, currentUserId]
  );

  const currentRole = useMemo<UserRoleType | null>(() => {
    if (!currentUser) return null;
    const roleRec = state.user_roles.find((r) => r.user_id === currentUser.id);
    return roleRec?.role || 'player';
  }, [state.user_roles, currentUser]);

  const appendAudit = (prev: AutoCTFState, action: string, entityType: string, entityId: string, details: string) => {
    const actor = prev.users.find((u) => u.id === currentUserId);
    return [
      {
        id: uid('aud'),
        actor_user_id: currentUserId || 'system',
        actor_name: actor?.full_name || 'System',
        action,
        entity_type: entityType,
        entity_id: entityId,
        details,
        created_at: new Date().toISOString(),
      },
      ...prev.audit_logs.slice(0, 49),
    ];
  };

  // Mirror an authenticated backend identity into the local state store.
  // The backend role is authoritative: it always replaces any locally stored role.
  const mirrorBackendUser = (me: {
    id: string;
    full_name: string;
    email: string;
    role: string;
  }): string => {
    const backendRole: UserRoleType = me.role === 'admin' ? 'admin' : 'player';
    const existing =
      state.users.find((u) => u.email.toLowerCase() === me.email.toLowerCase()) ||
      state.users.find((u) => u.id === me.id);
    const userId = existing?.id || me.id;
    const now = new Date().toISOString();
    setState((prev) => {
      const prevExisting = prev.users.find((u) => u.id === userId);
      const users = prevExisting
        ? prev.users.map((u) =>
            u.id === userId
              ? { ...u, full_name: me.full_name || u.full_name, email: me.email, is_active: true }
              : u
          )
        : [
            ...prev.users,
            {
              id: userId,
              full_name: me.full_name,
              email: me.email,
              organization: 'Participant',
              is_active: true,
              created_at: now,
            },
          ];
      return {
        ...prev,
        users,
        user_roles: [
          ...prev.user_roles.filter((r) => r.user_id !== userId),
          { id: uid('ur'), user_id: userId, role: backendRole, assigned_at: now },
        ],
      };
    });
    return userId;
  };

  // Authoritative check for "is this challenge managed by the backend?".
  // Uses the ids recorded during the last sync; the pattern fallback covers
  // the window before the first successful sync (backend ids are
  // chl-<10 hex>, while prototype/seed ids are human-readable slugs).
  const isBackendManagedChallenge = (id: string): boolean => {
    if (!getBackendToken()) return false;
    if (backendChallengeIdsRef.current.has(id)) return true;
    return /^chl-[0-9a-f]{10}$/.test(id);
  };

  // Helper to obtain a backend JWT cleanly when backend is reachable
  const authenticateBackend = async (
    fullName: string,
    email: string,
    password: string,
    role: 'admin' | 'player',
    userId: string
  ) => {
    try {
      const alive = await autoctfApi.checkHealth();
      setBackendConnected(alive);
      if (!alive) return;
      try {
        const res = await autoctfApi.login(email, password);
        setBackendToken(res.access_token);
        await syncBackendData(res.role as UserRoleType, userId);
      } catch {
        try {
          const reg = await autoctfApi.register(fullName, email, password, role);
          setBackendToken(reg.access_token);
          await syncBackendData(reg.role as UserRoleType, userId);
        } catch {
          // Email already exists with another password in DB — ignore silent auto-auth
        }
      }
    } catch {
      // Backend offline -> stay in local simulation cleanly
    }
  };

  // Auth
  const login = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; role?: UserRoleType; error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password.trim()) {
      return { ok: false, error: 'Email and password are required.' };
    }

    // Production: the backend is the single source of truth for credentials
    // and roles. Passwords are verified server-side, the granted role comes
    // from the backend, unknown emails are rejected, and no local role can
    // be escalated from the login form.
    let tokenRes: { access_token: string; role: string };
    try {
      tokenRes = await autoctfApi.login(cleanEmail, password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      return {
        ok: false,
        error: /invalid email or password/i.test(msg)
          ? 'Invalid email or password.'
          : `Login failed: ${msg}`,
      };
    }
    setBackendToken(tokenRes.access_token);
    setBackendConnected(true);

    let me: { id: string; full_name: string; email: string; role: string };
    try {
      me = await autoctfApi.me();
    } catch {
      setBackendToken(null);
      return {
        ok: false,
        error: 'Signed in, but the backend profile could not be loaded. Please try again.',
      };
    }

    const backendRole: UserRoleType = me.role === 'admin' ? 'admin' : 'player';
    const userId = mirrorBackendUser(me);
    setCurrentUserId(userId);
    void syncBackendData(backendRole, userId);
    notify('success', `Signed in as ${me.full_name} (${backendRole})`);
    return { ok: true, role: backendRole };
  };

  const loginDemo = (role: 'admin' | 'player' | 'developer'): UserRoleType => {
    const userId =
      role === 'developer' ? 'usr-dev-1' : role === 'admin' ? 'usr-admin-1' : 'usr-player-1';
    const user = state.users.find((u) => u.id === userId);
    setCurrentUserId(userId);
    if (role === 'admin') {
      void authenticateBackend(
        user?.full_name || 'AutoCTF Organizer',
        'admin@autoctf.io',
        'AutoCTFAdmin2026!',
        'admin',
        userId
      );
    } else if (role === 'player') {
      void authenticateBackend(
        user?.full_name || 'Demo Player',
        'player@autoctf.io',
        'AutoCTFPlayer2026!',
        'player',
        userId
      );
    } else {
      setBackendToken(null);
    }
    notify('success', `Signed in to ${role.toUpperCase()} workspace as ${user?.full_name || role}`);
    return role;
  };

  const registerAccount = async (input: {
    fullName: string;
    email: string;
    password: string;
    organization: string;
    role: 'player' | 'organizer';
  }): Promise<{ ok: boolean; error?: string }> => {
    const cleanEmail = input.email.trim().toLowerCase();
    if (!input.fullName.trim() || !cleanEmail || input.password.length < 8) {
      return { ok: false, error: 'Please fill all fields and use a password of at least 8 characters.' };
    }

    // Production: register against the backend. Public registration always
    // creates a player account; organizer/admin privileges require approval
    // by an existing administrator (POST /admin/users on the backend).
    try {
      const reg = await autoctfApi.register(input.fullName.trim(), cleanEmail, input.password, 'player');
        setBackendToken(reg.access_token);
        setBackendConnected(true);
        const userId = mirrorBackendUser({
          id: reg.id,
          full_name: input.fullName.trim(),
          email: reg.email,
          role: reg.role,
        });
        setCurrentUserId(userId);
        void syncBackendData('player', userId);
        notify('success', 'Account created successfully!');
        if (input.role === 'organizer') {
          notify(
            'info',
            'Organizer privileges require platform approval. You are signed in as a player until an administrator grants admin access.'
          );
        }
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Registration failed';
        return {
          ok: false,
          error: /email already registered/i.test(msg)
            ? 'An account with this email already exists.'
            : `Registration failed: ${msg}`,
        };
      }

    // Prototype mode: local simulated registration
    if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: 'An account with this email already exists.' };
    }
    const newUserId = uid('usr');
    const now = new Date().toISOString();
    const newUser: User = {
      id: newUserId,
      full_name: input.fullName.trim(),
      email: cleanEmail,
      organization: input.organization.trim() || 'Independent',
      is_active: true,
      created_at: now,
    };
    setState((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      user_roles: [
        ...prev.user_roles,
        { id: uid('ur'), user_id: newUserId, role: input.role, assigned_at: now },
      ],
    }));
    setCurrentUserId(newUserId);
    void authenticateBackend(
      newUser.full_name,
      cleanEmail,
      input.password,
      input.role === 'organizer' ? 'admin' : 'player',
      newUserId
    );
    notify('success', 'Account created successfully!');
    return { ok: true };
  };

  const logout = () => {
    setCurrentUserId(null);
    setBackendToken(null);
    notify('info', 'You have been signed out.');
  };

  // Public
  const submitContactEnquiry = (input: {
    full_name: string;
    email: string;
    organization: string;
    phone?: string;
    enquiry_type: EnquiryType;
    subject: string;
    message: string;
  }) => {
    if (!input.full_name.trim() || !input.email.includes('@') || !input.subject.trim() || !input.message.trim()) {
      return { ok: false, error: 'Please complete all required fields with a valid email address.' };
    }
    setState((prev) => ({
      ...prev,
      contact_messages: [
        {
          id: uid('msg'),
          ...input,
          status: 'New',
          created_at: new Date().toISOString(),
        },
        ...prev.contact_messages,
      ],
    }));
    notify('success', 'Your enquiry has been saved. Our team will respond shortly.');
    return { ok: true };
  };

  const selectPlanSimulated = (planCode: string) => {
    notify(
      'info',
      `Selected ${planCode} plan (prototype mode — no payment gateway required). Sign in as Organizer to manage events.`
    );
  };

  // Admin Event Management
  const createEvent = async (
    input: Omit<EventRecord, 'id' | 'organizer_id' | 'organizer_name' | 'created_at'>
  ): Promise<EventRecord> => {
    let eventId = uid('evt');
    let usedBackend = false;
    if (await autoctfApi.checkHealth()) {
      setBackendConnected(true);
      if (getBackendToken()) {
        try {
          const be = await autoctfApi.createEvent({
            name: input.name,
            slug: input.slug,
            description: input.short_description || input.full_description || '',
            max_team_size: input.max_team_size,
          });
          eventId = be.id;
          usedBackend = true;
          setBackendEventIds((prev) => new Set([...Array.from(prev), be.id]));
        } catch (err: any) {
          notify('error', `Backend event error: ${err?.message || 'failed'}`);
        }
      }
    }

    const newEvent: EventRecord = {
      ...input,
      id: eventId,
      organizer_id: currentUser?.id || 'usr-admin-1',
      organizer_name: currentUser?.organization || 'AutoCTF Team',
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      events: [newEvent, ...prev.events],
      audit_logs: appendAudit(
        prev,
        'EVENT_CREATED',
        'event',
        newEvent.id,
        `Created event "${newEvent.name}"${usedBackend ? ' (Backend DB)' : ''}`
      ),
    }));
    notify('success', `Event "${newEvent.name}" created.`);
    return newEvent;
  };

  const updateEvent = (eventId: string, patch: Partial<EventRecord>) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === eventId ? { ...e, ...patch } : e)),
      audit_logs: appendAudit(prev, 'EVENT_UPDATED', 'event', eventId, `Updated event settings`),
    }));
    notify('success', 'Event updated.');
  };

  const buildResultCertificatesForEvent = (
    prev: AutoCTFState,
    eventId: string,
    onlyScorers = false
  ): CertificateRecord[] => {
    const sortedScores = prev.scores
      .filter((s) => s.event_id === eventId)
      .sort((a, b) =>
        b.total_points !== a.total_points
          ? b.total_points - a.total_points
          : new Date(a.last_solve_at).getTime() - new Date(b.last_solve_at).getTime()
      );

    const tpl = prev.certificate_templates.find((t) => t.event_id === eventId);
    const regs = prev.event_registrations.filter(
      (r) => r.event_id === eventId && r.status === 'confirmed'
    );

    const generated: CertificateRecord[] = [];
    const nowIso = new Date().toISOString();

    regs.forEach((reg) => {
      const alreadyIssued = prev.certificates.some(
        (c) => c.event_id === eventId && c.user_id === reg.user_id && c.status === 'issued'
      );
      if (alreadyIssued) return;

      const scoreIdx = sortedScores.findIndex((s) =>
        reg.team_id ? s.team_id === reg.team_id : s.user_id === reg.user_id
      );
      const score = scoreIdx >= 0 ? sortedScores[scoreIdx] : undefined;
      const points = score?.total_points ?? 0;
      const solved = score?.solved_count ?? 0;
      const rank = scoreIdx >= 0 ? scoreIdx + 1 : null;

      if (onlyScorers && solved === 0) return;

      let achievement = 'Certificate of Participation';
      let rankLabel = `Completed (${points} pts)`;

      if (points > 0 && rank === 1) {
        achievement = 'Certificate of Excellence — 1st Place Winner';
        rankLabel = `Rank #1 (${points} pts • ${solved} solved)`;
      } else if (points > 0 && rank === 2) {
        achievement = 'Certificate of Excellence — 2nd Place Runner-Up';
        rankLabel = `Rank #2 (${points} pts • ${solved} solved)`;
      } else if (points > 0 && rank === 3) {
        achievement = 'Certificate of Excellence — 3rd Place Finisher';
        rankLabel = `Rank #3 (${points} pts • ${solved} solved)`;
      } else if (solved > 0 && rank !== null) {
        achievement = 'Certificate of Merit — Event Finisher';
        rankLabel = `Rank #${rank} (${points} pts • ${solved} solved)`;
      }

      const code = `ACTF-2026-${Math.floor(1000 + Math.random() * 9000)}-${generated.length + 1}`;
      generated.push({
        id: uid('cert'),
        certificate_code: code,
        template_id: tpl?.id,
        event_id: eventId,
        user_id: reg.user_id,
        achievement,
        rank_label: rankLabel,
        pdf_file_path: `/certificates/${code}.pdf`,
        status: 'issued',
        issued_at: nowIso,
      });
    });

    return generated;
  };

  const transitionEventStatus = (eventId: string, status: EventStatus) => {
    let autoCount = 0;
    setState((prev) => {
      const updatedEvents = prev.events.map((e) => (e.id === eventId ? { ...e, status } : e));
      let nextCertificates = prev.certificates;
      let logs = appendAudit(
        prev,
        'EVENT_STATUS_CHANGED',
        'event',
        eventId,
        `Transitioned status to ${status}`
      );

      if (status === 'completed') {
        const autoCerts = buildResultCertificatesForEvent(prev, eventId, false);
        autoCount = autoCerts.length;
        if (autoCerts.length > 0) {
          nextCertificates = [...autoCerts, ...prev.certificates];
          logs = [
            {
              id: uid('aud'),
              actor_user_id: currentUserId || 'system',
              actor_name: currentUser?.full_name || 'System',
              action: 'CERTIFICATES_AUTO_GENERATED',
              entity_type: 'event',
              entity_id: eventId,
              details: `Automatically generated ${autoCerts.length} result-based certificates upon event completion`,
              created_at: new Date().toISOString(),
            },
            ...logs.slice(0, 48),
          ];
        }
      }

      return {
        ...prev,
        events: updatedEvents,
        certificates: nextCertificates,
        audit_logs: logs,
      };
    });

    if (backendEventIds.has(eventId) && getBackendToken()) {
      void autoctfApi.updateEvent(eventId, { status }).catch(() => undefined);
    }

    if (status === 'completed' && autoCount > 0) {
      notify('success', `Event completed and ${autoCount} result-based certificates generated automatically.`);
    } else {
      notify('success', `Event status set to ${status}.`);
    }
  };

  // Challenge Generation Pipeline
  const startGenerationJob = async (
    input: GeneratePipelineInput,
    onStep?: (step: number) => void
  ): Promise<GenerationJob> => {
    const jobId = uid('job');
    const createdAt = new Date().toISOString();
    const initialJob: GenerationJob = {
      id: jobId,
      event_id: input.eventId,
      created_by: currentUser?.id || 'usr-admin-1',
      total_count: input.totalCount,
      easy_count: input.easyCount,
      medium_count: input.mediumCount,
      hard_count: input.hardCount,
      selected_categories: input.categories,
      selected_modules: input.modules,
      points_distribution: input.pointsDistribution,
      enable_hints: input.enableHints,
      use_seed_randomization: input.useSeedRandomization,
      random_seed: input.randomSeed || `SEED-${Date.now().toString(36).toUpperCase()}`,
      current_step: 1,
      status: 'running',
      created_at: createdAt,
    };

    setState((prev) => ({
      ...prev,
      generation_jobs: [initialJob, ...prev.generation_jobs],
    }));

    // Real backend hybrid factory path (never falls back to stub service_route.txt)
    const alive = await autoctfApi.checkHealth();
    setBackendConnected(alive);
    if (alive && !getBackendToken()) {
      const failedJob: GenerationJob = {
        ...initialJob,
        status: 'failed',
        error_message: 'Backend Factory server unreachable or Admin session expired. Sign in via /login and ensure uvicorn is running on :8000.',
        completed_at: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        generation_jobs: prev.generation_jobs.map((j) => (j.id === jobId ? failedJob : j)),
      }));
      notify('error', failedJob.error_message!);
      return failedJob;
    }

    try {
      let targetEventId = input.eventId;
      if (!backendEventIds.has(targetEventId)) {
        const evObj = state.events.find((e) => e.id === targetEventId);
        const createdEv = await autoctfApi.createEvent({
          name: evObj?.name || 'AutoCTF Event',
          slug: `${evObj?.slug || 'event'}-${Date.now().toString(36)}`,
          description: evObj?.short_description || '',
          max_team_size: evObj?.max_team_size || 4,
        });
        targetEventId = createdEv.id;
      }

      const difficulties: DifficultyLevel[] = [
        ...Array<DifficultyLevel>(input.easyCount).fill('easy'),
        ...Array<DifficultyLevel>(input.mediumCount).fill('medium'),
        ...Array<DifficultyLevel>(input.hardCount).fill('hard'),
      ];
      const moduleTypeMap: Record<string, { cat: CategorySlug; hint?: string }> = {
        'SQL Injection': { cat: 'web', hint: 'sqli' },
        'SQLi UNION Search': { cat: 'web', hint: 'sqli_union' },
        IDOR: { cat: 'web', hint: 'idor' },
        'JWT Weak Secret': { cat: 'web', hint: 'jwt' },
        Caesar: { cat: 'crypto', hint: 'layered' },
        'Layered Cipher': { cat: 'crypto', hint: 'layered' },
        'Weak RSA': { cat: 'crypto', hint: 'rsa' },
        'Substitution Cipher': { cat: 'crypto', hint: 'substitution' },
        'Log analysis': { cat: 'forensics', hint: 'log' },
        'Image Metadata': { cat: 'forensics', hint: 'image' },
        'Source-code logic analysis': { cat: 'reverse', hint: 'keycheck' },
        'Reverse Checksum': { cat: 'reverse', hint: 'checksum' },
        Encoding: { cat: 'misc', hint: 'encoding' },
        'Archive Wordlist': { cat: 'misc', hint: 'archive' },
      };

      const cats = input.categories.length > 0 ? input.categories : (['web', 'crypto'] as CategorySlug[]);
      const baseSeedMatch = String(input.randomSeed || '').match(/\d+/);
      const baseSeed = baseSeedMatch ? Number(baseSeedMatch[0]) : Math.floor(Math.random() * 900) + 10;
      const createdIds: string[] = [];

      onStep?.(1);
      for (let i = 0; i < difficulties.length; i += 1) {
        const diff = difficulties[i];
        const cat = cats[i % cats.length];
        const matchingMod = input.modules.find((m) => moduleTypeMap[m]?.cat === cat);
        const challengeTypeHint = matchingMod ? moduleTypeMap[matchingMod]?.hint : undefined;
        onStep?.(Math.min(5, 2 + (i % 4)));
        const genRes = await autoctfApi.generateChallenges({
          event_id: targetEventId,
          category: cat,
          challenge_type: challengeTypeHint,
          difficulty: diff,
          theme: input.theme || 'hospital',
          count: 1,
          seed: input.useSeedRandomization ? baseSeed + i : Math.floor(Math.random() * 9000) + 1,
          points: input.pointsDistribution[diff],
          llm_provider: input.llmProvider,
        });
        // Generation is asynchronous on the backend (202 + job polling).
        const finishedJob = await pollGenerationJob(genRes.job_id);
        if (finishedJob.status === 'failed') {
          throw new Error(finishedJob.error || 'Challenge generation failed on the backend.');
        }
        createdIds.push(...(finishedJob.challenge_ids ?? []));
      }

      onStep?.(6);
      await syncBackendData();
      const completedJob: GenerationJob = {
        ...initialJob,
        event_id: targetEventId,
        current_step: 6,
        status: 'completed',
        completed_at: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        generation_jobs: prev.generation_jobs.map((j) => (j.id === jobId ? completedJob : j)),
      }));
      notify('success', `Generated ${createdIds.length} real verified challenge(s) via AutoCTF Factory!`);
      return completedJob;
    } catch (err: any) {
      const failedJob: GenerationJob = {
        ...initialJob,
        status: 'failed',
        error_message: err?.message || 'Challenge generation failed.',
        completed_at: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        generation_jobs: prev.generation_jobs.map((j) => (j.id === jobId ? failedJob : j)),
      }));
      notify('error', `Generation error: ${failedJob.error_message}`);
      return failedJob;
    }
  };

  const updateChallenge = (challengeId: string, patch: Partial<Challenge>) => {
    if (isBackendManagedChallenge(challengeId)) {
      void autoctfApi
        .updateAdminChallenge(challengeId, {
          title: patch.title,
          description: patch.description,
          difficulty: patch.difficulty,
          points: patch.points,
        })
        .catch(() => undefined);
    }
    setState((prev) => ({
      ...prev,
      challenges: prev.challenges.map((c) => (c.id === challengeId ? { ...c, ...patch } : c)),
    }));
    notify('success', 'Challenge updated.');
  };

  const regenerateChallenge = (challengeId: string) => {
    const newNonce = Math.floor(Math.random() * 9000) + 1000;
    setState((prev) => ({
      ...prev,
      challenges: prev.challenges.map((c) =>
        c.id === challengeId
          ? {
            ...c,
            parameters: { ...c.parameters, nonce: newNonce },
            quality_status: 'needs_review',
            publication_status: 'draft',
          }
          : c
      ),
      audit_logs: appendAudit(prev, 'CHALLENGE_REGENERATED', 'challenge', challengeId, `Regenerated parameters (nonce ${newNonce})`),
    }));
    notify('info', 'Challenge parameters regenerated and marked for review.');
  };

  const approveChallenge = (challengeId: string) => {
    if (isBackendManagedChallenge(challengeId)) {
      void autoctfApi
        .publishChallenge(challengeId)
        .then(() => syncBackendData())
        .catch((e) => notify('error', `Publish failed: ${e?.message || 'hard gate check'}`));
    }
    setState((prev) => ({
      ...prev,
      challenges: prev.challenges.map((c) =>
        c.id === challengeId ? { ...c, publication_status: 'published' } : c
      ),
      event_challenges: prev.event_challenges.map((ec) =>
        ec.challenge_id === challengeId ? { ...ec, is_visible: true } : ec
      ),
      audit_logs: appendAudit(prev, 'CHALLENGE_APPROVED', 'challenge', challengeId, 'Approved & published challenge'),
    }));
    notify('success', 'Challenge approved & published.');
  };

  const setChallengePublication = (challengeId: string, status: Challenge['publication_status']) => {
    if (isBackendManagedChallenge(challengeId)) {
      const fn =
        status === 'published' || status === 'approved'
          ? autoctfApi.publishChallenge(challengeId)
          : status === 'archived'
            ? autoctfApi.disableChallenge(challengeId)
            : autoctfApi.rejectChallenge(challengeId);
      void fn.then(() => syncBackendData()).catch((e) => notify('error', `Update failed: ${e?.message || ''}`));
    }
    setState((prev) => ({
      ...prev,
      challenges: prev.challenges.map((c) =>
        c.id === challengeId ? { ...c, publication_status: status } : c
      ),
      event_challenges: prev.event_challenges.map((ec) =>
        ec.challenge_id === challengeId ? { ...ec, is_visible: status === 'published' } : ec
      ),
      audit_logs: appendAudit(prev, 'CHALLENGE_PUBLICATION_UPDATED', 'challenge', challengeId, `Status changed to ${status}`),
    }));
    notify('success', `Challenge status set to ${status}.`);
  };

  const attachChallengeToEvent = (eventId: string, challengeId: string) => {
    setState((prev) => {
      if (prev.event_challenges.some((ec) => ec.event_id === eventId && ec.challenge_id === challengeId)) {
        return prev;
      }
      return {
        ...prev,
        event_challenges: [
          ...prev.event_challenges,
          { id: uid('ec'), event_id: eventId, challenge_id: challengeId, is_visible: true, added_at: new Date().toISOString() },
        ],
      };
    });
  };

  // Player real dynamic artifact fetcher & zip downloader
  const fetchPlayerChallengeArtifacts = async (challengeId: string): Promise<ChallengeArtifact[]> => {
    const ch = state.challenges.find((c) => c.id === challengeId);
    if (isBackendManagedChallenge(challengeId)) {
      try {
        const res = await autoctfApi.getPlayerArtifacts(challengeId);
        const mapped: ChallengeArtifact[] = (res.files || []).map((a) => ({
          name: a.name,
          size: `${Math.max(0.1, a.size_bytes / 1024).toFixed(1)} KB`,
          mime_type: a.mime_type,
          content_preview: a.content_preview,
          data_url: a.data_url,
        }));
        if (mapped.length > 0) {
          setState((prev) => ({
            ...prev,
            challenges: prev.challenges.map((c) =>
              c.id === challengeId ? { ...c, artifacts: mapped } : c
            ),
          }));
        }
        return mapped;
      } catch {
        // fallback to already loaded artifacts
      }
    }
    return ch?.artifacts || [];
  };

  const downloadRealChallengeZip = async (challengeId: string, filename?: string): Promise<void> => {
    if (isBackendManagedChallenge(challengeId)) {
      try {
        const blob = await autoctfApi.downloadChallengeZip(challengeId);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename || `${challengeId}.zip`;
        a.click();
        URL.revokeObjectURL(url);
        notify('success', 'Downloaded per-team dynamic challenge archive (.zip).');
        return;
      } catch (err: any) {
        notify('error', `Archive download error: ${err?.message || 'failed'}`);
        return;
      }
    }
    const ch = state.challenges.find((c) => c.id === challengeId);
    const art = ch?.artifacts[0];
    if (art) {
      const blob = new Blob([art.content_preview], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = art.name;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  // Docker / Local Target Instances
  const startChallengeInstance = async (
    eventId: string,
    challengeId: string
  ): Promise<{ ok: boolean; instance?: ChallengeInstance; error?: string }> => {
    if (!currentUser) return { ok: false, error: 'Authentication required.' };
    const event = state.events.find((e) => e.id === eventId);
    if (!event) return { ok: false, error: 'Event not found.' };
    if (currentRole === 'player' && event.status !== 'live') {
      return { ok: false, error: `Challenge containers can only be launched while the event is live (currently ${event.status}).` };
    }
    const ch = state.challenges.find((c) => c.id === challengeId);
    if (!ch) return { ok: false, error: 'Challenge not found.' };

    // Backend live container / dev Flask subprocess launch. Only challenges
    // confirmed as backend-managed take this path; prototype challenges never
    // hit the backend (and never silently "succeed").
    if (isBackendManagedChallenge(challengeId)) {
      try {
        const res = await autoctfApi.startInstance(challengeId);
        const inst: ChallengeInstance = {
          id: res.instance_id,
          event_id: eventId,
          challenge_id: challengeId,
          user_id: currentUser.id,
          container_id: res.access_url.includes('127.0.0.1') ? `dev-flask` : `ctr-${res.instance_id.slice(-6)}`,
          access_url: res.access_url,
          status: 'running',
          cpu_usage_pct: 2.4,
          memory_usage_mb: 48,
          started_at: new Date().toISOString(),
          expires_at: res.expires_at,
        };
        setState((prev) => ({
          ...prev,
          challenge_instances: [
            inst,
            ...prev.challenge_instances.filter(
              (i) => !(i.challenge_id === challengeId && i.user_id === currentUser.id)
            ),
          ],
        }));
        notify('success', `Live challenge target started at ${res.access_url}`);
        return { ok: true, instance: inst };
      } catch (err: any) {
        notify('error', `Start failed: ${err?.message || 'backend error'}`);
        return { ok: false, error: err?.message || 'Failed to start instance' };
      }
    }

    const reg = state.event_registrations.find(
      (r) => r.event_id === eventId && r.user_id === currentUser.id
    );
    if (!reg && currentRole !== 'admin') {
      return { ok: false, error: 'Please register for this event before launching an instance.' };
    }

    // Reuse existing running instance for user/team
    const existing = state.challenge_instances.find(
      (i) =>
        i.event_id === eventId &&
        i.challenge_id === challengeId &&
        i.status === 'running' &&
        (reg?.team_id ? i.team_id === reg.team_id : i.user_id === currentUser.id)
    );
    if (existing) {
      return { ok: true, instance: existing };
    }

    const img = state.docker_images.find((d) => d.challenge_id === challengeId);
    const shortId = Math.random().toString(16).slice(2, 10);
    const ttlMs = state.settings.default_instance_ttl_minutes * 60 * 1000;
    const now = new Date();
    const inst: ChallengeInstance = {
      id: uid('inst'),
      event_id: eventId,
      challenge_id: challengeId,
      docker_image_id: img?.id,
      user_id: currentUser.id,
      team_id: reg?.team_id,
      container_id: `ctr-${shortId}`,
      access_url: state.settings.college_lan_mode
        ? `http://10.42.10.5:${Math.floor(20000 + Math.random() * 10000)}`
        : `https://inst-${shortId}.arena.autoctf.local`,
      status: 'running',
      cpu_usage_pct: Number((2.5 + Math.random() * 5).toFixed(1)),
      memory_usage_mb: Math.floor(55 + Math.random() * 45),
      started_at: now.toISOString(),
      expires_at: new Date(now.getTime() + ttlMs).toISOString(),
    };

    const regId = reg?.id || 'admin-preview';
    const hasFlag = state.instance_flags.some(
      (f) => f.event_id === eventId && f.challenge_id === challengeId && f.registration_id === regId
    );
    const dynamicToken = makeFlagToken(ch.category_slug);

    setState((prev) => ({
      ...prev,
      challenge_instances: [inst, ...prev.challenge_instances],
      instance_flags: hasFlag
        ? prev.instance_flags
        : [
          ...prev.instance_flags,
          {
            id: uid('flg'),
            event_id: eventId,
            challenge_id: challengeId,
            instance_id: inst.id,
            registration_id: regId,
            flag_hmac_digest: simpleHash(dynamicToken),
            demo_flag_token: dynamicToken,
            key_version: 1,
            created_at: now.toISOString(),
          },
        ],
    }));

    notify('success', `Isolated Docker container ${inst.container_id} started.`);
    return { ok: true, instance: inst };
  };

  const stopChallengeInstance = (instanceId: string) => {
    if (getBackendToken()) {
      void autoctfApi.stopInstance(instanceId).catch(() => undefined);
    }
    setState((prev) => ({
      ...prev,
      challenge_instances: prev.challenge_instances.map((i) =>
        i.id === instanceId ? { ...i, status: 'stopped', cpu_usage_pct: 0, memory_usage_mb: 0, stopped_at: new Date().toISOString() } : i
      ),
    }));
    notify('info', 'Container instance stopped.');
  };

  const restartChallengeInstance = (instanceId: string) => {
    const ttlMs = state.settings.default_instance_ttl_minutes * 60 * 1000;
    const now = new Date();
    setState((prev) => ({
      ...prev,
      challenge_instances: prev.challenge_instances.map((i) =>
        i.id === instanceId
          ? {
            ...i,
            status: 'running',
            cpu_usage_pct: 3.4,
            memory_usage_mb: 64,
            started_at: now.toISOString(),
            expires_at: new Date(now.getTime() + ttlMs).toISOString(),
          }
          : i
      ),
    }));
    notify('success', 'Container restarted with refreshed TTL.');
  };

  // Player Registration & Teams
  const registerForEvent = async (
    eventId: string,
    mode: 'individual' | 'team',
    teamName?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser) return { ok: false, error: 'Please log in to register for this event.' };
    const event = state.events.find((e) => e.id === eventId);
    if (!event) return { ok: false, error: 'Event not found.' };

    if (state.event_registrations.some((r) => r.event_id === eventId && r.user_id === currentUser.id)) {
      return { ok: false, error: 'You are already registered for this event.' };
    }
    const totalRegs = state.event_registrations.filter((r) => r.event_id === eventId).length;
    if (totalRegs >= event.max_participants) {
      return { ok: false, error: 'Participant limit reached for this event.' };
    }

    // Backend events require a verified registration server-side before any
    // challenge access; register there first so local state mirrors reality.
    if (backendEventIds.has(eventId) && getBackendToken()) {
      try {
        if (mode === 'team') {
          await autoctfApi.createTeam(eventId, (teamName || '').trim());
        } else {
          await autoctfApi.registerForEvent(eventId);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Registration failed';
        return { ok: false, error: `Backend registration failed: ${msg}` };
      }
    }

    let createdTeamId: string | undefined;
    const now = new Date().toISOString();

    if (mode === 'team') {
      if (!teamName || teamName.trim().length < 2) {
        return { ok: false, error: 'Please provide a valid team name (at least 2 characters).' };
      }
      if (
        state.teams.some(
          (t) => t.event_id === eventId && t.name.toLowerCase() === teamName.trim().toLowerCase()
        )
      ) {
        return { ok: false, error: 'A team with that name already exists in this event.' };
      }
      createdTeamId = uid('team');
      const inviteCode = `${teamName.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'TEAM'}-${Math.floor(1000 + Math.random() * 9000)}`;
      setState((prev) => ({
        ...prev,
        teams: [
          ...prev.teams,
          {
            id: createdTeamId!,
            event_id: eventId,
            name: teamName.trim(),
            invite_code: inviteCode,
            leader_id: currentUser.id,
            created_at: now,
          },
        ],
        team_members: [
          ...prev.team_members,
          { id: uid('tm'), team_id: createdTeamId!, user_id: currentUser.id, role: 'leader', joined_at: now },
        ],
        event_registrations: [
          ...prev.event_registrations,
          {
            id: uid('reg'),
            event_id: eventId,
            user_id: currentUser.id,
            team_id: createdTeamId,
            participation_mode: 'team',
            status: 'confirmed',
            registered_at: now,
          },
        ],
        scores: [
          ...prev.scores,
          {
            id: uid('scr'),
            event_id: eventId,
            team_id: createdTeamId,
            display_name: teamName.trim(),
            solved_count: 0,
            total_points: 0,
            last_solve_at: now,
          },
        ],
      }));
      notify('success', `Registered for ${event.name} with team "${teamName.trim()}"!`);
      return { ok: true };
    }

    setState((prev) => ({
      ...prev,
      event_registrations: [
        ...prev.event_registrations,
        {
          id: uid('reg'),
          event_id: eventId,
          user_id: currentUser.id,
          participation_mode: 'individual',
          status: 'confirmed',
          registered_at: now,
        },
      ],
      scores: [
        ...prev.scores,
        {
          id: uid('scr'),
          event_id: eventId,
          user_id: currentUser.id,
          display_name: currentUser.full_name,
          solved_count: 0,
          total_points: 0,
          last_solve_at: now,
        },
      ],
    }));
    notify('success', `Registered individually for ${event.name}!`);
    return { ok: true };
  };

  const createTeamForEvent = (eventId: string, teamName: string) => {
    if (!currentUser) return { ok: false, error: 'Login required.' };
    if (teamName.trim().length < 2) return { ok: false, error: 'Team name too short.' };
    if (state.teams.some((t) => t.event_id === eventId && t.name.toLowerCase() === teamName.trim().toLowerCase())) {
      return { ok: false, error: 'Team name already taken for this event.' };
    }
    const now = new Date().toISOString();
    const teamId = uid('team');
    const inviteCode = `${teamName.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'TEAM'}-${Math.floor(1000 + Math.random() * 9000)}`;

    setState((prev) => {
      const existingReg = prev.event_registrations.find(
        (r) => r.event_id === eventId && r.user_id === currentUser.id
      );
      return {
        ...prev,
        teams: [
          ...prev.teams,
          { id: teamId, event_id: eventId, name: teamName.trim(), invite_code: inviteCode, leader_id: currentUser.id, created_at: now },
        ],
        team_members: [
          ...prev.team_members,
          { id: uid('tm'), team_id: teamId, user_id: currentUser.id, role: 'leader', joined_at: now },
        ],
        event_registrations: existingReg
          ? prev.event_registrations.map((r) =>
            r.id === existingReg.id ? { ...r, team_id: teamId, participation_mode: 'team' } : r
          )
          : [
            ...prev.event_registrations,
            { id: uid('reg'), event_id: eventId, user_id: currentUser.id, team_id: teamId, participation_mode: 'team', status: 'confirmed', registered_at: now },
          ],
        scores: [
          ...prev.scores,
          { id: uid('scr'), event_id: eventId, team_id: teamId, display_name: teamName.trim(), solved_count: 0, total_points: 0, last_solve_at: now },
        ],
      };
    });
    notify('success', `Team "${teamName.trim()}" created! Invite code: ${inviteCode}`);
    return { ok: true, inviteCode };
  };

  const joinTeamByCode = (eventId: string, inviteCode: string) => {
    if (!currentUser) return { ok: false, error: 'Login required.' };
    const event = state.events.find((e) => e.id === eventId);
    const team = state.teams.find(
      (t) => t.event_id === eventId && t.invite_code.toUpperCase() === inviteCode.trim().toUpperCase()
    );
    if (!team) return { ok: false, error: 'Invalid invite code for this event.' };

    const members = state.team_members.filter((m) => m.team_id === team.id);
    if (event && members.length >= event.max_team_size) {
      return { ok: false, error: `Team is already full (max ${event.max_team_size} members).` };
    }
    if (members.some((m) => m.user_id === currentUser.id)) {
      return { ok: false, error: 'You are already a member of this team.' };
    }

    const now = new Date().toISOString();
    setState((prev) => {
      const existingReg = prev.event_registrations.find(
        (r) => r.event_id === eventId && r.user_id === currentUser.id
      );
      return {
        ...prev,
        team_members: [...prev.team_members, { id: uid('tm'), team_id: team.id, user_id: currentUser.id, role: 'member', joined_at: now }],
        event_registrations: existingReg
          ? prev.event_registrations.map((r) =>
            r.id === existingReg.id ? { ...r, team_id: team.id, participation_mode: 'team' } : r
          )
          : [
            ...prev.event_registrations,
            { id: uid('reg'), event_id: eventId, user_id: currentUser.id, team_id: team.id, participation_mode: 'team', status: 'confirmed', registered_at: now },
          ],
      };
    });
    notify('success', `Joined ${team.name}!`);
    return { ok: true };
  };

  // Dynamic Flag Verification
  const submitFlag = async (eventId: string, challengeId: string, rawFlag: string) => {
    if (!currentUser) {
      return { ok: false, isCorrect: false, pointsAwarded: 0, message: 'Login required.' };
    }

    const cleanFlag = rawFlag.trim();
    if (!cleanFlag) {
      return { ok: false, isCorrect: false, pointsAwarded: 0, message: 'Please enter a flag.' };
    }

    if (isBackendManagedChallenge(challengeId)) {
      try {
        const res = await autoctfApi.submitFlag(challengeId, cleanFlag);
        const nowIso = new Date().toISOString();
        setState((prev) => {
          const nextSubs = [
            {
              id: uid('sub'),
              event_id: eventId,
              challenge_id: challengeId,
              user_id: currentUser.id,
              submitted_flag_hash: simpleHash(cleanFlag),
              submitted_preview: cleanFlag.length > 10 ? `${cleanFlag.slice(0, 7)}****}` : cleanFlag,
              is_correct: res.correct,
              points_awarded: res.points_awarded,
              submitted_at: nowIso,
            },
            ...prev.submissions,
          ];
          return { ...prev, submissions: nextSubs };
        });

        try {
          const board = await autoctfApi.getScoreboard(eventId);
          setState((prev) => ({
            ...prev,
            scores: [
              ...board.map((b) => ({
                id: `scr-${eventId}-${b.team_id}`,
                event_id: eventId,
                team_id: b.team_id,
                display_name: b.team_name,
                solved_count: b.solved,
                total_points: b.points,
                last_solve_at: b.last_solve,
              })),
              ...prev.scores.filter((s) => s.event_id !== eventId),
            ],
          }));
        } catch {
          // ignore scoreboard refresh error
        }

        if (res.correct && res.already_solved) {
          return {
            ok: true,
            isCorrect: true,
            alreadySolved: true,
            pointsAwarded: 0,
            message: 'Challenge already solved by your team. Duplicate points prevented.',
          };
        }
        if (res.correct) {
          notify('success', `Correct dynamic flag verified by backend! +${res.points_awarded} pts.`);
          return {
            ok: true,
            isCorrect: true,
            pointsAwarded: res.points_awarded,
            message: `Correct dynamic flag! +${res.points_awarded} points awarded.`,
          };
        }
        notify('error', 'Incorrect flag (HMAC digest mismatch).');
        return {
          ok: true,
          isCorrect: false,
          pointsAwarded: 0,
          message: 'Incorrect flag. Double-check your dynamic artifact or live instance.',
        };
      } catch (err: any) {
        return {
          ok: false,
          isCorrect: false,
          pointsAwarded: 0,
          message: err?.message || 'Submission failed.',
        };
      }
    }

    const nowMs = Date.now();
    const recent = rateWindow.filter((ts) => nowMs - ts < 60_000);
    if (recent.length >= state.settings.rate_limit_submissions_per_min) {
      return {
        ok: false,
        isCorrect: false,
        pointsAwarded: 0,
        message: 'Rate limit exceeded. Please wait a few seconds before submitting again.',
      };
    }
    setRateWindow([...recent, nowMs]);

    const cleanFlagLocal = rawFlag.trim();
    if (!cleanFlagLocal) {
      return { ok: false, isCorrect: false, pointsAwarded: 0, message: 'Please enter a flag.' };
    }

    const event = state.events.find((e) => e.id === eventId);
    if (!event || event.status !== 'live') {
      return {
        ok: false,
        isCorrect: false,
        pointsAwarded: 0,
        message: `Flag submissions are closed because this event is currently ${event?.status || 'unavailable'}.`,
      };
    }

    const challenge = state.challenges.find((c) => c.id === challengeId);
    if (!challenge) {
      return { ok: false, isCorrect: false, pointsAwarded: 0, message: 'Challenge not found.' };
    }

    const reg = state.event_registrations.find(
      (r) => r.event_id === eventId && r.user_id === currentUser.id
    );
    const teamId = reg?.team_id;

    // Check duplicate solve
    const alreadySolved = state.submissions.some(
      (s) =>
        s.event_id === eventId &&
        s.challenge_id === challengeId &&
        s.is_correct &&
        (teamId ? s.team_id === teamId : s.user_id === currentUser.id)
    );
    if (alreadySolved) {
      return {
        ok: true,
        isCorrect: true,
        alreadySolved: true,
        pointsAwarded: 0,
        message: 'Challenge already solved by you/your team. Duplicate points prevented.',
      };
    }

    // Match against private server-side flag record for this registration (or fallback challenge instance flag)
    const matchingFlagRecord =
      state.instance_flags.find(
        (f) =>
          f.event_id === eventId &&
          f.challenge_id === challengeId &&
          (reg ? f.registration_id === reg.id : true)
      ) ||
      state.instance_flags.find((f) => f.event_id === eventId && f.challenge_id === challengeId);

    const isCorrect = matchingFlagRecord
      ? matchingFlagRecord.demo_flag_token === cleanFlagLocal
      : false;

    const pointsAwarded = isCorrect ? challenge.points : 0;
    const nowIso = new Date().toISOString();

    setState((prev) => {
      const updatedSubmissions = [
        {
          id: uid('sub'),
          event_id: eventId,
          challenge_id: challengeId,
          user_id: currentUser.id,
          team_id: teamId,
          submitted_flag_hash: simpleHash(cleanFlagLocal),
          submitted_preview:
            cleanFlagLocal.length > 10 ? `${cleanFlagLocal.slice(0, 7)}****}` : cleanFlagLocal,
          is_correct: isCorrect,
          points_awarded: pointsAwarded,
          submitted_at: nowIso,
        },
        ...prev.submissions,
      ];

      let updatedScores = prev.scores;
      if (isCorrect) {
        const existingScoreIdx = prev.scores.findIndex(
          (sc) =>
            sc.event_id === eventId &&
            (teamId ? sc.team_id === teamId : sc.user_id === currentUser.id)
        );
        if (existingScoreIdx >= 0) {
          updatedScores = prev.scores.map((sc, idx) =>
            idx === existingScoreIdx
              ? {
                ...sc,
                solved_count: sc.solved_count + 1,
                total_points: sc.total_points + pointsAwarded,
                last_solve_at: nowIso,
              }
              : sc
          );
        } else {
          const team = prev.teams.find((t) => t.id === teamId);
          updatedScores = [
            ...prev.scores,
            {
              id: uid('scr'),
              event_id: eventId,
              user_id: teamId ? undefined : currentUser.id,
              team_id: teamId,
              display_name: team ? team.name : currentUser.full_name,
              solved_count: 1,
              total_points: pointsAwarded,
              last_solve_at: nowIso,
            },
          ];
        }
      }

      return {
        ...prev,
        submissions: updatedSubmissions,
        scores: updatedScores,
      };
    });

    if (isCorrect) {
      notify('success', `Correct flag! +${pointsAwarded} pts awarded.`);
      return {
        ok: true,
        isCorrect: true,
        pointsAwarded,
        message: `Correct flag! +${pointsAwarded} points awarded.`,
      };
    }

    notify('error', 'Incorrect flag. Try inspecting the challenge artifacts or hints.');
    return {
      ok: true,
      isCorrect: false,
      pointsAwarded: 0,
      message: 'Incorrect flag. Please double-check your payload or dynamic instance.',
    };
  };

  // Interactive simulated container target for playable Web challenges
  const evaluateSimulatedWebTarget = (
    eventId: string,
    challengeId: string,
    payload: Record<string, string>
  ) => {
    const ch = state.challenges.find((c) => c.id === challengeId);
    const reg = state.event_registrations.find(
      (r) => r.event_id === eventId && r.user_id === currentUser?.id
    );
    const flagRec =
      state.instance_flags.find(
        (f) =>
          f.event_id === eventId &&
          f.challenge_id === challengeId &&
          (reg ? f.registration_id === reg.id : true)
      ) ||
      state.instance_flags.find((f) => f.event_id === eventId && f.challenge_id === challengeId);

    const token = flagRec?.demo_flag_token || makeFlagToken(ch?.category_slug || 'WEB');

    if (ch?.module_type === 'SQL Injection') {
      const userInput = payload.username || '';
      if (/('|\s)or(\s|\()/i.test(userInput) && /(1=1|true|'a'='a')/i.test(userInput)) {
        return {
          success: true,
          output: `SQL Query executed: SELECT * FROM campus_users WHERE username='${userInput}'\nAuthenticated as admin! Dynamic instance flag retrieved:`,
          dynamicFlag: token,
        };
      }
      return {
        success: false,
        output: `401 Unauthorized — Query returned 0 rows for username="${userInput}".`,
      };
    }

    if (ch?.module_type === 'IDOR') {
      if ((payload.invoice_id || '').trim() === '1001') {
        return {
          success: true,
          output: 'HTTP 200 OK — Invoice #1001 (Admin Account)\nConfidential Note:',
          dynamicFlag: token,
        };
      }
      return {
        success: false,
        output: `HTTP 200 OK — Invoice #${payload.invoice_id || '1042'} (Student Standard Receipt — no flag here).`,
      };
    }

    return {
      success: true,
      output: 'Isolated challenge endpoint responded successfully. Dynamic instance flag:',
      dynamicFlag: token,
    };
  };

  // Certificates
  const createCertificateTemplate = (tpl: Omit<CertificateTemplate, 'id' | 'created_at'>) => {
    const newTpl: CertificateTemplate = {
      ...tpl,
      id: uid('ctpl'),
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      certificate_templates: [newTpl, ...prev.certificate_templates],
    }));
    notify('success', `Certificate template "${tpl.name}" created.`);
  };

  const issueCertificate = (input: {
    eventId: string;
    userId: string;
    templateId?: string;
    achievement: string;
    rankLabel: string;
  }) => {
    const code = `ACTF-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const cert: CertificateRecord = {
      id: uid('cert'),
      certificate_code: code,
      template_id: input.templateId,
      event_id: input.eventId,
      user_id: input.userId,
      achievement: input.achievement,
      rank_label: input.rankLabel,
      pdf_file_path: `/certificates/${code}.pdf`,
      status: 'issued',
      issued_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      certificates: [cert, ...prev.certificates],
      audit_logs: appendAudit(prev, 'CERTIFICATE_ISSUED', 'certificate', cert.id, `Issued ${code} to user ${input.userId}`),
    }));
    notify('success', `Certificate ${code} issued.`);
    return cert;
  };

  const autoGenerateCertificatesForEvent = (eventId: string, onlyScorers = false): number => {
    const newCerts = buildResultCertificatesForEvent(state, eventId, onlyScorers);
    if (newCerts.length === 0) {
      notify('info', 'All eligible participants already have active certificates for this event.');
      return 0;
    }
    setState((prev) => ({
      ...prev,
      certificates: [...newCerts, ...prev.certificates],
      audit_logs: appendAudit(
        prev,
        'CERTIFICATES_AUTO_GENERATED',
        'event',
        eventId,
        `Automatically generated ${newCerts.length} result-based certificates`
      ),
    }));
    notify('success', `Automatically generated ${newCerts.length} certificates from event results.`);
    return newCerts.length;
  };

  const revokeCertificate = (certificateId: string) => {
    setState((prev) => ({
      ...prev,
      certificates: prev.certificates.map((c) =>
        c.id === certificateId ? { ...c, status: 'revoked', revoked_at: new Date().toISOString() } : c
      ),
      audit_logs: appendAudit(prev, 'CERTIFICATE_REVOKED', 'certificate', certificateId, 'Revoked issued certificate'),
    }));
    notify('info', 'Certificate revoked.');
  };

  // Pricing, Enquiries, Profile, Settings
  const updatePricingPlan = (planId: string, patch: Partial<PricingPlan>) => {
    if (currentRole !== 'developer') {
      notify('error', 'Only the Platform Developer can modify pricing plans.');
      return;
    }
    setState((prev) => ({
      ...prev,
      pricing_plans: prev.pricing_plans.map((p) => (p.id === planId ? { ...p, ...patch } : p)),
      audit_logs: appendAudit(prev, 'PRICING_UPDATED', 'pricing_plan', planId, 'Updated plan configuration'),
    }));
    notify('success', 'Pricing plan updated.');
  };

  const updateEnquiryStatus = (messageId: string, status: EnquiryStatus) => {
    setState((prev) => ({
      ...prev,
      contact_messages: prev.contact_messages.map((m) =>
        m.id === messageId ? { ...m, status } : m
      ),
    }));
    notify('success', `Enquiry marked as ${status}.`);
  };

  const updateProfile = (patch: Partial<Pick<User, 'full_name' | 'organization' | 'phone' | 'avatar_url'>>) => {
    if (!currentUser) return;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, ...patch } : u)),
    }));
    notify('success', 'Profile updated.');
  };

  const updateSettings = (patch: Partial<PlatformSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
    notify('success', 'Platform settings saved.');
  };

  const resetDemoDatabase = () => {
    setState(INITIAL_SEED_STATE);
    notify('info', 'Local prototype database reset to initial seed.');
  };

  return (
    <AutoCTFContext.Provider
      value={{
        state,
        currentUser,
        currentRole,
        backendConnected,
        backendTemplates,
        syncBackendData,
        fetchPlayerChallengeArtifacts,
        downloadRealChallengeZip,
        toasts,
        dismissToast,
        notify,
        login,
        loginDemo,
        registerAccount,
        logout,
        submitContactEnquiry,
        selectPlanSimulated,
        createEvent,
        updateEvent,
        transitionEventStatus,
        startGenerationJob,
        updateChallenge,
        regenerateChallenge,
        setChallengePublication,
        approveChallenge,
        attachChallengeToEvent,
        startChallengeInstance,
        stopChallengeInstance,
        restartChallengeInstance,
        registerForEvent,
        createTeamForEvent,
        joinTeamByCode,
        submitFlag,
        evaluateSimulatedWebTarget,
        createCertificateTemplate,
        issueCertificate,
        autoGenerateCertificatesForEvent,
        revokeCertificate,
        updatePricingPlan,
        updateEnquiryStatus,
        updateProfile,
        updateSettings,
        resetDemoDatabase,
      }}
    >
      {children}
    </AutoCTFContext.Provider>
  );
};

export function useAutoCTF(): AutoCTFContextValue {
  const ctx = useContext(AutoCTFContext);
  if (!ctx) throw new Error('useAutoCTF must be used inside AutoCTFProvider');
  return ctx;
}
