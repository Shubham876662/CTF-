import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Calendar, Search, Users } from 'lucide-react';
import { EventBannerGraphic } from '../../components/EventBanner';
import { CategoryPill, StatusBadge, formatDateRange } from '../../components/ui';
import { useAutoCTF } from '../../store/AutoCTFContext';
import { CategorySlug } from '../../types/database';

export const EventsPage: React.FC = () => {
  const { state } = useAutoCTF();
  const [searchParams] = useSearchParams();
  const initialCat = (searchParams.get('category') as CategorySlug | null) || 'all';

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'live' | 'upcoming' | 'past'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CategorySlug>(initialCat);

  const filteredEvents = useMemo(() => {
    return state.events.filter((ev) => {
      if (ev.visibility !== 'public') return false;
      const matchesQuery =
        !query.trim() ||
        ev.name.toLowerCase().includes(query.toLowerCase()) ||
        ev.short_description.toLowerCase().includes(query.toLowerCase()) ||
        ev.organizer_name.toLowerCase().includes(query.toLowerCase());

      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'live'
          ? ev.status === 'live'
          : statusFilter === 'upcoming'
          ? ev.status === 'upcoming'
          : ev.status === 'completed' || ev.status === 'cancelled';

      const matchesCategory =
        categoryFilter === 'all' ? true : ev.categories.includes(categoryFilter);

      return matchesQuery && matchesStatus && matchesCategory;
    });
  }, [state.events, query, statusFilter, categoryFilter]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-bold text-[#25334A]">Explore CTF Events</h1>
        <p className="mt-1.5 text-sm text-[#5D6B82]">
          Discover live, upcoming and past competitions across all five security categories.
        </p>
      </div>

      {/* Search & Filters Bar */}
      <div className="mt-6 space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8A94A6]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events by title, organizer or topic..."
            className="input-field pl-10 py-2.5 bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'live', label: 'Live' },
                { id: 'upcoming', label: 'Upcoming' },
                { id: 'past', label: 'Past' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-[#6554C0] text-white shadow-sm'
                    : 'bg-white border border-[#E5E9F2] text-[#5D6B82] hover:text-[#25334A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | CategorySlug)}
            className="input-field w-full sm:w-48 bg-white"
          >
            <option value="all">All Categories</option>
            {state.categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Horizontal Event Cards matching reference layout */}
      <div className="mt-6 space-y-4">
        {filteredEvents.length === 0 ? (
          <div className="card-surface p-10 text-center">
            <p className="text-base font-semibold text-[#25334A]">No events match your filters</p>
            <p className="mt-1 text-sm text-[#5D6B82]">Try clearing your search query or switching filters.</p>
          </div>
        ) : (
          filteredEvents.map((ev) => {
            const regCount = state.event_registrations.filter((r) => r.event_id === ev.id).length;
            return (
              <div
                key={ev.id}
                className="card-surface p-4 sm:p-5 flex flex-col md:flex-row items-stretch md:items-center gap-5 transition-shadow hover:shadow-elevated"
              >
                <EventBannerGraphic
                  theme={ev.banner_theme}
                  compact
                  className="h-36 md:h-32 w-full md:w-52 shrink-0 rounded-xl"
                />

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-bold text-[#25334A]">{ev.name}</h2>
                    <StatusBadge status={ev.status} />
                  </div>
                  <p className="mt-1 text-sm text-[#5D6B82]">{ev.short_description}</p>
                  <p className="mt-1 text-xs text-[#8A94A6]">Organized by {ev.organizer_name}</p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {ev.categories.map((cat) => (
                      <CategoryPill key={cat} category={cat} />
                    ))}
                  </div>

                  <div className="mt-3 flex items-center gap-2 text-xs text-[#5D6B82]">
                    <Calendar className="h-3.5 w-3.5 text-[#8A94A6]" />
                    <span>{formatDateRange(ev.start_at, ev.end_at)}</span>
                  </div>
                </div>

                <div className="flex md:flex-col items-center md:items-end justify-between gap-3 shrink-0 md:border-l md:border-[#E5E9F2] md:pl-5">
                  <div className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5D6B82]">
                    <Users className="h-4 w-4 text-[#8A94A6]" />
                    <span>
                      {regCount} / {ev.max_participants}
                    </span>
                  </div>
                  <Link to={`/events/${ev.slug}`} className="btn-primary whitespace-nowrap">
                    View Details <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
