import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Container,
  Download,
  ExternalLink,
  Flag,
  Lightbulb,
  Play,
  Terminal,
  X,
} from 'lucide-react';
import { autoctfApi } from '../../api/autoctfApi';
import { CategoryPill, DifficultyPill, StatusBadge } from '../../components/ui';
import { useAutoCTF } from '../../store/AutoCTFContext';

export const PlayerChallengesPage: React.FC = () => {
  const { state, currentUser } = useAutoCTF();
  const [selectedEventId, setSelectedEventId] = useState(state.events[0]?.id || '');
  const [catFilter, setCatFilter] = useState<string>('all');

  const myReg = state.event_registrations.find(
    (r) => r.event_id === selectedEventId && r.user_id === currentUser?.id
  );

  const eventChallenges = useMemo(() => {
    const linkedIds = state.event_challenges
      .filter((ec) => ec.event_id === selectedEventId && ec.is_visible)
      .map((ec) => ec.challenge_id);

    return state.challenges.filter(
      (c) =>
        linkedIds.includes(c.id) &&
        c.publication_status === 'published' &&
        (catFilter === 'all' ? true : c.category_slug === catFilter)
    );
  }, [state.event_challenges, state.challenges, selectedEventId, catFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Challenges</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Select a challenge to inspect artifacts, launch isolated containers, and submit dynamic flags.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="input-field w-52 bg-surface"
          >
            {state.events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name}
              </option>
            ))}
          </select>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="input-field w-40 bg-surface"
          >
            <option value="all">All Categories</option>
            {state.categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!myReg && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3">
          <span>You are previewing this event. Register in Explore Events to unlock flag submissions and Docker instances.</span>
          <Link to="/player/explore" className="btn-primary py-1.5 text-xs shrink-0">
            Register Now
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {eventChallenges.map((ch) => {
          const isSolved = state.submissions.some(
            (s) =>
              s.event_id === selectedEventId &&
              s.challenge_id === ch.id &&
              s.is_correct &&
              (myReg?.team_id ? s.team_id === myReg.team_id : s.user_id === currentUser?.id)
          );

          return (
            <Link
              key={ch.id}
              to={`/player/challenges/${selectedEventId}/${ch.id}`}
              className="card-surface p-5 flex flex-col justify-between transition-all hover:border-brand/50 hover:shadow-elevated"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <CategoryPill category={ch.category_slug} />
                  {isSolved ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Solved
                    </span>
                  ) : (
                    <DifficultyPill difficulty={ch.difficulty} />
                  )}
                </div>

                <h2 className="mt-3 text-base font-bold text-ink">{ch.title}</h2>
                <p className="mt-1.5 text-xs text-ink-muted line-clamp-2">{ch.description}</p>
              </div>

              <div className="mt-4 pt-3 border-t border-line flex items-center justify-between text-xs">
                <span className="font-bold text-brand-ink">{ch.points} pts</span>
                <span className="text-ink-subtle">
                  {ch.requires_docker ? 'Docker Instance' : 'Artifact Challenge'}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};

export const PlayerChallengeSolvePage: React.FC = () => {
  const { eventId = '', challengeId = '' } = useParams();
  const {
    state,
    currentUser,
    startChallengeInstance,
    stopChallengeInstance,
    submitFlag,
    evaluateSimulatedWebTarget,
    fetchPlayerChallengeArtifacts,
    downloadRealChallengeZip,
  } = useAutoCTF();

  const [tab, setTab] = useState<'description' | 'hints' | 'files'>('description');
  const [flagInput, setFlagInput] = useState('');
  const [submitResult, setSubmitResult] = useState<{
    isCorrect: boolean;
    message: string;
  } | null>(null);
  const [labOpen, setLabOpen] = useState(false);

  // Interactive simulated Web target inputs
  const [sqliUser, setSqliUser] = useState('');
  const [sqliPin, setSqliPin] = useState('');
  const [unionQuery, setUnionQuery] = useState('');
  const [idorId, setIdorId] = useState('1042');
  const [jwtToken, setJwtToken] = useState('');
  const [labOutput, setLabOutput] = useState<{ success: boolean; output: string; dynamicFlag?: string } | null>(null);

  const event = state.events.find((e) => e.id === eventId);
  const challenge = state.challenges.find((c) => c.id === challengeId);

  useEffect(() => {
    if (challengeId.startsWith('chl-') && challenge && !challenge.requires_docker && challenge.artifacts.length === 0) {
      void fetchPlayerChallengeArtifacts(challengeId);
    }
  }, [challengeId, challenge?.requires_docker]);

  if (!event || !challenge) {
    return (
      <div className="card-surface p-8 text-center">
        <p className="text-base font-bold text-ink">Challenge not found</p>
        <Link to="/player/events" className="btn-primary mt-4">
          Back to My Events
        </Link>
      </div>
    );
  }

  const isEventLive = event.status === 'live';

  const hints = state.challenge_hints
    .filter((h) => h.challenge_id === challenge.id)
    .sort((a, b) => a.sort_order - b.sort_order);

  const myReg = state.event_registrations.find(
    (r) => r.event_id === eventId && r.user_id === currentUser?.id
  );

  const activeInstance = state.challenge_instances.find(
    (i) =>
      i.event_id === eventId &&
      i.challenge_id === challenge.id &&
      i.status === 'running' &&
      (myReg?.team_id ? i.team_id === myReg.team_id : i.user_id === currentUser?.id)
  );

  const isSolved = state.submissions.some(
    (s) =>
      s.event_id === eventId &&
      s.challenge_id === challenge.id &&
      s.is_correct &&
      (myReg?.team_id ? s.team_id === myReg.team_id : s.user_id === currentUser?.id)
  );

  const remainingMinutes = activeInstance
    ? Math.max(0, Math.round((new Date(activeInstance.expires_at).getTime() - Date.now()) / 60000))
    : 0;

  const handleSubmitFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await submitFlag(eventId, challenge.id, flagInput);
    setSubmitResult({ isCorrect: res.isCorrect, message: res.message });
    if (res.isCorrect) setFlagInput('');
  };

  const handleDownloadArtifact = (name: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLaunch = async () => {
    const res = await startChallengeInstance(eventId, challenge.id);
    if (res.ok) {
      setLabOutput(null);
      setLabOpen(true);
    }
  };

  const templateKey = `${challenge.template_id || ''} ${challenge.module_type || ''}`.toLowerCase();
  const isSqlLogin = templateKey.includes('sqli_login') || templateKey.includes('sql injection');
  const isSqlUnion = templateKey.includes('sqli_union');
  const isIdor = templateKey.includes('idor');
  const isJwt = templateKey.includes('jwt');
  const isDemoTarget = activeInstance?.access_url.startsWith('demo://') ?? false;

  const runTargetProbe = async (
    payload: Record<string, string>,
    fallback: { success: boolean; output: string; dynamicFlag?: string }
  ) => {
    if (!isDemoTarget) {
      setLabOutput(fallback);
      return;
    }
    try {
      const res = await autoctfApi.demoTarget(challenge.id, payload);
      setLabOutput({
        success: res.success,
        output: res.output,
        dynamicFlag: res.dynamic_flag || undefined,
      });
    } catch (err: unknown) {
      setLabOutput({
        success: false,
        output: err instanceof Error ? err.message : 'Demo target request failed.',
      });
    }
  };

  return (
    <div className="space-y-5">
      <Link
        to={`/player/events/${eventId}?tab=challenges`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Back to {event.name} Challenges
      </Link>

      {!isEventLive && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          This event is currently <strong className="capitalize">{event.status}</strong>. Challenge containers and flag submissions are only active while the event is live.
        </div>
      )}

      {/* Main Solve Card matching reference layout */}
      <div className="card-surface p-6 sm:p-7">
        <div className="text-xs font-medium text-ink-subtle mb-1">{event.name}</div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-ink">{challenge.title}</h1>
            <CategoryPill category={challenge.category_slug} />
            <DifficultyPill difficulty={challenge.difficulty} />
            <span className="rounded-md bg-surface-hover px-2.5 py-0.5 text-xs font-semibold text-ink">
              {challenge.points} pts
            </span>
          </div>
          {isSolved && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> Solved
            </span>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Content Tabs */}
          <div className="lg:col-span-8">
            <div className="border-b border-line flex gap-6">
              <button
                type="button"
                onClick={() => setTab('description')}
                className={`pb-2.5 text-sm font-semibold ${
                  tab === 'description'
                    ? 'border-b-2 border-brand text-brand-ink'
                    : 'text-ink-muted'
                }`}
              >
                Description
              </button>
              <button
                type="button"
                onClick={() => setTab('hints')}
                className={`pb-2.5 text-sm font-semibold ${
                  tab === 'hints'
                    ? 'border-b-2 border-brand text-brand-ink'
                    : 'text-ink-muted'
                }`}
              >
                Hints ({hints.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('files')}
                className={`pb-2.5 text-sm font-semibold ${
                  tab === 'files'
                    ? 'border-b-2 border-brand text-brand-ink'
                    : 'text-ink-muted'
                }`}
              >
                Files ({challenge.artifacts.length})
              </button>
            </div>

            <div className="mt-5">
              {tab === 'description' && (
                <div className="space-y-5">
                  <p className="text-sm text-ink leading-relaxed">{challenge.description}</p>
                  {challenge.story_context && (
                    <div className="rounded-xl bg-canvas border border-line p-4 text-xs text-ink-muted">
                      {challenge.story_context}
                    </div>
                  )}

                  {challenge.requires_docker ? (
                    <div className="rounded-xl border border-line bg-canvas/60 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs font-medium text-ink">
                          <Container className="h-4 w-4 text-brand-ink" />
                          <span>Isolated Docker Environment</span>
                          {activeInstance && <StatusBadge status={activeInstance.status} />}
                        </div>
                        {activeInstance && (
                          <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                            <Clock className="h-3.5 w-3.5" /> {remainingMinutes}m remaining
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        {activeInstance ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setLabOpen(true)}
                              className="btn-secondary text-brand-ink border-brand-outline"
                            >
                              Open Challenge <ExternalLink className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => stopChallengeInstance(activeInstance.id)}
                              className="btn-secondary text-xs py-2"
                            >
                              Stop Container
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={!isEventLive}
                            onClick={handleLaunch}
                            className="btn-primary"
                          >
                            <Play className="h-4 w-4" /> Open Challenge
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-line bg-canvas/60 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-ink">
                          Artifact Preview ({challenge.artifacts[0]?.name || 'loading...'})
                        </div>
                        <button
                          type="button"
                          onClick={() => void downloadRealChallengeZip(challenge.id)}
                          className="btn-primary py-1.5 px-3 text-xs"
                        >
                          <Download className="h-3.5 w-3.5" /> Download Challenge Files (.zip)
                        </button>
                      </div>
                      {challenge.artifacts[0]?.data_url ? (
                        <img
                          src={challenge.artifacts[0].data_url}
                          alt={challenge.artifacts[0].name}
                          className="max-h-64 rounded-lg border border-line bg-surface"
                        />
                      ) : (
                        <pre className="overflow-x-auto rounded-lg bg-surface border border-line p-3 text-xs font-mono text-ink whitespace-pre-wrap">
                          {challenge.artifacts[0]?.content_preview || 'Click Files tab or Download ZIP to inspect challenge files.'}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              )}

              {tab === 'hints' && (
                <div className="space-y-3">
                  {hints.length === 0 ? (
                    <p className="text-sm text-ink-subtle">No hints configured for this challenge.</p>
                  ) : (
                    hints.map((h, idx) => (
                      <div key={h.id} className="rounded-xl border border-line bg-canvas/60 p-4 flex items-start gap-3">
                        <Lightbulb className="h-4 w-4 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div className="text-sm text-ink">
                          <span className="font-semibold">Hint {idx + 1}: </span>
                          {h.content}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === 'files' && (
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void downloadRealChallengeZip(challenge.id)}
                      className="btn-primary py-1.5 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" /> Download Full Per-Team Archive (.zip)
                    </button>
                  </div>
                  {challenge.artifacts.map((art) => (
                    <div
                      key={art.name}
                      className="rounded-xl border border-line p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-semibold text-ink">{art.name}</div>
                          <div className="text-xs text-ink-subtle">
                            {art.mime_type} • {art.size}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDownloadArtifact(art.name, art.content_preview)}
                          className="btn-secondary py-1.5 text-xs"
                        >
                          <Download className="h-3.5 w-3.5" /> Download
                        </button>
                      </div>
                      {art.data_url ? (
                        <img
                          src={art.data_url}
                          alt={art.name}
                          className="max-h-56 rounded-lg border border-line"
                        />
                      ) : (
                        <pre className="max-h-52 overflow-auto rounded-lg bg-canvas border border-line p-2.5 text-xs font-mono text-ink whitespace-pre-wrap">
                          {art.content_preview}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Submit Flag Box matching reference image */}
          <div className="lg:col-span-4 rounded-xl border border-line bg-canvas/60 p-5">
            <div className="flex items-center gap-2 mb-3">
              <Flag className="h-4 w-4 text-brand-ink" />
              <h2 className="text-sm font-bold text-ink">Submit Flag</h2>
            </div>

            <form onSubmit={handleSubmitFlag} className="space-y-3">
              <input
                type="text"
                disabled={!isEventLive}
                value={flagInput}
                onChange={(e) => setFlagInput(e.target.value)}
                placeholder="CTF{...}"
                className="input-field font-mono bg-surface disabled:bg-surface-hover"
              />
              <button type="submit" disabled={!isEventLive} className="btn-primary w-full">
                {isEventLive ? 'Submit' : 'Submissions Closed'}
              </button>
            </form>

            {submitResult && (
              <div
                className={`mt-3 rounded-lg border px-3 py-2.5 text-xs font-medium ${
                  submitResult.isCorrect
                    ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                    : 'border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300'
                }`}
              >
                {submitResult.message}
              </div>
            )}

            <p className="mt-3 text-[11px] text-ink-subtle">
              Flags are unique to your registration and verified server-side via HMAC digests.
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Container / Live Vulnerable App Modal */}
      {labOpen && activeInstance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div
            className={`card-surface w-full overflow-hidden ${
              activeInstance.access_url.startsWith('http://127.0.0.1:') ? 'max-w-4xl' : 'max-w-lg'
            }`}
          >
            <div className="bg-[#1E1D46] px-5 py-3.5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Terminal className="h-4 w-4 text-indigo-300" />
                <span>{activeInstance.access_url}</span>
              </div>
              <div className="flex items-center gap-3">
                {activeInstance.access_url.startsWith('http://127.0.0.1:') && (
                  <a
                    href={activeInstance.access_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md bg-brand px-2.5 py-1 text-xs font-semibold text-white hover:bg-brand-hover"
                  >
                    Open in New Tab <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <button type="button" onClick={() => setLabOpen(false)} className="text-slate-300 hover:text-white">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {activeInstance.access_url.startsWith('http://127.0.0.1:') ? (
              <div className="p-4 space-y-3 bg-canvas">
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>
                    Live compiled Flask target (<span className="font-mono font-semibold text-ink">{activeInstance.container_id}</span>) with your team&apos;s unique dynamic flag injected via <span className="font-mono">FLAG</span> env var.
                  </span>
                </div>
                <iframe
                  title={challenge.title}
                  src={activeInstance.access_url}
                  className="h-[460px] w-full rounded-xl border border-line bg-surface"
                />
              </div>
            ) : (
              <div className="p-6 space-y-4">
              <div className="text-xs text-ink-muted">
                {isDemoTarget ? 'Safe simulated target' : 'Container'}{' '}
                <span className="font-mono font-semibold text-ink">{activeInstance.container_id}</span> •{' '}
                {isDemoTarget ? 'No Docker process is started' : 'Non-root isolated Web target'}
              </div>

              {isSqlLogin ? (
                <div className="space-y-3 rounded-xl border border-line bg-canvas p-4">
                  <div className="text-sm font-bold text-ink">Campus Portal Login</div>
                  <input
                    className="input-field bg-surface"
                    placeholder="Username (try SQLi payload)"
                    value={sqliUser}
                    onChange={(e) => setSqliUser(e.target.value)}
                  />
                  <input
                    className="input-field bg-surface"
                    type="password"
                    placeholder="PIN"
                    value={sqliPin}
                    onChange={(e) => setSqliPin(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void runTargetProbe(
                        { username: sqliUser, pin: sqliPin },
                        evaluateSimulatedWebTarget(eventId, challenge.id, {
                          username: sqliUser,
                          pin: sqliPin,
                        })
                      )
                    }
                    className="btn-primary w-full"
                  >
                    Sign In
                  </button>
                </div>
              ) : isSqlUnion ? (
                <div className="space-y-3 rounded-xl border border-line bg-canvas p-4">
                  <div className="text-sm font-bold text-ink">Directory Search</div>
                  <input
                    className="input-field bg-surface"
                    placeholder="Search query (try a UNION SELECT payload)"
                    value={unionQuery}
                    onChange={(e) => setUnionQuery(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void runTargetProbe(
                        { query: unionQuery },
                        evaluateSimulatedWebTarget(eventId, challenge.id, {})
                      )
                    }
                    className="btn-primary w-full"
                  >
                    Search
                  </button>
                </div>
              ) : isIdor ? (
                <div className="space-y-3 rounded-xl border border-line bg-canvas p-4">
                  <div className="text-sm font-bold text-ink">Receipt Viewer (/api/v1/receipt)</div>
                  <div className="flex gap-2">
                    <input
                      className="input-field bg-surface"
                      value={idorId}
                      onChange={(e) => setIdorId(e.target.value)}
                      placeholder="invoice_id"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void runTargetProbe(
                          { invoice_id: idorId },
                          evaluateSimulatedWebTarget(eventId, challenge.id, { invoice_id: idorId })
                        )
                      }
                      className="btn-primary shrink-0"
                    >
                      Fetch
                    </button>
                  </div>
                </div>
              ) : isJwt ? (
                <div className="space-y-3 rounded-xl border border-line bg-canvas p-4">
                  <div className="text-sm font-bold text-ink">Session Token Verifier</div>
                  <input
                    className="input-field bg-surface font-mono"
                    placeholder="Token / claims (include role admin)"
                    value={jwtToken}
                    onChange={(e) => setJwtToken(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void runTargetProbe(
                        { token: jwtToken },
                        evaluateSimulatedWebTarget(eventId, challenge.id, {})
                      )
                    }
                    className="btn-primary w-full"
                  >
                    Verify Token
                  </button>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-line bg-canvas p-4">
                  <div className="text-sm font-bold text-ink">{challenge.title} Endpoint</div>
                  <button
                    type="button"
                    onClick={() =>
                      void runTargetProbe(
                        { action: 'probe' },
                        evaluateSimulatedWebTarget(eventId, challenge.id, {})
                      )
                    }
                    className="btn-primary w-full"
                  >
                    Execute Target Probe
                  </button>
                </div>
              )}

              {labOutput && (
                <div
                  className={`rounded-xl border p-3.5 text-xs font-mono whitespace-pre-wrap ${
                    labOutput.success
                      ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                      : 'border-line bg-surface text-ink-muted'
                  }`}
                >
                  <div>{labOutput.output}</div>
                  {labOutput.dynamicFlag && (
                    <div className="mt-2 font-bold text-sm text-brand-ink select-all">
                      {labOutput.dynamicFlag}
                    </div>
                  )}
                </div>
              )}
            </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
