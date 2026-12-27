import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Calendar,
  Check,
  Code2,
  Container,
  Flag,
  Globe,
  Laptop,
  LayoutGrid,
  Lock,
  Search,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { EventBannerGraphic } from '../../components/EventBanner';
import { CategoryPill, StatusBadge, formatDateRange } from '../../components/ui';
import { useAutoCTF } from '../../store/AutoCTFContext';

export const HomePage: React.FC = () => {
  const { state, currentUser, selectPlanSimulated } = useAutoCTF();
  const navigate = useNavigate();

  const publicEvents = state.events.filter((e) => e.visibility === 'public').slice(0, 3);

  const categoryCards = [
    { slug: 'web', title: 'Web', desc: 'SQLi, IDOR, JWT & Uploads', icon: <Globe className="h-6 w-6 text-brand-ink" /> },
    { slug: 'crypto', title: 'Crypto', desc: 'Caesar, XOR & Substitution', icon: <Lock className="h-6 w-6 text-brand-ink" /> },
    { slug: 'forensics', title: 'Forensics', desc: 'Logs, EXIF & File Triage', icon: <Search className="h-6 w-6 text-brand-ink" /> },
    { slug: 'reverse', title: 'Reverse', desc: 'Binary & Logic Analysis', icon: <Code2 className="h-6 w-6 text-brand-ink" /> },
    { slug: 'misc', title: 'Misc', desc: 'Encoding, Logic & Hidden Data', icon: <LayoutGrid className="h-6 w-6 text-brand-ink" /> },
  ];

  const keyFeatures = [
    { icon: <Calendar className="h-5 w-5 text-brand-ink" />, title: 'Event Management', desc: 'Configure timelines, participation modes, rules, and publication lifecycle.' },
    { icon: <Sparkles className="h-5 w-5 text-brand-ink" />, title: 'AI Challenge Generation', desc: 'Template-driven randomization paired with LLM descriptions and ML difficulty checks.' },
    { icon: <Container className="h-5 w-5 text-brand-ink" />, title: 'Docker Hosting', desc: 'Isolated non-root Web containers with CPU/RAM caps and automatic TTL cleanup.' },
    { icon: <Flag className="h-5 w-5 text-brand-ink" />, title: 'Dynamic Flags', desc: 'Unique per-registration HMAC-verified flags injected at container runtime.' },
    { icon: <Trophy className="h-5 w-5 text-brand-ink" />, title: 'Teams & Leaderboard', desc: 'Team invites, size enforcement, rate-limited submissions, and live rankings.' },
    { icon: <Award className="h-5 w-5 text-brand-ink" />, title: 'PDF Certificates', desc: 'Customizable branding templates with instant verified PDF certificate downloads.' },
  ];

  const steps = [
    { num: '01', title: 'Create Event', desc: 'Set dates, categories, team limits, and scoring configuration.' },
    { num: '02', title: 'Generate Challenges', desc: 'Run controlled template randomization, ML difficulty checks, and review.' },
    { num: '03', title: 'Compete Securely', desc: 'Players launch isolated Docker instances or inspect artifacts and submit flags.' },
    { num: '04', title: 'Rank & Certify', desc: 'Live leaderboard updates automatically and organizers issue verified PDF certificates.' },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-surface to-canvas border-b border-line">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-brand-outline bg-brand-soft px-3.5 py-1 text-xs font-semibold text-brand-ink">
                <Sparkles className="h-3.5 w-3.5" />
                AI-Powered CTF Platform
              </span>
              <h1 className="mt-5 text-4xl sm:text-5xl font-bold tracking-tight text-ink leading-[1.15]">
                Create, Host and Compete in CTFs
              </h1>
              <p className="mt-4 max-w-xl text-base sm:text-lg text-ink-muted leading-relaxed">
                An intelligent platform to generate, deploy and manage multi-category CTF competitions with Docker isolation, dynamic flags and real-time scoring.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link to="/events" className="btn-primary px-6 py-3">
                  Explore Events <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => navigate(currentUser ? '/admin/create-event' : '/register')}
                  className="btn-secondary px-6 py-3"
                >
                  Host a CTF
                </button>
              </div>
            </div>

            {/* Clean Tech Illustration Panel matching reference image */}
            <div className="lg:col-span-5">
              <div className="relative rounded-2xl border border-line bg-surface p-6 shadow-elevated">
                <div className="rounded-xl bg-canvas border border-line p-6 flex flex-col items-center justify-center relative">
                  <div className="flex items-center justify-between w-full mb-4">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-surface px-2.5 py-1 text-xs font-medium text-brand-ink border border-line">
                      <Code2 className="h-3.5 w-3.5" /> &lt;/&gt; CTF Engine
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                      Docker Isolated
                    </span>
                  </div>
                  <div className="relative flex h-44 w-full items-center justify-center rounded-xl bg-gradient-to-br from-[#EEF0FA] to-[#E2E6F8] dark:from-[#1B2340] dark:to-[#262050] border border-line-strong">
                    <Laptop className="h-28 w-28 text-brand-ink/30" strokeWidth={1.3} />
                    <div className="absolute flex h-16 w-16 items-center justify-center rounded-2xl bg-brand text-white shadow-md">
                      <Shield className="h-8 w-8" />
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 w-full text-center text-xs">
                    <div className="rounded-lg bg-surface border border-line py-2 px-2">
                      <div className="font-bold text-ink">5</div>
                      <div className="text-ink-muted">Categories</div>
                    </div>
                    <div className="rounded-lg bg-surface border border-line py-2 px-2">
                      <div className="font-bold text-ink">HMAC</div>
                      <div className="text-ink-muted">Dynamic Flags</div>
                    </div>
                    <div className="rounded-lg bg-surface border border-line py-2 px-2">
                      <div className="font-bold text-ink">PDF</div>
                      <div className="text-ink-muted">Certificates</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Five Supported Categories Strip */}
          <div className="mt-12 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {categoryCards.map((c) => (
              <Link
                key={c.slug}
                to={`/events?category=${c.slug}`}
                className="card-surface p-5 flex flex-col items-center text-center transition-all hover:border-brand/50 hover:shadow-elevated"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft">
                  {c.icon}
                </div>
                <div className="mt-3 text-sm font-semibold text-ink">{c.title}</div>
                <div className="mt-1 text-xs text-ink-muted">{c.desc}</div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Events */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-ink">Featured Competitions</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Live and upcoming college CTF events powered by AutoCTF.
            </p>
          </div>
          <Link to="/events" className="text-sm font-semibold text-brand-ink hover:underline inline-flex items-center gap-1">
            View all events <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          {publicEvents.map((ev) => {
            const regCount = state.event_registrations.filter((r) => r.event_id === ev.id).length;
            return (
              <div key={ev.id} className="card-surface overflow-hidden flex flex-col">
                <EventBannerGraphic theme={ev.banner_theme} className="h-36 w-full" />
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-lg font-semibold text-ink">{ev.name}</h3>
                    <StatusBadge status={ev.status} />
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">by {ev.organizer_name}</p>
                  <p className="mt-2.5 text-sm text-ink-muted line-clamp-2">{ev.short_description}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {ev.categories.map((cat) => (
                      <CategoryPill key={cat} category={cat} />
                    ))}
                  </div>
                  <div className="mt-4 pt-4 border-t border-line flex items-center justify-between text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" /> {regCount} / {ev.max_participants}
                    </span>
                    <span className="truncate max-w-[170px]">{formatDateRange(ev.start_at, ev.end_at)}</span>
                  </div>
                  <Link to={`/events/${ev.slug}`} className="btn-primary mt-4 w-full">
                    View Details <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Key Platform Features */}
      <section className="bg-surface border-y border-line">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-ink">Key Platform Features</h2>
            <p className="mt-2 text-sm text-ink-muted">
              Designed for reliable campus deployments, isolated challenge execution, and fair dynamic scoring.
            </p>
          </div>
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {keyFeatures.map((f) => (
              <div key={f.title} className="rounded-xl border border-line bg-canvas/50 p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft">
                  {f.icon}
                </div>
                <h3 className="mt-3.5 text-base font-semibold text-ink">{f.title}</h3>
                <p className="mt-1.5 text-sm text-ink-muted leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How AutoCTF Works */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl font-bold text-ink">How AutoCTF Works</h2>
          <p className="mt-2 text-sm text-ink-muted">
            From template-based challenge generation to automated certificate issuance in four clean steps.
          </p>
        </div>
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {steps.map((s) => (
            <div key={s.num} className="card-surface p-5">
              <span className="text-xs font-bold text-brand-ink bg-brand-soft px-2.5 py-1 rounded-md">
                Step {s.num}
              </span>
              <h3 className="mt-3 text-base font-semibold text-ink">{s.title}</h3>
              <p className="mt-1.5 text-sm text-ink-muted">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing Preview */}
      <section className="bg-surface border-t border-line">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto">
            <h2 className="text-2xl font-bold text-ink">Simple Plans for Colleges & Clubs</h2>
            <p className="mt-2 text-sm text-ink-muted">
              Start free or upgrade for AI-assisted generation, isolated Docker hosting, and campus LAN support.
            </p>
          </div>
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {state.pricing_plans
              .filter((p) => p.is_available)
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((plan) => (
                <div
                  key={plan.id}
                  className={`rounded-2xl p-6 flex flex-col justify-between bg-surface ${
                    plan.is_highlighted
                      ? 'border-2 border-brand shadow-elevated'
                      : 'border border-line shadow-card'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-ink">{plan.name}</h3>
                      {plan.is_highlighted && (
                        <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-ink">
                          Recommended
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex items-baseline gap-1.5">
                      <span className="text-3xl font-bold text-ink">{plan.price_display}</span>
                      <span className="text-xs text-ink-muted">/ {plan.billing_type}</span>
                    </div>
                    <ul className="mt-5 space-y-2.5 text-sm text-ink-muted">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check className="h-4 w-4 shrink-0 text-brand-ink mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="mt-6">
                    {plan.code === 'COLLEGE' ? (
                      <Link to="/contact" className="btn-secondary w-full">
                        Contact Us
                      </Link>
                    ) : plan.is_highlighted ? (
                      <button
                        type="button"
                        onClick={() => selectPlanSimulated(plan.name)}
                        className="btn-primary w-full"
                      >
                        Choose {plan.name}
                      </button>
                    ) : (
                      <Link to="/register" className="btn-secondary w-full">
                        Get Started
                      </Link>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      </section>
    </div>
  );
};
