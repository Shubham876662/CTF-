import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Lock, Trophy } from 'lucide-react';
import { StatusBadge, formatDateShort } from '../../components/ui';
import { useAutoCTF } from '../../store/AutoCTFContext';

export const AdminParticipantsPage: React.FC = () => {
  const { state } = useAutoCTF();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">Participants</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">Registered students, teams, and event statuses.</p>
      </div>
      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E5E9F2] bg-[#F4F6FA] text-xs font-semibold uppercase text-[#5D6B82]">
            <tr>
              <th className="px-4 py-3">Participant</th>
              <th className="px-4 py-3">Organization</th>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Mode / Team</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Registered</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E9F2]">
            {state.event_registrations.map((reg) => {
              const user = state.users.find((u) => u.id === reg.user_id);
              const ev = state.events.find((e) => e.id === reg.event_id);
              const team = state.teams.find((t) => t.id === reg.team_id);
              return (
                <tr key={reg.id} className="hover:bg-[#F4F6FA]/40">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#25334A]">{user?.full_name}</div>
                    <div className="text-xs text-[#8A94A6]">{user?.email}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#5D6B82]">{user?.organization}</td>
                  <td className="px-4 py-3 font-medium text-[#25334A]">{ev?.name}</td>
                  <td className="px-4 py-3 text-xs text-[#5D6B82]">
                    {team ? `Team: ${team.name}` : 'Individual'}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={reg.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-[#8A94A6]">{formatDateShort(reg.registered_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminTeamsPage: React.FC = () => {
  const { state } = useAutoCTF();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">Teams</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">Active competition teams, leaders, and roster members.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {state.teams.map((team) => {
          const ev = state.events.find((e) => e.id === team.event_id);
          const leader = state.users.find((u) => u.id === team.leader_id);
          const members = state.team_members
            .filter((tm) => tm.team_id === team.id)
            .map((tm) => ({
              ...tm,
              user: state.users.find((u) => u.id === tm.user_id),
            }));
          return (
            <div key={team.id} className="card-surface p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-base font-bold text-[#25334A]">{team.name}</h2>
                  <p className="text-xs text-[#5D6B82]">{ev?.name}</p>
                </div>
                <span className="rounded-md bg-[#F0EEFC] px-2 py-0.5 font-mono text-xs font-semibold text-[#6554C0]">
                  {team.invite_code}
                </span>
              </div>
              <div className="text-xs text-[#5D6B82]">
                Leader: <strong className="text-[#25334A]">{leader?.full_name}</strong>
              </div>
              <div className="border-t border-[#E5E9F2] pt-2.5 space-y-1">
                <div className="text-[11px] font-semibold uppercase text-[#8A94A6]">
                  Members ({members.length} / {ev?.max_team_size || 4})
                </div>
                {members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-xs text-[#25334A]">
                    <span>{m.user?.full_name}</span>
                    <span className="text-[#8A94A6] capitalize">{m.role}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const AdminSubmissionsPage: React.FC = () => {
  const { state } = useAutoCTF();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">Submissions</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">Audited flag verification history across all competitions.</p>
      </div>
      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E5E9F2] bg-[#F4F6FA] text-xs font-semibold uppercase text-[#5D6B82]">
            <tr>
              <th className="px-4 py-3">Participant / Team</th>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Challenge</th>
              <th className="px-4 py-3">Submitted Preview</th>
              <th className="px-4 py-3">Points</th>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E9F2]">
            {state.submissions.map((sub) => {
              const user = state.users.find((u) => u.id === sub.user_id);
              const team = state.teams.find((t) => t.id === sub.team_id);
              const ev = state.events.find((e) => e.id === sub.event_id);
              const ch = state.challenges.find((c) => c.id === sub.challenge_id);
              return (
                <tr key={sub.id} className="hover:bg-[#F4F6FA]/40">
                  <td className="px-4 py-3 font-medium text-[#25334A]">
                    {team ? `${team.name} (${user?.full_name})` : user?.full_name}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#5D6B82]">{ev?.name}</td>
                  <td className="px-4 py-3 font-medium text-[#25334A]">{ch?.title}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[#5D6B82]">{sub.submitted_preview}</td>
                  <td className="px-4 py-3 font-semibold">{sub.points_awarded}</td>
                  <td className="px-4 py-3 text-xs text-[#8A94A6]">{formatDateShort(sub.submitted_at)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={sub.is_correct ? 'Correct' : 'Incorrect'} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const LeaderboardView: React.FC<{ title?: string; scope?: 'admin' | 'player' }> = ({
  title = 'Leaderboard',
  scope = 'admin',
}) => {
  const { state, currentUser } = useAutoCTF();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedEventId = searchParams.get('event');

  const allowedEvents = useMemo(() => {
    if (scope === 'admin') {
      return state.events;
    }
    const joinedEventIds = new Set(
      state.event_registrations
        .filter((r) => r.user_id === currentUser?.id && r.status === 'confirmed')
        .map((r) => r.event_id)
    );
    return state.events.filter((ev) => joinedEventIds.has(ev.id));
  }, [scope, state.events, state.event_registrations, currentUser?.id]);

  const defaultEventId =
    (requestedEventId && allowedEvents.some((e) => e.id === requestedEventId)
      ? requestedEventId
      : allowedEvents[0]?.id) || '';

  const [eventId, setEventId] = useState(defaultEventId);
  const effectiveEventId = allowedEvents.some((e) => e.id === eventId)
    ? eventId
    : defaultEventId;

  const isRequestedBlocked =
    scope === 'player' &&
    Boolean(requestedEventId) &&
    !allowedEvents.some((e) => e.id === requestedEventId);

  if (scope === 'player' && allowedEvents.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#25334A]">{title}</h1>
          <p className="mt-1 text-sm text-[#5D6B82]">
            Event leaderboards are private to registered participants of each competition.
          </p>
        </div>
        <div className="card-surface p-10 text-center max-w-xl mx-auto">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F0EEFC] text-[#6554C0]">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[#25334A]">Leaderboard Restricted to Event Participants</h2>
          <p className="mt-1.5 text-sm text-[#5D6B82]">
            You are not registered for any CTF event yet. Join an event to view its standings.
          </p>
          <Link to="/player/explore" className="btn-primary mt-5">
            Explore Events
          </Link>
        </div>
      </div>
    );
  }

  const event = allowedEvents.find((e) => e.id === effectiveEventId);
  const rankings = state.scores
    .filter((s) => s.event_id === effectiveEventId)
    .sort((a, b) =>
      b.total_points !== a.total_points
        ? b.total_points - a.total_points
        : new Date(a.last_solve_at).getTime() - new Date(b.last_solve_at).getTime()
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#25334A]">{title}</h1>
          <p className="mt-1 text-sm text-[#5D6B82]">
            Rankings for <span className="font-semibold text-[#25334A]">{event?.name}</span> •{' '}
            <span className="text-xs text-[#8A94A6]">Visible only to participants &amp; organizers of this event</span>
          </p>
        </div>

        <select
          value={effectiveEventId}
          onChange={(e) => {
            setEventId(e.target.value);
            setSearchParams({ event: e.target.value });
          }}
          className="input-field w-56 bg-white"
        >
          {allowedEvents.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.name}
            </option>
          ))}
        </select>
      </div>

      {isRequestedBlocked && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 flex items-center gap-2">
          <Lock className="h-4 w-4 shrink-0" />
          <span>Access to that event&apos;s leaderboard is restricted to its registered participants. Showing your joined event instead.</span>
        </div>
      )}

      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E5E9F2] bg-[#F4F6FA] text-xs font-semibold uppercase text-[#5D6B82]">
            <tr>
              <th className="px-5 py-3.5 w-16">#</th>
              <th className="px-5 py-3.5">Team / Player</th>
              <th className="px-5 py-3.5 text-center">Solved</th>
              <th className="px-5 py-3.5 text-right">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E9F2]">
            {rankings.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-10 text-center text-sm text-[#8A94A6]">
                  No scores recorded for this event yet.
                </td>
              </tr>
            ) : (
              rankings.map((row, index) => (
                <tr
                  key={row.id}
                  className={index === 0 ? 'bg-amber-50/40' : 'hover:bg-[#F4F6FA]/40'}
                >
                  <td className="px-5 py-3.5 font-bold text-[#25334A]">
                    <span className="inline-flex items-center gap-1.5">
                      {index === 0 && <Trophy className="h-4 w-4 text-amber-500" />}
                      {index + 1}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-[#25334A]">{row.display_name}</td>
                  <td className="px-5 py-3.5 text-center text-[#5D6B82]">{row.solved_count}</td>
                  <td className="px-5 py-3.5 text-right font-bold text-[#25334A]">
                    {row.total_points.toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
