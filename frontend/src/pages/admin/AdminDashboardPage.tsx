import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Calendar,
  CheckCircle2,
  Container,
  Cpu,
  FileCode2,
  Send,
  Users,
  Wand2,
} from 'lucide-react';
import { StatCard, StatusBadge, formatDateShort } from '../../components/ui';
import { useAutoCTF } from '../../store/AutoCTFContext';

export const AdminDashboardPage: React.FC = () => {
  const { state } = useAutoCTF();

  const totalEvents = state.events.length;
  const activeEvents = state.events.filter((e) => e.status === 'live').length;
  const generatedChallenges = state.challenges.length;
  const publishedChallenges = state.challenges.filter((c) => c.publication_status === 'published').length;
  const registeredParticipants = state.event_registrations.length;
  const totalSubmissions = state.submissions.length;

  const runningInstances = state.challenge_instances.filter((i) => i.status === 'running').length;
  const stoppedInstances = state.challenge_instances.filter((i) => i.status !== 'running').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage events, generate challenges and monitor competition activity.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/admin/create-event" className="btn-secondary">
            Create Event
          </Link>
          <Link to="/admin/create-event?tab=generate" className="btn-primary">
            <Wand2 className="h-4 w-4" /> Generate Challenges
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard title="Total Events" value={totalEvents} icon={<Calendar className="h-5 w-5" />} accent="purple" />
        <StatCard title="Active Events" value={activeEvents} icon={<Activity className="h-5 w-5" />} accent="green" />
        <StatCard
          title="Generated Challenges"
          value={generatedChallenges}
          icon={<FileCode2 className="h-5 w-5" />}
          accent="blue"
        />
        <StatCard
          title="Published Challenges"
          value={publishedChallenges}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="green"
        />
        <StatCard
          title="Registered Participants"
          value={registeredParticipants}
          icon={<Users className="h-5 w-5" />}
          accent="purple"
        />
        <StatCard
          title="Total Submissions"
          value={totalSubmissions}
          icon={<Send className="h-5 w-5" />}
          accent="amber"
        />
      </div>

      {/* Main Overview Grid matching reference layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Events */}
        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-ink">Recent Events</h2>
            <Link to="/admin/events" className="text-xs font-semibold text-brand-ink hover:underline">
              Manage all
            </Link>
          </div>
          <div className="space-y-3">
            {state.events.slice(0, 4).map((ev) => (
              <Link
                key={ev.id}
                to={`/admin/events/${ev.id}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/50 px-4 py-3 transition-colors hover:border-brand/50"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-ink truncate">{ev.name}</div>
                  <div className="text-xs text-ink-subtle mt-0.5">
                    {ev.categories.length} categories • {formatDateShort(ev.start_at)}
                  </div>
                </div>
                <StatusBadge status={ev.status} />
              </Link>
            ))}
          </div>
        </div>

        {/* Recent Submissions */}
        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-ink">Recent Submissions</h2>
            <Link
              to={state.events[0] ? `/admin/events/${state.events[0].id}?tab=submissions` : '/admin/events'}
              className="text-xs font-semibold text-brand-ink hover:underline"
            >
              View log
            </Link>
          </div>
          <div className="space-y-3">
            {state.submissions.slice(0, 4).map((sub) => {
              const user = state.users.find((u) => u.id === sub.user_id);
              const team = state.teams.find((t) => t.id === sub.team_id);
              const challenge = state.challenges.find((c) => c.id === sub.challenge_id);
              return (
                <div
                  key={sub.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/50 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-ink truncate">
                      {team ? team.name : user?.full_name} – {challenge?.category_slug.toUpperCase()}
                    </div>
                    <div className="text-xs text-ink-subtle mt-0.5 truncate">{challenge?.title}</div>
                  </div>
                  <StatusBadge status={sub.is_correct ? 'Correct' : 'Incorrect'} />
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Generation Jobs */}
        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-ink">Recent Generation Jobs</h2>
            <Link to="/admin/create-event?tab=generate" className="text-xs font-semibold text-brand-ink hover:underline">
              New job
            </Link>
          </div>
          <div className="space-y-3">
            {state.generation_jobs.slice(0, 4).map((job) => {
              const ev = state.events.find((e) => e.id === job.event_id);
              return (
                <div
                  key={job.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/50 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <Cpu className="h-4 w-4 text-brand-ink" />
                      <span className="truncate">{ev?.name || 'Event'} ({job.total_count} challenges)</span>
                    </div>
                    <div className="text-xs text-ink-subtle mt-0.5">
                      Seed: {job.random_seed} • E:{job.easy_count} M:{job.medium_count} H:{job.hard_count}
                    </div>
                  </div>
                  <StatusBadge status={job.status} />
                </div>
              );
            })}
          </div>
        </div>

        {/* Instance Status Summary */}
        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-ink">Docker Instance Summary</h2>
            <Link
              to={state.events[0] ? `/admin/events/${state.events[0].id}?tab=instances` : '/admin/events'}
              className="text-xs font-semibold text-brand-ink hover:underline"
            >
              Inspect containers
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="rounded-xl border border-line bg-emerald-50/50 dark:bg-emerald-500/10 p-3.5">
              <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300">{runningInstances}</div>
              <div className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">Running Containers</div>
            </div>
            <div className="rounded-xl border border-line bg-surface-hover p-3.5">
              <div className="text-xl font-bold text-ink">{stoppedInstances}</div>
              <div className="text-xs text-ink-muted font-medium">Stopped / Expired</div>
            </div>
          </div>
          <div className="space-y-2">
            {state.challenge_instances.slice(0, 2).map((inst) => {
              const ch = state.challenges.find((c) => c.id === inst.challenge_id);
              return (
                <div
                  key={inst.id}
                  className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-xs"
                >
                  <span className="inline-flex items-center gap-2 font-medium text-ink">
                    <Container className="h-3.5 w-3.5 text-brand-ink" />
                    {inst.container_id} ({ch?.title})
                  </span>
                  <StatusBadge status={inst.status} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
