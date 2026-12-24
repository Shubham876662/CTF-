import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Edit2, Pause, Play, PlusCircle, Square, X, XCircle } from 'lucide-react';
import { CategoryPill, StatusBadge, formatDateRange } from '../../components/ui';
import { useAutoCTF } from '../../store/AutoCTFContext';
import { CategorySlug, EventRecord, EventStatus, ParticipationType, VisibilityType } from '../../types/database';

export const AdminEventsPage: React.FC = () => {
  const { state, transitionEventStatus, updateEvent } = useAutoCTF();
  const [editing, setEditing] = useState<EventRecord | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#25334A]">My Events</h1>
          <p className="mt-1 text-sm text-[#5D6B82]">
            Publish, pause, resume, end or edit your CTF competitions.
          </p>
        </div>
        <Link to="/admin/create-event" className="btn-primary">
          <PlusCircle className="h-4 w-4" /> Create Event
        </Link>
      </div>

      <div className="space-y-4">
        {state.events.map((ev) => {
          const regs = state.event_registrations.filter((r) => r.event_id === ev.id).length;
          return (
            <div key={ev.id} className="card-surface p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-lg font-bold text-[#25334A]">{ev.name}</h2>
                  <StatusBadge status={ev.status} />
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-[#5D6B82] capitalize">
                    {ev.visibility}
                  </span>
                </div>
                <p className="text-sm text-[#5D6B82]">{ev.short_description}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {ev.categories.map((cat) => (
                    <CategoryPill key={cat} category={cat} />
                  ))}
                  <span className="text-xs text-[#8A94A6] ml-1">
                    {formatDateRange(ev.start_at, ev.end_at)} • {regs}/{ev.max_participants} registered
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  to={`/admin/events/${ev.id}`}
                  className="btn-primary px-3 py-1.5 text-xs"
                >
                  Open Event Console <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setEditing(ev)}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  <Edit2 className="h-3.5 w-3.5" /> Edit
                </button>
                {(ev.status === 'draft' || ev.status === 'upcoming') && (
                  <button
                    type="button"
                    onClick={() => transitionEventStatus(ev.id, 'live')}
                    className="btn-primary px-3 py-1.5 text-xs"
                  >
                    <Play className="h-3.5 w-3.5" /> Publish Live
                  </button>
                )}
                {ev.status === 'live' && (
                  <button
                    type="button"
                    onClick={() => transitionEventStatus(ev.id, 'paused')}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Pause className="h-3.5 w-3.5" /> Pause
                  </button>
                )}
                {ev.status === 'paused' && (
                  <button
                    type="button"
                    onClick={() => transitionEventStatus(ev.id, 'live')}
                    className="btn-primary px-3 py-1.5 text-xs"
                  >
                    <Play className="h-3.5 w-3.5" /> Resume
                  </button>
                )}
                {(ev.status === 'live' || ev.status === 'paused') && (
                  <button
                    type="button"
                    onClick={() => transitionEventStatus(ev.id, 'completed')}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Square className="h-3.5 w-3.5" /> End
                  </button>
                )}
                {ev.status !== 'cancelled' && ev.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => transitionEventStatus(ev.id, 'cancelled')}
                    className="btn-secondary px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Cancel
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="card-surface w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#25334A]">Edit Event</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#25334A] mb-1">Event Name</label>
                <input
                  className="input-field"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#25334A] mb-1">Short Description</label>
                <input
                  className="input-field"
                  value={editing.short_description}
                  onChange={(e) => setEditing({ ...editing, short_description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#25334A] mb-1">Max Participants</label>
                  <input
                    type="number"
                    className="input-field"
                    value={editing.max_participants}
                    onChange={(e) => setEditing({ ...editing, max_participants: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#25334A] mb-1">Visibility</label>
                  <select
                    className="input-field"
                    value={editing.visibility}
                    onChange={(e) => setEditing({ ...editing, visibility: e.target.value as VisibilityType })}
                  >
                    <option value="public">Public</option>
                    <option value="private">Private</option>
                    <option value="unlisted">Unlisted</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  updateEvent(editing.id, editing);
                  setEditing(null);
                }}
                className="btn-primary"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminCreateEventPage: React.FC = () => {
  const { createEvent, state } = useAutoCTF();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [shortDesc, setShortDesc] = useState('');
  const [fullDesc, setFullDesc] = useState('');
  const [bannerTheme, setBannerTheme] = useState<'cyber' | 'web' | 'forensics' | 'crypto'>('cyber');
  const [startAt, setStartAt] = useState('2026-12-20T10:00');
  const [endAt, setEndAt] = useState('2026-12-21T18:00');
  const [regDeadline, setRegDeadline] = useState('2026-12-19T23:59');
  const [categories, setCategories] = useState<CategorySlug[]>(['web', 'crypto', 'forensics']);
  const [participationType, setParticipationType] = useState<ParticipationType>('both');
  const [minTeam, setMinTeam] = useState(1);
  const [maxTeam, setMaxTeam] = useState(4);
  const [maxParticipants, setMaxParticipants] = useState(300);
  const [rules, setRules] = useState('1. Do not attack platform infrastructure.\n2. Do not share dynamic flags.');
  const [prizes, setPrizes] = useState('Top 3 teams receive merit certificates and goodies.');
  const [easyPts, setEasyPts] = useState(100);
  const [medPts, setMedPts] = useState(250);
  const [hardPts, setHardPts] = useState(500);
  const [visibility, setVisibility] = useState<VisibilityType>('public');
  const [status, setStatus] = useState<EventStatus>('upcoming');

  const toggleCat = (slugItem: CategorySlug) => {
    setCategories((prev) =>
      prev.includes(slugItem) ? prev.filter((c) => c !== slugItem) : [...prev, slugItem]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const computedSlug =
      slug.trim() ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    createEvent({
      name: name.trim(),
      slug: computedSlug,
      short_description: shortDesc.trim(),
      full_description: fullDesc.trim(),
      banner_theme: bannerTheme,
      start_at: new Date(startAt).toISOString(),
      end_at: new Date(endAt).toISOString(),
      registration_deadline: new Date(regDeadline).toISOString(),
      categories: categories.length > 0 ? categories : ['web'],
      participation_type: participationType,
      min_team_size: minTeam,
      max_team_size: maxTeam,
      max_participants: maxParticipants,
      rules,
      prizes,
      points_config: { easy: easyPts, medium: medPts, hard: hardPts },
      visibility,
      status,
    });
    navigate('/admin/events');
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">Create Event</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">
          Configure competition metadata, team rules, scoring tiers, and visibility.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card-surface p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Event Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slug) {
                  setSlug(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/(^-|-$)/g, '')
                  );
                }
              }}
              placeholder="Winter Campus CTF 2026"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Event Slug *</label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="winter-campus-ctf-2026"
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#25334A] mb-1.5">Short Description *</label>
          <input
            type="text"
            required
            value={shortDesc}
            onChange={(e) => setShortDesc(e.target.value)}
            placeholder="One-line summary shown on event discovery cards"
            className="input-field"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[#25334A] mb-1.5">Full Description *</label>
          <textarea
            rows={4}
            required
            value={fullDesc}
            onChange={(e) => setFullDesc(e.target.value)}
            placeholder="Detailed competition overview, target audience, and format..."
            className="input-field"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Start Date &amp; Time *</label>
            <input type="datetime-local" required value={startAt} onChange={(e) => setStartAt(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">End Date &amp; Time *</label>
            <input type="datetime-local" required value={endAt} onChange={(e) => setEndAt(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Registration Deadline *</label>
            <input type="datetime-local" required value={regDeadline} onChange={(e) => setRegDeadline(e.target.value)} className="input-field" />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#25334A] mb-2">Categories</label>
          <div className="flex flex-wrap gap-2.5">
            {state.categories.map((cat) => {
              const active = categories.includes(cat.slug);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCat(cat.slug)}
                  className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'border-[#6554C0] bg-[#F0EEFC] text-[#6554C0]'
                      : 'border-[#D8DFEB] bg-white text-[#5D6B82]'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Participation</label>
            <select
              value={participationType}
              onChange={(e) => setParticipationType(e.target.value as ParticipationType)}
              className="input-field"
            >
              <option value="both">Individual &amp; Team</option>
              <option value="team">Team Only</option>
              <option value="individual">Individual Only</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Min Team Size</label>
            <input type="number" min={1} value={minTeam} onChange={(e) => setMinTeam(Number(e.target.value))} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Max Team Size</label>
            <input type="number" min={1} value={maxTeam} onChange={(e) => setMaxTeam(Number(e.target.value))} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Max Participants</label>
            <input type="number" min={10} value={maxParticipants} onChange={(e) => setMaxParticipants(Number(e.target.value))} className="input-field" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Easy Points</label>
            <input type="number" value={easyPts} onChange={(e) => setEasyPts(Number(e.target.value))} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Medium Points</label>
            <input type="number" value={medPts} onChange={(e) => setMedPts(Number(e.target.value))} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Hard Points</label>
            <input type="number" value={hardPts} onChange={(e) => setHardPts(Number(e.target.value))} className="input-field" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Banner Theme</label>
            <select
              value={bannerTheme}
              onChange={(e) => setBannerTheme(e.target.value as 'cyber' | 'web' | 'forensics' | 'crypto')}
              className="input-field"
            >
              <option value="cyber">Cyber Arena</option>
              <option value="web">Web Security</option>
              <option value="forensics">Forensics</option>
              <option value="crypto">Cryptography</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Visibility</label>
            <select value={visibility} onChange={(e) => setVisibility(e.target.value as VisibilityType)} className="input-field">
              <option value="public">Public</option>
              <option value="private">Private</option>
              <option value="unlisted">Unlisted</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Initial Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as EventStatus)} className="input-field">
              <option value="draft">Draft</option>
              <option value="upcoming">Upcoming</option>
              <option value="live">Live</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Event Rules</label>
            <textarea rows={3} value={rules} onChange={(e) => setRules(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Prizes (Optional)</label>
            <textarea rows={3} value={prizes} onChange={(e) => setPrizes(e.target.value)} className="input-field" />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={() => navigate('/admin/events')} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" className="btn-primary">
            Create Event
          </button>
        </div>
      </form>
    </div>
  );
};
