import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Shield,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { EventBannerGraphic } from '../../components/EventBanner';
import { CategoryPill, StatusBadge, formatDateShort } from '../../components/ui';
import { useAutoCTF } from '../../store/AutoCTFContext';

export const EventDetailsPage: React.FC = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { state, currentUser, registerForEvent } = useAutoCTF();
  const [activeTab, setActiveTab] = useState<'overview' | 'rules' | 'categories' | 'prizes'>('overview');
  const [modalOpen, setModalOpen] = useState(false);
  const [regMode, setRegMode] = useState<'individual' | 'team'>('team');
  const [teamName, setTeamName] = useState('');
  const [formError, setFormError] = useState('');

  const event = state.events.find((e) => e.slug === slug || e.id === slug);

  if (!event) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <div className="card-surface p-10">
          <h1 className="text-xl font-bold text-[#25334A]">Event not found</h1>
          <p className="mt-2 text-sm text-[#5D6B82]">The requested competition could not be found.</p>
          <Link to="/events" className="btn-primary mt-5">
            Back to Events
          </Link>
        </div>
      </div>
    );
  }

  const regCount = state.event_registrations.filter((r) => r.event_id === event.id).length;
  const userReg = currentUser
    ? state.event_registrations.find((r) => r.event_id === event.id && r.user_id === currentUser.id)
    : undefined;

  const participationLabel =
    event.participation_type === 'both'
      ? `Individual & Team (${event.min_team_size}-${event.max_team_size})`
      : event.participation_type === 'team'
      ? `Team (${event.min_team_size}-${event.max_team_size} members)`
      : 'Individual Only';

  const handleOpenRegistration = () => {
    if (!currentUser) {
      navigate('/login');
      return;
    }
    setRegMode(event.participation_type === 'individual' ? 'individual' : 'team');
    setFormError('');
    setModalOpen(true);
  };

  const [registering, setRegistering] = useState(false);

  const handleConfirmRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setRegistering(true);
    try {
      const res = await registerForEvent(event.id, regMode, teamName);
      if (!res.ok) {
        setFormError(res.error || 'Registration failed');
        return;
      }
      setModalOpen(false);
    } finally {
      setRegistering(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/events"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5D6B82] hover:text-[#25334A]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Events
      </Link>

      <div className="card-surface mt-4 overflow-hidden">
        <EventBannerGraphic theme={event.banner_theme} className="h-48 sm:h-60 w-full" />

        <div className="p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl sm:text-3xl font-bold text-[#25334A]">{event.name}</h1>
                <StatusBadge status={event.status} />
              </div>
              <p className="mt-1.5 text-sm text-[#5D6B82]">
                Organized by <span className="font-semibold text-[#25334A]">{event.organizer_name}</span>
              </p>
            </div>

            {userReg ? (
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-sm font-medium text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" /> Registered
                </span>
                <Link to={`/player/events/${event.id}`} className="btn-primary">
                  Open Event Workspace
                </Link>
              </div>
            ) : (
              <button
                type="button"
                disabled={event.status === 'completed' || event.status === 'cancelled'}
                onClick={handleOpenRegistration}
                className="btn-primary px-6 py-3"
              >
                {event.status === 'completed' ? 'Event Ended' : 'Register for Event'}
              </button>
            )}
          </div>

          {/* 4 Info Boxes matching reference layout */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-xl border border-[#E5E9F2] bg-[#F4F6FA]/60 p-3.5 flex items-center gap-3">
              <Calendar className="h-5 w-5 text-[#6554C0] shrink-0" />
              <div>
                <div className="text-xs text-[#8A94A6]">Start</div>
                <div className="text-sm font-semibold text-[#25334A]">{formatDateShort(event.start_at)}</div>
              </div>
            </div>
            <div className="rounded-xl border border-[#E5E9F2] bg-[#F4F6FA]/60 p-3.5 flex items-center gap-3">
              <Clock className="h-5 w-5 text-[#6554C0] shrink-0" />
              <div>
                <div className="text-xs text-[#8A94A6]">End</div>
                <div className="text-sm font-semibold text-[#25334A]">{formatDateShort(event.end_at)}</div>
              </div>
            </div>
            <div className="rounded-xl border border-[#E5E9F2] bg-[#F4F6FA]/60 p-3.5 flex items-center gap-3">
              <Users className="h-5 w-5 text-[#6554C0] shrink-0" />
              <div>
                <div className="text-xs text-[#8A94A6]">Registered</div>
                <div className="text-sm font-semibold text-[#25334A]">
                  {regCount} / {event.max_participants}
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-[#E5E9F2] bg-[#F4F6FA]/60 p-3.5 flex items-center gap-3">
              <Trophy className="h-5 w-5 text-[#6554C0] shrink-0" />
              <div>
                <div className="text-xs text-[#8A94A6]">Participation</div>
                <div className="text-sm font-semibold text-[#25334A]">{participationLabel}</div>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-7 border-b border-[#E5E9F2] flex flex-wrap gap-6">
            {(
              [
                { id: 'overview', label: 'Overview' },
                { id: 'rules', label: 'Rules' },
                { id: 'categories', label: 'Categories' },
                { id: 'prizes', label: 'Prizes' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3 text-sm font-semibold transition-colors ${
                  activeTab === tab.id
                    ? 'border-b-2 border-[#6554C0] text-[#6554C0]'
                    : 'text-[#5D6B82] hover:text-[#25334A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              {activeTab === 'overview' && (
                <div>
                  <h2 className="text-lg font-bold text-[#25334A]">About the Event</h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#5D6B82] whitespace-pre-line">
                    {event.full_description}
                  </p>
                  <div className="mt-5 rounded-xl border border-[#E5E9F2] bg-[#F4F6FA]/70 p-4 text-sm text-[#5D6B82]">
                    <span className="font-semibold text-[#25334A]">Registration Deadline: </span>
                    {formatDateShort(event.registration_deadline)}
                  </div>
                </div>
              )}

              {activeTab === 'rules' && (
                <div>
                  <h2 className="text-lg font-bold text-[#25334A]">Competition Rules</h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#5D6B82] whitespace-pre-line">
                    {event.rules}
                  </p>
                </div>
              )}

              {activeTab === 'categories' && (
                <div>
                  <h2 className="text-lg font-bold text-[#25334A]">Included Categories</h2>
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {event.categories.map((slugItem) => {
                      const cat = state.categories.find((c) => c.slug === slugItem);
                      return (
                        <div key={slugItem} className="rounded-xl border border-[#E5E9F2] p-4">
                          <CategoryPill category={slugItem} />
                          <p className="mt-2 text-xs text-[#5D6B82]">{cat?.description}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeTab === 'prizes' && (
                <div>
                  <h2 className="text-lg font-bold text-[#25334A]">Prizes & Recognition</h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#5D6B82] whitespace-pre-line">
                    {event.prizes || 'Verified digital certificates are issued to eligible participants.'}
                  </p>
                </div>
              )}
            </div>

            {/* Right Sidebar Info Card */}
            <div className="rounded-xl border border-[#E5E9F2] bg-[#F4F6FA]/60 p-5 h-fit space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#25334A]">Categories</h3>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {event.categories.map((cat) => (
                    <CategoryPill key={cat} category={cat} />
                  ))}
                </div>
              </div>
              <div className="border-t border-[#E5E9F2] pt-4 text-xs text-[#5D6B82] space-y-2">
                <div className="flex items-center justify-between">
                  <span>Easy Challenge</span>
                  <span className="font-semibold text-[#25334A]">{event.points_config.easy} pts</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Medium Challenge</span>
                  <span className="font-semibold text-[#25334A]">{event.points_config.medium} pts</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Hard Challenge</span>
                  <span className="font-semibold text-[#25334A]">{event.points_config.hard} pts</span>
                </div>
              </div>
              <div className="border-t border-[#E5E9F2] pt-3 flex items-center gap-2 text-xs text-[#5D6B82]">
                <Shield className="h-4 w-4 text-[#6554C0] shrink-0" />
                <span>Dynamic per-registration flags enabled</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Registration Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="card-surface w-full max-w-md p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#25334A]">Register for {event.name}</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleConfirmRegister} className="mt-4 space-y-4">
              {event.participation_type === 'both' && (
                <div>
                  <label className="block text-sm font-medium text-[#25334A] mb-1.5">
                    Participation Mode
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(['team', 'individual'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setRegMode(m)}
                        className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize ${
                          regMode === m
                            ? 'border-[#6554C0] bg-[#F0EEFC] text-[#6554C0]'
                            : 'border-[#D8DFEB] bg-white text-[#5D6B82]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {regMode === 'team' && (
                <div>
                  <label className="block text-sm font-medium text-[#25334A] mb-1.5">
                    New Team Name
                  </label>
                  <input
                    type="text"
                    required
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="e.g. Cyber Hawks"
                    className="input-field"
                  />
                  <p className="mt-1 text-xs text-[#8A94A6]">
                    Want to join an existing team instead? Register individually first or enter an invite code in Player &rarr; My Team.
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={registering}>
                  {registering ? 'Confirming…' : 'Confirm Registration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
