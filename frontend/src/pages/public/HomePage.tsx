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
    { slug: 'web', title: 'Web', desc: 'SQLi, IDOR, JWT & Uploads', icon: <Globe className="h-6 w-6 text-[#6554C0]" /> },
    { slug: 'crypto', title: 'Crypto', desc: 'Caesar, XOR & Substitution', icon: <Lock className="h-6 w-6 text-[#6554C0]" /> },
    { slug: 'forensics', title: 'Forensics', desc: 'Logs, EXIF & File Triage', icon: <Search className="h-6 w-6 text-[#6554C0]" /> },
    { slug: 'reverse', title: 'Reverse', desc: 'Binary & Logic Analysis', icon: <Code2 className="h-6 w-6 text-[#6554C0]" /> },
    { slug: 'misc', title: 'Misc', desc: 'Encoding, Logic & Hidden Data', icon: <LayoutGrid className="h-6 w-6 text-[#6554C0]" /> },
  ];

  const keyFeatures = [
    { icon: <Calendar className="h-5 w-5 text-[#6554C0]" />, title: 'Event Management', desc: 'Configure timelines, participation modes, rules, and publication lifecycle.' },
    { icon: <Sparkles className="h-5 w-5 text-[#6554C0]" />, title: 'AI Challenge Generation', desc: 'Template-driven randomization paired with LLM descriptions and ML difficulty checks.' },
    { icon: <Container className="h-5 w-5 text-[#6554C0]" />, title: 'Docker Hosting', desc: 'Isolated non-root Web containers with CPU/RAM caps and automatic TTL cleanup.' },
    { icon: <Flag className="h-5 w-5 text-[#6554C0]" />, title: 'Dynamic Flags', desc: 'Unique per-registration HMAC-verified flags injected at container runtime.' },
    { icon: <Trophy className="h-5 w-5 text-[#6554C0]" />, title: 'Teams & Leaderboard', desc: 'Team invites, size enforcement, rate-limited submissions, and live rankings.' },
    { icon: <Award className="h-5 w-5 text-[#6554C0]" />, title: 'PDF Certificates', desc: 'Customizable branding templates with instant verified PDF certificate downloads.' },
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
      <section className="bg-gradient-to-b from-white to-[#F4F6FA] border-b border-[#E5E9F2]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#D9D4F5] bg-[#F0EEFC] px-3.5 py-1 text-xs font-semibold text-[#6554C0]">
                <Sparkles className="h-3.5 w-3.5" />
                AI-Powered CTF Platform
              </span>
              <h1 className="mt-5 text-4xl sm:text-5xl font-bold tracking-tight text-[#25334A] leading-[1.15]">
                Create, Host and Compete in CTFs
              </h1>
              <p className="mt-4 max-w-xl text-base sm:text-lg text-[#5D6B82] leading-relaxed">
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
              <div className="relative rounded-2xl border border-[#E5E9F2] bg-white p-6 shadow-elevated">
                <div className="rounded-xl bg-[#F4F6FA] border border-[#E5E9F2] p-6 flex flex-col items-center justify-center relative">
                  <div className="flex items-center justify-between w-full mb-4">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-xs font-medium text-[#6554C0] border border-[#E5E9F2]">
                      <Code2 className="h-3.5 w-3.5" /> &lt;/&gt; CTF Engine
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 border border-emerald-200">
                      Docker Isolated
                    </span>
                  </div>
                  <div className="relative flex h-44 w-full items-center justify-center rounded-xl bg-gradient-to-br from-[#EEF0FA] to-[#E2E6F8] border border-[#D8DFEB]">
                    <Laptop className="h-28 w-28 text-[#6554C0]/30" strokeWidth={1.3} />
                    <div className="absolute flex h-16 w-16 items-center justify-center rounded-2xl bg-[#6554C0] text-white shadow-md">
                      <Shield className="h-8 w-8" />
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 w-full text-center text-xs">
                    <div className="rounded-lg bg-white border border-[#E5E9F2] py-2 px-2">
                      <div className="font-bold text-[#25334A]">5</div>
                      <div className="text-[#5D6B82]">Categories</div>
                    </div>
                    <div className="rounded-lg bg-white border border-[#E5E9F2] py-2 px-2">
                      <div className="font-bold text-[#25334A]">HMAC</div>
                      <div className="text-[#5D6B82]">Dynamic Flags</div>
                    </div>
                    <div className="rounded-lg bg-white border border-[#E5E9F2] py-2 px-2">
                      <div className="font-bold text-[#25334A]">PDF</div>
                      <div className="text-[#5D6B82]">Certificates</div>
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
                className="card-surface p-5 flex flex-col items-center text-center transition-all hover:border-[#6554C0]/50 hover:shadow-elevated"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F0EEFC]">
                  {c.icon}
                </div>
                <div className="mt-3 text-sm font-semibold text-[#25334A]">{c.title}</div>
                <div className="mt-1 text-xs text-[#5D6B82]">{c.desc}</div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Events */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#25334A]">Featured Competitions</h2>
            <p className="mt-1 text-sm text-[#5D6B82]">
              Live and upcoming college CTF events powered by AutoCTF.
            </p>
          </div>
          <Link to="/events" className="text-sm font-semibold text-[#6554C0] hover:underline inline-flex items-center gap-1">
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
                    <h3 className="text-lg font-semibold text-[#25334A]">{ev.name}</h3>
                    <StatusBadge status={ev.status} />
                  </div>
                  <p className="mt-1 text-xs text-[#5D6B82]">by {ev.organizer_name}</p>
                  <p className="mt-2.5 text-sm text-[#5D6B82] line-clamp-2">{ev.short_description}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {ev.categories.map((cat) => (
                      <CategoryPill key={cat} category={cat} />
                    ))}
                  </div>
                  <div className="mt-4 pt-4 border-t border-[#E5E9F2] flex items-center justify-between text-xs text-[#5D6B82]">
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
      <section className="bg-white border-y border-[#E5E9F2]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-[#25334A]">Key Platform Features</h2>
            <p className="mt-2 text-sm text-[#5D6B82]">
              Designed for reliable campus deployments, isolated challenge execution, and fair dynamic scoring.
            </p>
          </div>
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {keyFeatures.map((f) => (
              <div key={f.title} className="rounded-xl border border-[#E5E9F2] bg-[#F4F6FA]/50 p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F0EEFC]">
                  {f.icon}
                </div>
                <h3 className="mt-3.5 text-base font-semibold text-[#25334A]">{f.title}</h3>
                <p className="mt-1.5 text-sm text-[#5D6B82] leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How AutoCTF Works */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl font-bold text-[#25334A]">How AutoCTF Works</h2>
          <p className="mt-2 text-sm text-[#5D6B82]">
            From template-based challenge generation to automated certificate issuance in four clean steps.
          </p>
        </div>
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {steps.map((s) => (
            <div key={s.num} className="card-surface p-5">
              <span className="text-xs font-bold text-[#6554C0] bg-[#F0EEFC] px-2.5 py-1 rounded-md">
                Step {s.num}
              </span>
              <h3 className="mt-3 text-base font-semibold text-[#25334A]">{s.title}</h3>
              <p className="mt-1.5 text-sm text-[#5D6B82]">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing Preview */}
      <section className="bg-white border-t border-[#E5E9F2]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto">
            <h2 className="text-2xl font-bold text-[#25334A]">Simple Plans for Colleges & Clubs</h2>
            <p className="mt-2 text-sm text-[#5D6B82]">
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
                  className={`rounded-2xl p-6 flex flex-col justify-between bg-white ${
                    plan.is_highlighted
                      ? 'border-2 border-[#6554C0] shadow-elevated'
                      : 'border border-[#E5E9F2] shadow-card'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-[#25334A]">{plan.name}</h3>
                      {plan.is_highlighted && (
                        <span className="rounded-full bg-[#F0EEFC] px-2.5 py-0.5 text-xs font-semibold text-[#6554C0]">
                          Recommended
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex items-baseline gap-1.5">
                      <span className="text-3xl font-bold text-[#25334A]">{plan.price_display}</span>
                      <span className="text-xs text-[#5D6B82]">/ {plan.billing_type}</span>
                    </div>
                    <ul className="mt-5 space-y-2.5 text-sm text-[#5D6B82]">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#6554C0] mt-0.5" />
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
