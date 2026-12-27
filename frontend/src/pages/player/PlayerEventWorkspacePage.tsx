import React, { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Flag,
  KeyRound,
  Lock,
  PauseCircle,
  PlusCircle,
  Send,
  Trophy,
  Users,
} from 'lucide-react';
import { CategoryPill, DifficultyPill, StatusBadge, formatDateRange, formatDateShort } from '../../components/ui';
import { useAutoCTF } from '../../store/AutoCTFContext';

type EventTab = 'challenges' | 'team' | 'submissions' | 'leaderboard';

export const PlayerEventWorkspacePage: React.FC = () => {
  const { eventId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { state, currentUser, createTeamForEvent, joinTeamByCode, notify } = useAutoCTF();

  const event = state.events.find((e) => e.id === eventId);
  const myReg = state.event_registrations.find(
    (r) => r.event_id === eventId && r.user_id === currentUser?.id && r.status === 'confirmed'
  );

  const defaultTab: EventTab =
    event?.status === 'upcoming' || event?.status === 'draft'
      ? 'team'
      : event?.status === 'completed'
      ? 'leaderboard'
      : 'challenges';

  const tabParam = searchParams.get('tab') as EventTab | null;
  const activeTab: EventTab =
    tabParam && ['challenges', 'team', 'submissions', 'leaderboard'].includes(tabParam)
      ? tabParam
      : defaultTab;

  const setTab = (t: EventTab) => setSearchParams({ tab: t });

  const [catFilter, setCatFilter] = useState<string>('all');
  const [newTeamName, setNewTeamName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [teamError, setTeamError] = useState('');

  const eventChallenges = useMemo(() => {
    const linkedIds = state.event_challenges
      .filter((ec) => ec.event_id === eventId && ec.is_visible)
      .map((ec) => ec.challenge_id);

    return state.challenges.filter(
      (c) =>
        linkedIds.includes(c.id) &&
        c.publication_status === 'published' &&
        (catFilter === 'all' ? true : c.category_slug === catFilter)
    );
  }, [state.event_challenges, state.challenges, eventId, catFilter]);

  if (!event) {
    return (
      <div className="card-surface p-10 text-center">
        <h1 className="text-xl font-bold text-ink">Event not found</h1>
        <Link to="/player/events" className="btn-primary mt-4">
          Back to My Events
        </Link>
      </div>
    );
  }

  if (!myReg) {
    return (
      <div className="card-surface p-10 text-center max-w-xl mx-auto">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-ink">Registration Required</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Team setup, challenges, submissions, and leaderboards for <strong>{event.name}</strong> are only available to registered participants.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link to={`/events/${event.slug}`} className="btn-primary">
            View &amp; Register
          </Link>
          <Link to="/player/events" className="btn-secondary">
            My Events
          </Link>
        </div>
      </div>
    );
  }

  const isUpcoming = event.status === 'upcoming' || event.status === 'draft';
  const isLive = event.status === 'live';
  const isPaused = event.status === 'paused';
  const isEnded = event.status === 'completed' || event.status === 'cancelled';

  const myTeam = myReg.team_id ? state.teams.find((t) => t.id === myReg.team_id) : undefined;
  const teamMembers = myTeam
    ? state.team_members
        .filter((tm) => tm.team_id === myTeam.id)
        .map((tm) => ({ ...tm, user: state.users.find((u) => u.id === tm.user_id) }))
    : [];

  const eventSubmissions = state.submissions.filter(
    (s) =>
      s.event_id === event.id &&
      (s.user_id === currentUser?.id || (myReg.team_id && s.team_id === myReg.team_id))
  );

  const rankings = state.scores
    .filter((s) => s.event_id === event.id)
    .sort((a, b) =>
      b.total_points !== a.total_points
        ? b.total_points - a.total_points
        : new Date(a.last_solve_at).getTime() - new Date(b.last_solve_at).getTime()
    );

  const handleCreateTeam = (e: React.FormEvent) => {
    e.preventDefault();
    setTeamError('');
    const res = createTeamForEvent(event.id, newTeamName);
    if (!res.ok) setTeamError(res.error || 'Could not create team');
    else setNewTeamName('');
  };

  const handleJoinTeam = (e: React.FormEvent) => {
    e.preventDefault();
    setTeamError('');
    const res = joinTeamByCode(event.id, inviteCode);
    if (!res.ok) setTeamError(res.error || 'Could not join team');
    else setInviteCode('');
  };

  const tabs: { id: EventTab; label: string; icon: React.ReactNode; locked?: boolean }[] = [
    { id: 'challenges', label: 'Challenges', icon: <Flag className="h-4 w-4" />, locked: isUpcoming },
    { id: 'team', label: 'My Team', icon: <Users className="h-4 w-4" /> },
    { id: 'submissions', label: 'My Submissions', icon: <Send className="h-4 w-4" />, locked: isUpcoming },
    { id: 'leaderboard', label: 'Leaderboard', icon: <Trophy className="h-4 w-4" />, locked: isUpcoming },
  ];

  return (
    <div className="space-y-6">
      <Link
        to="/player/events"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Back to My Events
      </Link>

      {/* Event Header & Timeline Bar */}
      <div className="card-surface p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-ink">{event.name}</h1>
              <StatusBadge status={event.status} />
            </div>
            <p className="mt-1 text-sm text-ink-muted">{event.short_description}</p>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-ink-subtle">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" /> {formatDateRange(event.start_at, event.end_at)}
              </span>
              <span>
                Mode: <strong className="text-ink capitalize">{myReg.participation_mode}</strong>
                {myTeam ? ` (${myTeam.name})` : ''}
              </span>
            </div>
          </div>

          <Link to={`/events/${event.slug}`} className="btn-secondary text-xs py-2">
            Event Info &amp; Rules
          </Link>
        </div>

        {/* Timeline Stepper */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-line">
          <div
            className={`rounded-xl border p-3 text-xs ${
              isUpcoming
                ? 'border-brand bg-brand-soft/70 text-ink'
                : 'border-line bg-canvas/60 text-ink-muted'
            }`}
          >
            <div className="font-bold flex items-center justify-between">
              <span>1. Team Formation</span>
              {!isUpcoming && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />}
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
              <span>2. Live Competition</span>
              {isEnded && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />}
            </div>
            <div className="mt-0.5 text-[11px]">
              {isLive
                ? 'Challenges & submissions open'
                : isPaused
                ? 'Paused by organizer'
                : isUpcoming
                ? `Unlocks ${formatDateShort(event.start_at)}`
                : 'Competition window closed'}
            </div>
          </div>
          <div
            className={`rounded-xl border p-3 text-xs ${
              isEnded
                ? 'border-brand bg-brand-soft/70 text-ink'
                : 'border-line bg-canvas/60 text-ink-muted'
            }`}
          >
            <div className="font-bold">3. Results &amp; Archive</div>
            <div className="mt-0.5 text-[11px]">After {formatDateShort(event.end_at)}</div>
          </div>
        </div>

        {/* Integrated Event Tabs */}
        <div className="border-b border-line flex flex-wrap gap-2 sm:gap-6 pt-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 pb-3 text-sm font-semibold border-b-2 transition-colors ${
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

      {/* TAB 1: CHALLENGES (Timeline-gated) */}
      {activeTab === 'challenges' && (
        <div className="space-y-4">
          {isUpcoming ? (
            <div className="card-surface p-10 text-center max-w-xl mx-auto">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
                <Clock className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-ink">Challenges Unlock at Event Start</h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                <strong>{event.name}</strong> starts on{' '}
                <strong>{formatDateShort(event.start_at)}</strong>. You can form or join your team right now in the{' '}
                <strong>My Team</strong> tab.
              </p>
              <button type="button" onClick={() => setTab('team')} className="btn-primary mt-5">
                Go to My Team
              </button>
            </div>
          ) : (
            <>
              {isPaused && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300 flex items-center gap-2.5">
                  <PauseCircle className="h-5 w-5 shrink-0" />
                  <span>This event is currently paused by the organizer. Flag submissions are temporarily locked.</span>
                </div>
              )}
              {isEnded && (
                <div className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink-muted flex items-center gap-2.5">
                  <Lock className="h-4 w-4 shrink-0 text-brand-ink" />
                  <span>This competition has ended. Challenges are in read-only archive mode.</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-medium text-ink-muted">
                  {eventChallenges.length} published challenges
                </span>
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
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {eventChallenges.map((ch) => {
                  const isSolved = state.submissions.some(
                    (s) =>
                      s.event_id === event.id &&
                      s.challenge_id === ch.id &&
                      s.is_correct &&
                      (myReg.team_id ? s.team_id === myReg.team_id : s.user_id === currentUser?.id)
                  );
                  return (
                    <Link
                      key={ch.id}
                      to={`/player/events/${event.id}/challenges/${ch.id}`}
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
                        <h3 className="mt-3 text-base font-bold text-ink">{ch.title}</h3>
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
            </>
          )}
        </div>
      )}

      {/* TAB 2: MY TEAM (Scoped to this event) */}
      {activeTab === 'team' && (
        <div className="space-y-5">
          {event.participation_type === 'individual' ? (
            <div className="card-surface p-8 text-center text-sm text-ink-muted">
              <strong>{event.name}</strong> is an individual-only competition. Team formation is disabled.
            </div>
          ) : myTeam ? (
            <div className="card-surface p-6 space-y-4 max-w-2xl">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-brand-ink" />
                    <h2 className="text-lg font-bold text-ink">{myTeam.name}</h2>
                  </div>
                  <p className="text-xs text-ink-muted mt-1">
                    {teamMembers.length} / {event.max_team_size} members
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(myTeam.invite_code);
                    notify('info', `Copied invite code ${myTeam.invite_code}`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-soft px-3 py-1.5 font-mono text-xs font-semibold text-brand-ink"
                >
                  Invite: {myTeam.invite_code} <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="border-t border-line pt-3 space-y-2">
                {teamMembers.map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-sm">
                    <span className="font-medium text-ink">{m.user?.full_name}</span>
                    <span className="text-xs text-ink-subtle capitalize">{m.role}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : isEnded ? (
            <div className="card-surface p-8 text-center text-sm text-ink-muted">
              This event has ended; team changes are closed.
            </div>
          ) : (
            <div className="space-y-4">
              {teamError && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                  {teamError}
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <form onSubmit={handleCreateTeam} className="card-surface p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <PlusCircle className="h-4 w-4 text-brand-ink" />
                    <h2 className="text-base font-bold text-ink">Create Team for {event.name}</h2>
                  </div>
                  <input
                    required
                    value={newTeamName}
                    onChange={(e) => setNewTeamName(e.target.value)}
                    placeholder="e.g. ZeroDay Phantoms"
                    className="input-field"
                  />
                  <button type="submit" className="btn-primary">
                    Create Team
                  </button>
                </form>

                <form onSubmit={handleJoinTeam} className="card-surface p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-brand-ink" />
                    <h2 className="text-base font-bold text-ink">Join Team via Invite Code</h2>
                  </div>
                  <input
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="e.g. ALPHA-9421"
                    className="input-field font-mono"
                  />
                  <button type="submit" className="btn-secondary">
                    Join Team
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MY SUBMISSIONS (Timeline-gated, scoped to this event) */}
      {activeTab === 'submissions' && (
        <div>
          {isUpcoming ? (
            <div className="card-surface p-10 text-center max-w-xl mx-auto">
              <Lock className="h-7 w-7 text-brand-ink mx-auto" />
              <h2 className="mt-3 text-base font-bold text-ink">Submissions Not Open Yet</h2>
              <p className="mt-1 text-sm text-ink-muted">
                Your flag submission log will become active once {event.name} goes live on{' '}
                {formatDateShort(event.start_at)}.
              </p>
            </div>
          ) : (
            <div className="card-surface overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-canvas text-xs font-semibold uppercase text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Challenge</th>
                    <th className="px-4 py-3">Submitted Flag</th>
                    <th className="px-4 py-3">Points</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {eventSubmissions.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-sm text-ink-subtle">
                        No submissions recorded in this event yet.
                      </td>
                    </tr>
                  ) : (
                    eventSubmissions.map((sub) => {
                      const ch = state.challenges.find((c) => c.id === sub.challenge_id);
                      return (
                        <tr key={sub.id} className="hover:bg-canvas/40">
                          <td className="px-4 py-3 font-semibold text-ink">{ch?.title}</td>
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

      {/* TAB 4: LEADERBOARD (Timeline-gated, scoped exclusively to this event) */}
      {activeTab === 'leaderboard' && (
        <div>
          {isUpcoming ? (
            <div className="card-surface p-10 text-center max-w-xl mx-auto">
              <Lock className="h-7 w-7 text-brand-ink mx-auto" />
              <h2 className="mt-3 text-base font-bold text-ink">Leaderboard Locked Until Kickoff</h2>
              <p className="mt-1 text-sm text-ink-muted">
                Live rankings for {event.name} appear once the competition starts on{' '}
                {formatDateShort(event.start_at)}.
              </p>
            </div>
          ) : (
            <div className="card-surface overflow-x-auto">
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
                  {rankings.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-10 text-center text-sm text-ink-subtle">
                        No scores recorded for this event yet.
                      </td>
                    </tr>
                  ) : (
                    rankings.map((row, index) => (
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
    </div>
  );
};
