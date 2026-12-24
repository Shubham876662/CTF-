import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Copy, KeyRound, PlusCircle, Users } from 'lucide-react';
import { CategoryPill, StatusBadge, formatDateRange } from '../../components/ui';
import { useAutoCTF } from '../../store/AutoCTFContext';

export const PlayerExploreEventsPage: React.FC = () => {
  const { state, currentUser, registerForEvent, notify } = useAutoCTF();
  const [search, setSearch] = useState('');
  const [registeringId, setRegisteringId] = useState<string | null>(null);

  const quickRegister = async (eventId: string) => {
    setRegisteringId(eventId);
    try {
      const res = await registerForEvent(eventId, 'individual');
      if (!res.ok && res.error) notify('error', res.error);
    } finally {
      setRegisteringId(null);
    }
  };

  const events = state.events.filter(
    (e) =>
      e.visibility === 'public' &&
      (!search.trim() || e.name.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#25334A]">Explore Events</h1>
          <p className="mt-1 text-sm text-[#5D6B82]">Discover and register for active and upcoming CTFs.</p>
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search events..."
          className="input-field w-full sm:w-64 bg-white"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {events.map((ev) => {
          const isJoined = state.event_registrations.some(
            (r) => r.event_id === ev.id && r.user_id === currentUser?.id
          );
          const regCount = state.event_registrations.filter((r) => r.event_id === ev.id).length;
          return (
            <div key={ev.id} className="card-surface p-5 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-[#25334A]">{ev.name}</h2>
                  <StatusBadge status={ev.status} />
                </div>
                <p className="mt-1 text-sm text-[#5D6B82]">{ev.short_description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {ev.categories.map((c) => (
                    <CategoryPill key={c} category={c} />
                  ))}
                </div>
                <div className="mt-3 text-xs text-[#8A94A6]">
                  {formatDateRange(ev.start_at, ev.end_at)} • {regCount}/{ev.max_participants} registered
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E9F2]">
                <Link to={`/events/${ev.slug}`} className="text-xs font-semibold text-[#6554C0] hover:underline">
                  Event Details
                </Link>
                {isJoined ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" /> Joined
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={ev.status === 'completed' || ev.status === 'cancelled' || registeringId === ev.id}
                    onClick={() => void quickRegister(ev.id)}
                    className="btn-primary py-1.5 px-3 text-xs"
                  >
                    {registeringId === ev.id ? 'Registering…' : 'Quick Register'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const PlayerMyEventsPage: React.FC = () => {
  const { state, currentUser } = useAutoCTF();
  const myRegs = state.event_registrations.filter((r) => r.user_id === currentUser?.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">My Events</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">Competitions you have registered for.</p>
      </div>

      {myRegs.length === 0 ? (
        <div className="card-surface p-10 text-center">
          <p className="text-base font-semibold text-[#25334A]">No joined events</p>
          <Link to="/player/explore" className="btn-primary mt-4">
            Explore Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {myRegs.map((reg) => {
            const ev = state.events.find((e) => e.id === reg.event_id);
            const team = state.teams.find((t) => t.id === reg.team_id);
            if (!ev) return null;
            return (
              <div key={reg.id} className="card-surface p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-bold text-[#25334A]">{ev.name}</h2>
                    <StatusBadge status={ev.status} />
                  </div>
                  <p className="mt-1 text-xs text-[#5D6B82]">
                    Mode: <strong className="capitalize">{reg.participation_mode}</strong>
                    {team ? ` (${team.name})` : ''} • {formatDateRange(ev.start_at, ev.end_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <Link
                    to={`/player/events/${ev.id}?tab=team`}
                    className="btn-secondary py-2 text-xs"
                  >
                    Team
                  </Link>
                  <Link
                    to={`/player/events/${ev.id}?tab=${
                      ev.status === 'completed'
                        ? 'leaderboard'
                        : ev.status === 'upcoming'
                        ? 'team'
                        : 'challenges'
                    }`}
                    className="btn-primary py-2 text-xs"
                  >
                    {ev.status === 'live'
                      ? 'Enter Arena'
                      : ev.status === 'completed'
                      ? 'View Results'
                      : 'Open Event'}{' '}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const PlayerMyTeamPage: React.FC = () => {
  const { state, currentUser, createTeamForEvent, joinTeamByCode, notify } = useAutoCTF();
  const [selectedEventId, setSelectedEventId] = useState(state.events[0]?.id || '');
  const [newTeamName, setNewTeamName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');

  const myMemberships = state.team_members.filter((tm) => tm.user_id === currentUser?.id);
  const myTeams = myMemberships
    .map((tm) => state.teams.find((t) => t.id === tm.team_id))
    .filter(Boolean);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = createTeamForEvent(selectedEventId, newTeamName);
    if (!res.ok) setError(res.error || 'Could not create team');
    else setNewTeamName('');
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = joinTeamByCode(selectedEventId, inviteCode);
    if (!res.ok) setError(res.error || 'Could not join team');
    else setInviteCode('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">My Team</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">
          Create a team, share invite codes with teammates, or join an existing squad.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleCreate} className="card-surface p-5 space-y-4">
          <div className="flex items-center gap-2">
            <PlusCircle className="h-4 w-4 text-[#6554C0]" />
            <h2 className="text-base font-bold text-[#25334A]">Create a Team</h2>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#25334A] mb-1">Event</label>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="input-field"
            >
              {state.events
                .filter((ev) => ev.participation_type !== 'individual')
                .map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} (max {ev.max_team_size} members)
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#25334A] mb-1">Team Name</label>
            <input
              required
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              placeholder="e.g. ZeroDay Phantoms"
              className="input-field"
            />
          </div>
          <button type="submit" className="btn-primary">
            Create Team
          </button>
        </form>

        <form onSubmit={handleJoin} className="card-surface p-5 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#6554C0]" />
            <h2 className="text-base font-bold text-[#25334A]">Join via Invite Code</h2>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#25334A] mb-1">Event</label>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="input-field"
            >
              {state.events
                .filter((ev) => ev.participation_type !== 'individual')
                .map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#25334A] mb-1">Team Invite Code</label>
            <input
              required
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="e.g. BYTE-3380"
              className="input-field font-mono"
            />
          </div>
          <button type="submit" className="btn-secondary">
            Join Team
          </button>
        </form>
      </div>

      {/* Existing Team Cards */}
      <div className="space-y-4">
        <h2 className="text-base font-bold text-[#25334A]">Your Active Teams</h2>
        {myTeams.length === 0 ? (
          <div className="card-surface p-6 text-sm text-[#8A94A6]">
            You are not part of any team yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myTeams.map((team) => {
              if (!team) return null;
              const ev = state.events.find((e) => e.id === team.event_id);
              const members = state.team_members
                .filter((m) => m.team_id === team.id)
                .map((m) => ({
                  ...m,
                  user: state.users.find((u) => u.id === m.user_id),
                }));
              return (
                <div key={team.id} className="card-surface p-5 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-[#6554C0]" />
                        <h3 className="text-base font-bold text-[#25334A]">{team.name}</h3>
                      </div>
                      <p className="text-xs text-[#5D6B82] mt-0.5">{ev?.name}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(team.invite_code);
                        notify('info', `Copied invite code ${team.invite_code}`);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#F0EEFC] px-2.5 py-1 font-mono text-xs font-semibold text-[#6554C0]"
                    >
                      {team.invite_code} <Copy className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="border-t border-[#E5E9F2] pt-3 space-y-1.5">
                    {members.map((m) => (
                      <div key={m.id} className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#25334A]">{m.user?.full_name}</span>
                        <span className="text-[#8A94A6] capitalize">{m.role}</span>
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
  );
};
