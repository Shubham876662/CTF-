import React, { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Award,
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  Container,
  Download,
  Edit2,
  Eye,
  Library,
  Lock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  Send,
  Shield,
  Sparkles,
  Square,
  Trophy,
  UploadCloud,
  Users,
  Wand2,
  X,
  XCircle,
} from 'lucide-react';
import { CategoryPill, DifficultyPill, StatusBadge, formatDateRange, formatDateShort } from '../../components/ui';
import { ChallengeInspectorModal } from '../../components/ChallengeInspectorModal';
import { useAutoCTF } from '../../store/AutoCTFContext';
import { Challenge, ChallengeInstance, DifficultyLevel } from '../../types/database';
import { generateAndDownloadCertificatePdf } from '../../utils/pdfCertificate';

type AdminEventTab = 'challenges' | 'instances' | 'participants' | 'submissions' | 'leaderboard' | 'certificates';

export const AdminEventWorkspacePage: React.FC = () => {
  const { eventId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    state,
    transitionEventStatus,
    updateChallenge,
    regenerateChallenge,
    approveChallenge,
    setChallengePublication,
    startChallengeInstance,
    stopChallengeInstance,
    restartChallengeInstance,
    createCertificateTemplate,
    autoGenerateCertificatesForEvent,
    revokeCertificate,
  } = useAutoCTF();

  const event = state.events.find((e) => e.id === eventId);

  const defaultTab: AdminEventTab =
    event?.status === 'completed'
      ? 'leaderboard'
      : event?.status === 'live'
      ? 'challenges'
      : 'challenges';

  const tabParam = searchParams.get('tab') as AdminEventTab | null;
  const activeTab: AdminEventTab =
    tabParam &&
    ['challenges', 'instances', 'participants', 'submissions', 'leaderboard', 'certificates'].includes(
      tabParam
    )
      ? tabParam
      : defaultTab;

  const setTab = (t: AdminEventTab) => setSearchParams({ tab: t });

  const [catFilter, setCatFilter] = useState<string>('all');
  const [viewingChallenge, setViewingChallenge] = useState<Challenge | null>(null);
  const [editingChallenge, setEditingChallenge] = useState<Challenge | null>(null);
  const [inspectingInstance, setInspectingInstance] = useState<ChallengeInstance | null>(null);
  const [launchChallengeId, setLaunchChallengeId] = useState('');

  // Certificate form states scoped to this event
  const [tplName, setTplName] = useState('');
  const [brandingOrg, setBrandingOrg] = useState('AutoCTF Campus Series');
  const [signatureName, setSignatureName] = useState('Dr. Vikram Nair');
  const [onlyScorers, setOnlyScorers] = useState(false);

  const eventChallenges = useMemo(() => {
    const linkedIds = new Set(
      state.event_challenges.filter((ec) => ec.event_id === eventId).map((ec) => ec.challenge_id)
    );
    return state.challenges.filter(
      (c) => linkedIds.has(c.id) && (catFilter === 'all' ? true : c.category_slug === catFilter)
    );
  }, [state.event_challenges, state.challenges, eventId, catFilter]);

  const dockerChallenges = useMemo(
    () => eventChallenges.filter((c) => c.requires_docker),
    [eventChallenges]
  );

  const effectiveLaunchChallengeId =
    launchChallengeId && dockerChallenges.some((c) => c.id === launchChallengeId)
      ? launchChallengeId
      : dockerChallenges[0]?.id || '';

  const eventInstances = useMemo(
    () => state.challenge_instances.filter((i) => i.event_id === eventId),
    [state.challenge_instances, eventId]
  );

  const eventRegs = useMemo(
    () => state.event_registrations.filter((r) => r.event_id === eventId),
    [state.event_registrations, eventId]
  );

  const eventTeams = useMemo(
    () => state.teams.filter((t) => t.event_id === eventId),
    [state.teams, eventId]
  );

  const eventSubmissions = useMemo(
    () => state.submissions.filter((s) => s.event_id === eventId),
    [state.submissions, eventId]
  );

  const eventRankings = useMemo(
    () =>
      state.scores
        .filter((s) => s.event_id === eventId)
        .sort((a, b) =>
          b.total_points !== a.total_points
            ? b.total_points - a.total_points
            : new Date(a.last_solve_at).getTime() - new Date(b.last_solve_at).getTime()
        ),
    [state.scores, eventId]
  );

  const eventCertificates = useMemo(
    () => state.certificates.filter((c) => c.event_id === eventId),
    [state.certificates, eventId]
  );

  const pendingCertCount = useMemo(() => {
    const issuedUsers = new Set(
      eventCertificates.filter((c) => c.status === 'issued').map((c) => c.user_id)
    );
    return eventRegs.filter((r) => r.status === 'confirmed' && !issuedUsers.has(r.user_id)).length;
  }, [eventCertificates, eventRegs]);

  if (!event) {
    return (
      <div className="card-surface p-10 text-center">
        <h1 className="text-xl font-bold text-ink">Event not found</h1>
        <Link to="/admin/events" className="btn-primary mt-4">
          Back to My Events
        </Link>
      </div>
    );
  }

  const isBeforeStart = event.status === 'draft' || event.status === 'upcoming';
  const isLive = event.status === 'live';
  const isPaused = event.status === 'paused';
  const isEnded = event.status === 'completed' || event.status === 'cancelled';

  const tabs: { id: AdminEventTab; label: string; icon: React.ReactNode; locked?: boolean }[] = [
    { id: 'challenges', label: `Challenges (${eventChallenges.length})`, icon: <Library className="h-4 w-4" /> },
    { id: 'instances', label: `Docker Instances (${eventInstances.length})`, icon: <Container className="h-4 w-4" /> },
    { id: 'participants', label: `Participants & Teams (${eventRegs.length})`, icon: <Users className="h-4 w-4" /> },
    { id: 'submissions', label: `Submissions (${eventSubmissions.length})`, icon: <Send className="h-4 w-4" />, locked: isBeforeStart },
    { id: 'leaderboard', label: 'Results & Leaderboard', icon: <Trophy className="h-4 w-4" />, locked: isBeforeStart },
    { id: 'certificates', label: `Certificates (${eventCertificates.length})`, icon: <Award className="h-4 w-4" />, locked: isBeforeStart },
  ];

  return (
    <div className="space-y-6">
      <Link
        to="/admin/events"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Back to My Events
      </Link>

      {/* Event Header + Lifecycle + Timeline */}
      <div className="card-surface p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-ink">{event.name}</h1>
              <StatusBadge status={event.status} />
              <span className="rounded-md bg-surface-hover px-2 py-0.5 text-xs font-medium text-ink-muted capitalize">
                {event.visibility}
              </span>
            </div>
            <p className="mt-1 text-sm text-ink-muted">{event.short_description}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-subtle">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" /> {formatDateRange(event.start_at, event.end_at)}
              </span>
              <span>
                {eventRegs.length} / {event.max_participants} registered
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link to="/admin/create-event?tab=generate" className="btn-secondary px-3 py-1.5 text-xs">
              <Wand2 className="h-3.5 w-3.5" /> Generate Challenges
            </Link>
            {(event.status === 'draft' || event.status === 'upcoming') && (
              <button
                type="button"
                onClick={() => transitionEventStatus(event.id, 'live')}
                className="btn-primary px-3 py-1.5 text-xs"
              >
                <Play className="h-3.5 w-3.5" /> Publish Live
              </button>
            )}
            {event.status === 'live' && (
              <button
                type="button"
                onClick={() => transitionEventStatus(event.id, 'paused')}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Pause className="h-3.5 w-3.5" /> Pause
              </button>
            )}
            {event.status === 'paused' && (
              <button
                type="button"
                onClick={() => transitionEventStatus(event.id, 'live')}
                className="btn-primary px-3 py-1.5 text-xs"
              >
                <Play className="h-3.5 w-3.5" /> Resume
              </button>
            )}
            {(event.status === 'live' || event.status === 'paused') && (
              <button
                type="button"
                onClick={() => transitionEventStatus(event.id, 'completed')}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Square className="h-3.5 w-3.5" /> End Event
              </button>
            )}
            {event.status !== 'cancelled' && event.status !== 'completed' && (
              <button
                type="button"
                onClick={() => transitionEventStatus(event.id, 'cancelled')}
                className="btn-secondary px-3 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
              >
                <XCircle className="h-3.5 w-3.5" /> Cancel
              </button>
            )}
          </div>
        </div>

        {/* 3-Stage Event Timeline Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-line">
          <div
            className={`rounded-xl border p-3 text-xs ${
              isBeforeStart
                ? 'border-brand bg-brand-soft/70 text-ink'
                : 'border-line bg-canvas/60 text-ink-muted'
            }`}
          >
            <div className="font-bold flex items-center justify-between">
              <span>1. Setup &amp; Challenge Review</span>
              {!isBeforeStart && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />}
            </div>
            <div className="mt-0.5 text-[11px]">Before {formatDateShort(event.start_at)}</div>
          </div>

          <div
            className={`rounded-xl border p-3 text-xs ${
              isLive || isPaused
                ? 'border-brand bg-brand-soft/70 text-ink'
                : 'border-line bg-canvas/60 text-ink-muted'
            }`}
          >
            <div className="font-bold flex items-center justify-between">
              <span>2. Live Execution &amp; Scoring</span>
              {isEnded && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />}
            </div>
            <div className="mt-0.5 text-[11px]">
              {isLive
                ? 'Submissions, Docker & Leaderboard active'
                : isPaused
                ? 'Paused by organizer'
                : isBeforeStart
                ? `Starts ${formatDateShort(event.start_at)}`
                : 'Live phase completed'}
            </div>
          </div>

          <div
            className={`rounded-xl border p-3 text-xs ${
              isEnded
                ? 'border-brand bg-brand-soft/70 text-ink'
                : 'border-line bg-canvas/60 text-ink-muted'
            }`}
          >
            <div className="font-bold">3. Final Results &amp; Certificates</div>
            <div className="mt-0.5 text-[11px]">After {formatDateShort(event.end_at)}</div>
          </div>
        </div>

        {/* Event Workspace Tabs */}
        <div className="border-b border-line flex flex-wrap gap-2 sm:gap-5 pt-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors ${
                activeTab === t.id
                  ? 'border-brand text-brand-ink'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.locked && <Lock className="h-3.5 w-3.5 text-ink-subtle" />}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: CHALLENGES (Scoped to this event) */}
      {activeTab === 'challenges' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="input-field w-44 bg-surface"
            >
              <option value="all">All Categories</option>
              {state.categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
            <Link to="/admin/create-event?tab=generate" className="btn-primary py-2 text-xs">
              <Wand2 className="h-4 w-4" /> Generate Challenges for Event
            </Link>
          </div>

          <div className="card-surface overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-xs font-semibold uppercase text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Difficulty</th>
                  <th className="px-4 py-3">Points</th>
                  <th className="px-4 py-3">Template</th>
                  <th className="px-4 py-3">Quality</th>
                  <th className="px-4 py-3">Publication</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {eventChallenges.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm text-ink-subtle">
                      No challenges linked to this event yet. Use Generate Challenges to create some.
                    </td>
                  </tr>
                ) : (
                  eventChallenges.map((ch) => (
                    <tr key={ch.id} className="hover:bg-canvas/40">
                      <td className="px-4 py-3 font-semibold text-ink">{ch.title}</td>
                      <td className="px-4 py-3">
                        <CategoryPill category={ch.category_slug} />
                      </td>
                      <td className="px-4 py-3">
                        <DifficultyPill difficulty={ch.difficulty} />
                      </td>
                      <td className="px-4 py-3 font-medium">{ch.points}</td>
                      <td className="px-4 py-3 text-xs text-ink-muted">{ch.module_type}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ch.quality_status} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ch.publication_status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            title="View Details"
                            onClick={() => setViewingChallenge(ch)}
                            className="rounded-md p-1.5 text-ink-muted hover:bg-surface-hover"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Edit"
                            onClick={() => setEditingChallenge(ch)}
                            className="rounded-md p-1.5 text-ink-muted hover:bg-surface-hover"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Regenerate Parameters"
                            onClick={() => regenerateChallenge(ch.id)}
                            className="rounded-md p-1.5 text-ink-muted hover:bg-surface-hover"
                          >
                            <RefreshCw className="h-4 w-4" />
                          </button>
                          {ch.publication_status === 'draft' && (
                            <button
                              type="button"
                              title="Approve"
                              onClick={() => approveChallenge(ch.id)}
                              className="rounded-md p-1.5 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          )}
                          {ch.publication_status !== 'published' && (
                            <button
                              type="button"
                              title="Publish"
                              onClick={() => setChallengePublication(ch.id, 'published')}
                              className="rounded-md p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                            >
                              <UploadCloud className="h-4 w-4" />
                            </button>
                          )}
                          {ch.publication_status !== 'archived' && (
                            <button
                              type="button"
                              title="Archive"
                              onClick={() => setChallengePublication(ch.id, 'archived')}
                              className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-surface-hover"
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: DOCKER INSTANCES (Scoped to this event) */}
      {activeTab === 'instances' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-ink-muted">
              Isolated challenge containers for <strong>{event.name}</strong>
            </span>
            {!isEnded && dockerChallenges.length > 0 && (
              <div className="flex items-center gap-2">
                <select
                  value={effectiveLaunchChallengeId}
                  onChange={(e) => setLaunchChallengeId(e.target.value)}
                  className="input-field w-52 bg-surface py-2"
                >
                  {dockerChallenges.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => startChallengeInstance(event.id, effectiveLaunchChallengeId)}
                  className="btn-primary py-2 text-xs"
                >
                  <Play className="h-4 w-4" /> Start Instance
                </button>
              </div>
            )}
          </div>

          <div className="card-surface overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-xs font-semibold uppercase text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Challenge</th>
                  <th className="px-4 py-3">Image</th>
                  <th className="px-4 py-3">Instance ID</th>
                  <th className="px-4 py-3">Assigned To</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Started / Expiry</th>
                  <th className="px-4 py-3">Resources</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {eventInstances.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm text-ink-subtle">
                      No Docker instances launched for this event yet.
                    </td>
                  </tr>
                ) : (
                  eventInstances.map((inst) => {
                    const ch = state.challenges.find((c) => c.id === inst.challenge_id);
                    const img = state.docker_images.find((d) => d.id === inst.docker_image_id);
                    const team = state.teams.find((t) => t.id === inst.team_id);
                    const user = state.users.find((u) => u.id === inst.user_id);
                    return (
                      <tr key={inst.id} className="hover:bg-canvas/40">
                        <td className="px-4 py-3 font-semibold text-ink">{ch?.title || 'Challenge'}</td>
                        <td className="px-4 py-3 text-xs text-ink-muted font-mono">
                          {img ? `${img.image_name}:${img.tag}` : 'autoctf/web-runner:1.0'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-ink">{inst.container_id}</td>
                        <td className="px-4 py-3 text-xs text-ink-muted">
                          {team ? team.name : user?.full_name || 'Organizer Preview'}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={inst.status} />
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-muted">
                          <div>Start: {formatDateShort(inst.started_at)}</div>
                          <div>Exp: {formatDateShort(inst.expires_at)}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-muted">
                          {inst.cpu_usage_pct}% CPU • {inst.memory_usage_mb} MB
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {inst.status === 'running' ? (
                              <button
                                type="button"
                                title="Stop"
                                onClick={() => stopChallengeInstance(inst.id)}
                                className="rounded-md p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                              >
                                <Square className="h-4 w-4" />
                              </button>
                            ) : (
                              !isEnded && (
                                <button
                                  type="button"
                                  title="Start"
                                  onClick={() => restartChallengeInstance(inst.id)}
                                  className="rounded-md p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                                >
                                  <Play className="h-4 w-4" />
                                </button>
                              )
                            )}
                            {!isEnded && (
                              <button
                                type="button"
                                title="Restart"
                                onClick={() => restartChallengeInstance(inst.id)}
                                className="rounded-md p-1.5 text-ink-muted hover:bg-surface-hover"
                              >
                                <RotateCw className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Inspect"
                              onClick={() => setInspectingInstance(inst)}
                              className="rounded-md p-1.5 text-brand-ink hover:bg-brand-soft"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PARTICIPANTS & TEAMS (Scoped to this event) */}
      {activeTab === 'participants' && (
        <div className="space-y-6">
          <div className="card-surface overflow-x-auto">
            <div className="px-5 py-3.5 border-b border-line font-bold text-sm text-ink">
              Registered Participants ({eventRegs.length})
            </div>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-xs font-semibold uppercase text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Participant</th>
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Mode / Team</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Registered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {eventRegs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-ink-subtle">
                      No participants registered yet.
                    </td>
                  </tr>
                ) : (
                  eventRegs.map((reg) => {
                    const user = state.users.find((u) => u.id === reg.user_id);
                    const team = state.teams.find((t) => t.id === reg.team_id);
                    return (
                      <tr key={reg.id} className="hover:bg-canvas/40">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-ink">{user?.full_name}</div>
                          <div className="text-xs text-ink-subtle">{user?.email}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-muted">{user?.organization}</td>
                        <td className="px-4 py-3 text-xs text-ink-muted">
                          {team ? `Team: ${team.name}` : 'Individual'}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={reg.status} />
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-subtle">{formatDateShort(reg.registered_at)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div>
            <h2 className="text-base font-bold text-ink mb-3">Event Teams ({eventTeams.length})</h2>
            {eventTeams.length === 0 ? (
              <div className="card-surface p-6 text-sm text-ink-subtle">No teams created for this event yet.</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {eventTeams.map((team) => {
                  const leader = state.users.find((u) => u.id === team.leader_id);
                  const members = state.team_members
                    .filter((tm) => tm.team_id === team.id)
                    .map((tm) => ({ ...tm, user: state.users.find((u) => u.id === tm.user_id) }));
                  return (
                    <div key={team.id} className="card-surface p-5 space-y-3">
                      <div className="flex items-start justify-between">
                        <h3 className="text-base font-bold text-ink">{team.name}</h3>
                        <span className="rounded-md bg-brand-soft px-2 py-0.5 font-mono text-xs font-semibold text-brand-ink">
                          {team.invite_code}
                        </span>
                      </div>
                      <div className="text-xs text-ink-muted">
                        Leader: <strong className="text-ink">{leader?.full_name}</strong>
                      </div>
                      <div className="border-t border-line pt-2.5 space-y-1">
                        <div className="text-[11px] font-semibold uppercase text-ink-subtle">
                          Members ({members.length} / {event.max_team_size})
                        </div>
                        {members.map((m) => (
                          <div key={m.id} className="flex items-center justify-between text-xs text-ink">
                            <span>{m.user?.full_name}</span>
                            <span className="text-ink-subtle capitalize">{m.role}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SUBMISSIONS (Timeline-gated) */}
      {activeTab === 'submissions' && (
        <div>
          {isBeforeStart ? (
            <div className="card-surface p-10 text-center max-w-xl mx-auto">
              <Lock className="h-7 w-7 text-brand-ink mx-auto" />
              <h2 className="mt-3 text-base font-bold text-ink">Submissions Not Active Yet</h2>
              <p className="mt-1 text-sm text-ink-muted">
                Flag submissions for {event.name} start once you publish the event live on{' '}
                {formatDateShort(event.start_at)}.
              </p>
            </div>
          ) : (
            <div className="card-surface overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-canvas text-xs font-semibold uppercase text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Participant / Team</th>
                    <th className="px-4 py-3">Challenge</th>
                    <th className="px-4 py-3">Submitted Preview</th>
                    <th className="px-4 py-3">Points</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {eventSubmissions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-sm text-ink-subtle">
                        No flag submissions recorded for this event yet.
                      </td>
                    </tr>
                  ) : (
                    eventSubmissions.map((sub) => {
                      const user = state.users.find((u) => u.id === sub.user_id);
                      const team = state.teams.find((t) => t.id === sub.team_id);
                      const ch = state.challenges.find((c) => c.id === sub.challenge_id);
                      return (
                        <tr key={sub.id} className="hover:bg-canvas/40">
                          <td className="px-4 py-3 font-medium text-ink">
                            {team ? `${team.name} (${user?.full_name})` : user?.full_name}
                          </td>
                          <td className="px-4 py-3 font-medium text-ink">{ch?.title}</td>
                          <td className="px-4 py-3 font-mono text-xs text-ink-muted">{sub.submitted_preview}</td>
                          <td className="px-4 py-3 font-semibold">{sub.points_awarded}</td>
                          <td className="px-4 py-3 text-xs text-ink-subtle">{formatDateShort(sub.submitted_at)}</td>
                          <td className="px-4 py-3">
                            <StatusBadge status={sub.is_correct ? 'Correct' : 'Incorrect'} />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: RESULTS & LEADERBOARD (Timeline-gated) */}
      {activeTab === 'leaderboard' && (
        <div>
          {isBeforeStart ? (
            <div className="card-surface p-10 text-center max-w-xl mx-auto">
              <Lock className="h-7 w-7 text-brand-ink mx-auto" />
              <h2 className="mt-3 text-base font-bold text-ink">Results &amp; Leaderboard Locked Until Kickoff</h2>
              <p className="mt-1 text-sm text-ink-muted">
                Rankings and competition results become available once {event.name} begins on{' '}
                {formatDateShort(event.start_at)}.
              </p>
            </div>
          ) : (
            <div className="card-surface overflow-x-auto">
              <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
                <span className="text-sm font-bold text-ink">
                  {isEnded ? 'Final Event Results' : 'Live Event Standings'}
                </span>
                <StatusBadge status={event.status} />
              </div>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-canvas text-xs font-semibold uppercase text-ink-muted">
                  <tr>
                    <th className="px-5 py-3.5 w-16">#</th>
                    <th className="px-5 py-3.5">Team / Player</th>
                    <th className="px-5 py-3.5 text-center">Solved</th>
                    <th className="px-5 py-3.5 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {eventRankings.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-10 text-center text-sm text-ink-subtle">
                        No scores recorded for this event yet.
                      </td>
                    </tr>
                  ) : (
                    eventRankings.map((row, index) => (
                      <tr
                        key={row.id}
                        className={index === 0 ? 'bg-amber-50/40 dark:bg-amber-500/10' : 'hover:bg-canvas/40'}
                      >
                        <td className="px-5 py-3.5 font-bold text-ink">
                          <span className="inline-flex items-center gap-1.5">
                            {index === 0 && <Trophy className="h-4 w-4 text-amber-500 dark:text-amber-400" />}
                            {index + 1}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-ink">{row.display_name}</td>
                        <td className="px-5 py-3.5 text-center text-ink-muted">{row.solved_count}</td>
                        <td className="px-5 py-3.5 text-right font-bold text-ink">
                          {row.total_points.toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: CERTIFICATES (Timeline-gated issuance, scoped to this event) */}
      {activeTab === 'certificates' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Template creation always allowed during setup */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!tplName.trim()) return;
                createCertificateTemplate({
                  event_id: event.id,
                  name: tplName.trim(),
                  branding_org: brandingOrg.trim(),
                  accent_color: '#6554C0',
                  subtitle: 'For outstanding cybersecurity problem solving in',
                  signature_name: signatureName.trim(),
                });
                setTplName('');
              }}
              className="card-surface p-5 space-y-4"
            >
              <h2 className="text-base font-bold text-ink">Certificate Template ({event.name})</h2>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Template Name *</label>
                <input
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="e.g. Official Merit Certificate"
                  className="input-field"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink mb-1">Branding Org</label>
                  <input value={brandingOrg} onChange={(e) => setBrandingOrg(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink mb-1">Authorized Signatory</label>
                  <input value={signatureName} onChange={(e) => setSignatureName(e.target.value)} className="input-field" />
                </div>
              </div>
              <button type="submit" className="btn-secondary">
                <Plus className="h-4 w-4" /> Save Template
              </button>
            </form>

            {/* Automatic Result-Based Certificate Generation gated by timeline */}
            <div className="card-surface p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-ink">Automatic Result-Based Certificates</h2>
                <Sparkles className="h-4 w-4 text-brand-ink" />
              </div>
              {isBeforeStart ? (
                <div className="rounded-xl bg-canvas border border-line p-5 text-center text-xs text-ink-muted">
                  <Lock className="h-5 w-5 text-brand-ink mx-auto mb-2" />
                  Certificates are generated automatically from final rankings once <strong>{event.name}</strong> starts or completes. You can configure branding on the left now.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl bg-canvas border border-line p-3.5 text-xs text-ink-muted space-y-1.5">
                    <div className="font-semibold text-ink">Automatic Tier Assignment:</div>
                    <div>• Rank #1–#3 (with points): Excellence Winner / Runner-Up / Finisher</div>
                    <div>• Other scorers (1+ solves): Certificate of Merit + Rank &amp; Score</div>
                    <div>• Remaining finishers: Certificate of Participation</div>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyScorers}
                      onChange={(e) => setOnlyScorers(e.target.checked)}
                      className="accent-brand"
                    />
                    Issue only to participants with 1+ solved challenges
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-xs text-ink-muted">
                      {pendingCertCount} participant{pendingCertCount === 1 ? '' : 's'} pending certificate
                    </span>
                    <button
                      type="button"
                      onClick={() => autoGenerateCertificatesForEvent(event.id, onlyScorers)}
                      className="btn-primary"
                    >
                      <Award className="h-4 w-4" />
                      Auto-Generate from Results
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="card-surface overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-xs font-semibold uppercase text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Certificate ID</th>
                  <th className="px-4 py-3">Participant</th>
                  <th className="px-4 py-3">Achievement</th>
                  <th className="px-4 py-3">Issued</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {eventCertificates.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-ink-subtle">
                      No certificates issued for this event yet.
                    </td>
                  </tr>
                ) : (
                  eventCertificates.map((cert) => {
                    const user = state.users.find((u) => u.id === cert.user_id);
                    const tpl = state.certificate_templates.find((t) => t.id === cert.template_id);
                    return (
                      <tr key={cert.id} className="hover:bg-canvas/40">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-brand-ink">
                          {cert.certificate_code}
                        </td>
                        <td className="px-4 py-3 font-medium text-ink">{user?.full_name}</td>
                        <td className="px-4 py-3 text-xs text-ink-muted">
                          {cert.achievement} ({cert.rank_label})
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-subtle">{formatDateShort(cert.issued_at)}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={cert.status} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => user && generateAndDownloadCertificatePdf(cert, user, event, tpl)}
                              className="btn-secondary px-2.5 py-1 text-xs"
                            >
                              <Download className="h-3.5 w-3.5" /> PDF
                            </button>
                            {cert.status === 'issued' && (
                              <button
                                type="button"
                                onClick={() => revokeCertificate(cert.id)}
                                className="rounded-md p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                                title="Revoke Certificate"
                              >
                                <Ban className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Rich Challenge Inspector Modal */}
      {viewingChallenge && (
        <ChallengeInspectorModal
          challenge={viewingChallenge}
          prediction={state.difficulty_predictions.find((p) => p.challenge_id === viewingChallenge.id)}
          checks={state.quality_checks.filter((q) => q.challenge_id === viewingChallenge.id)}
          hints={state.challenge_hints
            .filter((h) => h.challenge_id === viewingChallenge.id)
            .sort((a, b) => a.sort_order - b.sort_order)}
          onClose={() => setViewingChallenge(null)}
        />
      )}

      {editingChallenge && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="card-surface w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">Edit Challenge</h2>
              <button type="button" onClick={() => setEditingChallenge(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Title</label>
              <input
                className="input-field"
                value={editingChallenge.title}
                onChange={(e) => setEditingChallenge({ ...editingChallenge, title: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Description</label>
              <textarea
                rows={3}
                className="input-field"
                value={editingChallenge.description}
                onChange={(e) => setEditingChallenge({ ...editingChallenge, description: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Difficulty</label>
                <select
                  className="input-field"
                  value={editingChallenge.difficulty}
                  onChange={(e) =>
                    setEditingChallenge({ ...editingChallenge, difficulty: e.target.value as DifficultyLevel })
                  }
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Points</label>
                <input
                  type="number"
                  className="input-field"
                  value={editingChallenge.points}
                  onChange={(e) => setEditingChallenge({ ...editingChallenge, points: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingChallenge(null)} className="btn-secondary">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  updateChallenge(editingChallenge.id, editingChallenge);
                  setEditingChallenge(null);
                }}
                className="btn-primary"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {inspectingInstance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="card-surface w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Container className="h-5 w-5 text-brand-ink" />
                <h2 className="text-lg font-bold text-ink">Inspect {inspectingInstance.container_id}</h2>
              </div>
              <button type="button" onClick={() => setInspectingInstance(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-xl bg-canvas p-4 text-xs space-y-2 font-mono text-ink">
              <div>URL: {inspectingInstance.access_url}</div>
              <div>Status: {inspectingInstance.status}</div>
              <div>CPU: {inspectingInstance.cpu_usage_pct}% (Limit: 0.5 vCPU)</div>
              <div>Memory: {inspectingInstance.memory_usage_mb} MB (Limit: 256 MB)</div>
              <div>PID Limit: 64 • Privileged: false • User: 10001:10001</div>
              <div>Network: autoctf_challenge_isolated (No Main DB Access)</div>
            </div>
            <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-lg p-3">
              <Shield className="h-4 w-4 shrink-0" />
              <span>Dynamic flag injected via restricted runner runtime environment.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
