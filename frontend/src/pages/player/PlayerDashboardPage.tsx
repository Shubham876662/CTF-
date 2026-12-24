import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, CheckCircle2, Hash, Trophy } from 'lucide-react';
import { StatCard, StatusBadge, formatDateShort } from '../../components/ui';
import { useAutoCTF } from '../../store/AutoCTFContext';

export const PlayerDashboardPage: React.FC = () => {
  const { state, currentUser } = useAutoCTF();

  const myRegs = state.event_registrations.filter((r) => r.user_id === currentUser?.id);
  const myEventIds = myRegs.map((r) => r.event_id);
  const myTeamIds = myRegs.map((r) => r.team_id).filter(Boolean) as string[];

  const myEvents = state.events.filter((e) => myEventIds.includes(e.id));
  const upcomingEvents = state.events.filter(
    (e) => e.status === 'upcoming' && !myEventIds.includes(e.id)
  );

  const myCorrectSubs = state.submissions.filter(
    (s) => s.is_correct && (s.user_id === currentUser?.id || (s.team_id && myTeamIds.includes(s.team_id)))
  );
  const solvedUnique = new Set(myCorrectSubs.map((s) => `${s.event_id}:${s.challenge_id}`)).size;

  const myScores = state.scores.filter(
    (sc) => sc.user_id === currentUser?.id || (sc.team_id && myTeamIds.includes(sc.team_id))
  );
  const totalPoints = myScores.reduce((acc, s) => acc + s.total_points, 0);

  // Compute rank on primary live event
  const primaryEvent = myEvents.find((e) => e.status === 'live') || myEvents[0];
  let currentRank = '-';
  if (primaryEvent) {
    const board = state.scores
      .filter((s) => s.event_id === primaryEvent.id)
      .sort((a, b) => b.total_points - a.total_points);
    const primaryReg = myRegs.find((r) => r.event_id === primaryEvent.id);
    const idx = board.findIndex((s) =>
      primaryReg?.team_id ? s.team_id === primaryReg.team_id : s.user_id === currentUser?.id
    );
    if (idx >= 0) currentRank = `#${idx + 1}`;
  }

  const recentSubs = state.submissions
    .filter((s) => s.user_id === currentUser?.id || (s.team_id && myTeamIds.includes(s.team_id)))
    .slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#25334A]">Player Dashboard</h1>
          <p className="mt-1 text-sm text-[#5D6B82]">
            Welcome back, {currentUser?.full_name}! Here&apos;s your CTF activity.
          </p>
        </div>
        <Link
          to={primaryEvent ? `/player/events/${primaryEvent.id}` : '/player/events'}
          className="btn-primary"
        >
          {primaryEvent ? `Open ${primaryEvent.name}` : 'My Events'} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* 4 Summary Cards matching reference image */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Joined Events" value={myEvents.length} icon={<Calendar className="h-5 w-5" />} accent="purple" />
        <StatCard title="Challenges Solved" value={solvedUnique} icon={<CheckCircle2 className="h-5 w-5" />} accent="green" />
        <StatCard title="Total Points" value={totalPoints.toLocaleString()} icon={<Trophy className="h-5 w-5" />} accent="amber" />
        <StatCard title="Current Rank" value={currentRank} icon={<Hash className="h-5 w-5" />} accent="blue" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* My Events List */}
        <div className="card-surface lg:col-span-7 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#25334A]">My Events</h2>
            <Link to="/player/explore" className="text-xs font-semibold text-[#6554C0] hover:underline">
              Explore more
            </Link>
          </div>
          {myEvents.length === 0 ? (
            <div className="rounded-xl bg-[#F4F6FA] p-6 text-center text-sm text-[#5D6B82]">
              You haven&apos;t joined any events yet.{' '}
              <Link to="/player/explore" className="font-semibold text-[#6554C0] hover:underline">
                Browse events
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {myEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E9F2] bg-[#F4F6FA]/50 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-sm text-[#25334A]">{ev.name}</span>
                    <StatusBadge status={ev.status} />
                  </div>
                  {ev.status === 'live' ? (
                    <Link
                      to={`/player/events/${ev.id}?tab=challenges`}
                      className="text-sm font-semibold text-[#6554C0] hover:underline"
                    >
                      Continue &rarr;
                    </Link>
                  ) : ev.status === 'completed' ? (
                    <Link
                      to={`/player/events/${ev.id}?tab=leaderboard`}
                      className="text-sm font-medium text-[#5D6B82] hover:text-[#25334A]"
                    >
                      View Results &rarr;
                    </Link>
                  ) : (
                    <Link
                      to={`/player/events/${ev.id}?tab=team`}
                      className="text-sm font-medium text-[#5D6B82] hover:text-[#25334A]"
                    >
                      Manage Team &rarr;
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}

          {upcomingEvents.length > 0 && (
            <div className="mt-6 border-t border-[#E5E9F2] pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A94A6] mb-3">
                Upcoming Events Open for Registration
              </h3>
              <div className="space-y-2">
                {upcomingEvents.slice(0, 2).map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[#25334A]">{ev.name}</span>
                    <Link to={`/events/${ev.slug}`} className="text-xs font-semibold text-[#6554C0] hover:underline">
                      Register
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Recent Submissions */}
        <div className="card-surface lg:col-span-5 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#25334A]">Recent Submissions</h2>
            <Link
              to={primaryEvent ? `/player/events/${primaryEvent.id}?tab=submissions` : '/player/events'}
              className="text-xs font-semibold text-[#6554C0] hover:underline"
            >
              Full history
            </Link>
          </div>
          {recentSubs.length === 0 ? (
            <p className="text-sm text-[#8A94A6] py-6 text-center">No flag submissions yet.</p>
          ) : (
            <div className="space-y-3">
              {recentSubs.map((sub) => {
                const ch = state.challenges.find((c) => c.id === sub.challenge_id);
                return (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E9F2] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#25334A]">{ch?.title}</div>
                      <div className="text-[#8A94A6]">{formatDateShort(sub.submitted_at)}</div>
                    </div>
                    <StatusBadge status={sub.is_correct ? 'Correct' : 'Incorrect'} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
