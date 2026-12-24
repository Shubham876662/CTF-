import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Info,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useAutoCTF } from '../../store/AutoCTFContext';
import {
  CategorySlug,
  EventStatus,
  ParticipationType,
  VisibilityType,
} from '../../types/database';

const PIPELINE_STEPS = [
  { step: 1, label: 'Select Templates' },
  { step: 2, label: 'Randomize Parameters' },
  { step: 3, label: 'Generate Content & Artifacts' },
  { step: 4, label: 'Predict Difficulty (ML)' },
  { step: 5, label: 'Automated Quality Checks' },
  { step: 6, label: 'Ready for Admin Review' },
];

export const AdminEventAndGeneratorPage: React.FC = () => {
  const { state, backendConnected, backendTemplates, createEvent, startGenerationJob } = useAutoCTF();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab') === 'generate' ? 'generate' : 'create';
  const [activeTab, setActiveTab] = useState<'create' | 'generate'>(initialTab);

  // --- Create Event Form State ---
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [shortDesc, setShortDesc] = useState('');
  const [fullDesc, setFullDesc] = useState('');
  const [bannerTheme, setBannerTheme] = useState<'cyber' | 'web' | 'forensics' | 'crypto'>('cyber');
  const [startAt, setStartAt] = useState('2026-12-20T10:00');
  const [endAt, setEndAt] = useState('2026-12-21T18:00');
  const [regDeadline, setRegDeadline] = useState('2026-12-19T23:59');
  const [eventCategories, setEventCategories] = useState<CategorySlug[]>([
    'web',
    'crypto',
    'forensics',
  ]);
  const [participationType, setParticipationType] = useState<ParticipationType>('both');
  const [minTeam, setMinTeam] = useState(1);
  const [maxTeam, setMaxTeam] = useState(4);
  const [maxParticipants, setMaxParticipants] = useState(300);
  const [rules, setRules] = useState(
    '1. Do not attack platform infrastructure.\n2. Do not share dynamic flags.'
  );
  const [prizes, setPrizes] = useState('Top 3 teams receive merit certificates and goodies.');
  const [easyPts, setEasyPts] = useState(150);
  const [medPts, setMedPts] = useState(300);
  const [hardPts, setHardPts] = useState(500);
  const [visibility, setVisibility] = useState<VisibilityType>('public');
  const [status, setStatus] = useState<EventStatus>('upcoming');

  // --- Challenge Generator State ---
  const [genEventId, setGenEventId] = useState(state.events[0]?.id || '');
  const [totalCount, setTotalCount] = useState(10);
  const [selectedCategories, setSelectedCategories] = useState<CategorySlug[]>([
    'web',
    'crypto',
    'forensics',
    'reverse',
    'misc',
  ]);
  const [selectedModules, setSelectedModules] = useState<string[]>([
    'SQL Injection',
    'IDOR',
    'Caesar',
    'Log analysis',
    'Source-code logic analysis',
    'Encoding',
  ]);
  const [easyCount, setEasyCount] = useState(4);
  const [mediumCount, setMediumCount] = useState(4);
  const [hardCount, setHardCount] = useState(2);
  const [genEasyPts, setGenEasyPts] = useState(150);
  const [genMedPts, setGenMedPts] = useState(300);
  const [genHardPts, setGenHardPts] = useState(500);
  const [enableHints, setEnableHints] = useState(true);
  const [useSeed, setUseSeed] = useState(true);
  const [randomSeed, setRandomSeed] = useState('AUTO-2026-S1');
  const [theme, setTheme] = useState('hospital');
  const [llmProvider, setLlmProvider] = useState<'mock' | 'gemini' | 'ollama'>('mock');

  const [running, setRunning] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [completedJobId, setCompletedJobId] = useState<string | null>(null);
  const [completedEventId, setCompletedEventId] = useState<string | null>(null);

  const switchTab = (tab: 'create' | 'generate') => {
    setActiveTab(tab);
    setSearchParams(tab === 'generate' ? { tab: 'generate' } : {});
  };

  const toggleEventCat = (slugItem: CategorySlug) => {
    setEventCategories((prev) =>
      prev.includes(slugItem) ? prev.filter((c) => c !== slugItem) : [...prev, slugItem]
    );
  };

  const handleSaveEvent = async (andGenerate: boolean) => {
    const computedSlug =
      slug.trim() ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    const created = await createEvent({
      name: name.trim(),
      slug: computedSlug,
      short_description: shortDesc.trim(),
      full_description: fullDesc.trim(),
      banner_theme: bannerTheme,
      start_at: new Date(startAt).toISOString(),
      end_at: new Date(endAt).toISOString(),
      registration_deadline: new Date(regDeadline).toISOString(),
      categories: eventCategories.length > 0 ? eventCategories : ['web'],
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

    if (andGenerate) {
      setGenEventId(created.id);
      setSelectedCategories(created.categories);
      setGenEasyPts(created.points_config.easy);
      setGenMedPts(created.points_config.medium);
      setGenHardPts(created.points_config.hard);
      switchTab('generate');
    } else {
      navigate('/admin/events');
    }
  };

  const availableModules = useMemo(() => {
    return Array.from(
      new Set(
        state.challenge_templates
          .filter((t) => selectedCategories.includes(t.category_slug))
          .map((t) => t.module_type)
      )
    );
  }, [state.challenge_templates, selectedCategories]);

  const distributionSum = easyCount + mediumCount + hardCount;
  const isDistributionValid =
    distributionSum === totalCount && totalCount > 0 && selectedCategories.length > 0;

  const toggleGenCategory = (slugItem: CategorySlug) => {
    setSelectedCategories((prev) =>
      prev.includes(slugItem) ? prev.filter((c) => c !== slugItem) : [...prev, slugItem]
    );
  };

  const toggleModule = (mod: string) => {
    setSelectedModules((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDistributionValid || running) return;
    setRunning(true);
    setCompletedJobId(null);
    setCompletedEventId(null);
    setActiveStep(1);
    const job = await startGenerationJob(
      {
        eventId: genEventId,
        categories: selectedCategories,
        modules: selectedModules,
        totalCount,
        easyCount,
        mediumCount,
        hardCount,
        pointsDistribution: { easy: genEasyPts, medium: genMedPts, hard: genHardPts },
        enableHints,
        useSeedRandomization: useSeed,
        randomSeed,
        theme,
        llmProvider,
      },
      (step) => setActiveStep(step)
    );
    setRunning(false);
    setCompletedJobId(job.id);
    setCompletedEventId(job.event_id);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#25334A]">Create Event &amp; Challenge Generator</h1>
          <p className="mt-1 text-sm text-[#5D6B82]">
            Configure a new CTF competition and generate multi-category challenges in one unified workflow.
          </p>
        </div>

        {/* Unified Switcher */}
        <div className="inline-flex rounded-xl border border-[#E5E9F2] bg-white p-1 shadow-card">
          <button
            type="button"
            onClick={() => switchTab('create')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'create'
                ? 'bg-[#6554C0] text-white'
                : 'text-[#5D6B82] hover:text-[#25334A]'
            }`}
          >
            <CalendarPlus className="h-4 w-4" />
            1. Create Event
          </button>
          <button
            type="button"
            onClick={() => switchTab('generate')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'generate'
                ? 'bg-[#6554C0] text-white'
                : 'text-[#5D6B82] hover:text-[#25334A]'
            }`}
          >
            <Wand2 className="h-4 w-4" />
            2. Generate Challenges
          </button>
        </div>
      </div>

      {activeTab === 'create' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveEvent(true);
          }}
          className="card-surface max-w-4xl p-6 sm:p-8 space-y-6"
        >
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
                const active = eventCategories.includes(cat.slug);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleEventCat(cat.slug)}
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

          <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-[#E5E9F2]">
            <button type="button" onClick={() => navigate('/admin/events')} className="btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!name.trim() || !shortDesc.trim() || !fullDesc.trim()) return;
                handleSaveEvent(false);
              }}
              className="btn-secondary"
            >
              Save Event Only
            </button>
            <button type="submit" className="btn-primary">
              Save &amp; Generate Challenges <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Generator Config Form */}
          <form onSubmit={handleGenerate} className="card-surface lg:col-span-7 p-6 space-y-5">
            <div>
              <label className="block text-sm font-medium text-[#25334A] mb-1.5">Event *</label>
              <select
                value={genEventId}
                onChange={(e) => setGenEventId(e.target.value)}
                className="input-field"
                required
              >
                {state.events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} ({ev.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#25334A] mb-1.5">Total Challenges *</label>
              <input
                type="number"
                min={1}
                max={50}
                value={totalCount}
                onChange={(e) => setTotalCount(Math.max(1, Number(e.target.value)))}
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#25334A] mb-2">Categories *</label>
              <div className="flex flex-wrap gap-3">
                {state.categories.map((cat) => {
                  const checked = selectedCategories.includes(cat.slug);
                  return (
                    <label
                      key={cat.id}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm cursor-pointer transition-colors ${
                        checked
                          ? 'border-[#6554C0] bg-[#F0EEFC] text-[#6554C0] font-medium'
                          : 'border-[#D8DFEB] bg-white text-[#5D6B82]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleGenCategory(cat.slug)}
                        className="accent-[#6554C0]"
                      />
                      {cat.name}
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#25334A] mb-2">Template Modules</label>
              <div className="flex flex-wrap gap-2">
                {availableModules.map((mod) => {
                  const active = selectedModules.includes(mod);
                  return (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => toggleModule(mod)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#6554C0] bg-[#6554C0] text-white'
                          : 'border-[#D8DFEB] bg-white text-[#5D6B82]'
                      }`}
                    >
                      {mod}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-[#25334A]">Difficulty Distribution</label>
                <span
                  className={`text-xs font-semibold ${
                    distributionSum === totalCount ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  Total: {distributionSum} / {totalCount}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <span className="block text-xs text-[#5D6B82] mb-1">Easy</span>
                  <input
                    type="number"
                    min={0}
                    value={easyCount}
                    onChange={(e) => setEasyCount(Math.max(0, Number(e.target.value)))}
                    className="input-field"
                  />
                </div>
                <div>
                  <span className="block text-xs text-[#5D6B82] mb-1">Medium</span>
                  <input
                    type="number"
                    min={0}
                    value={mediumCount}
                    onChange={(e) => setMediumCount(Math.max(0, Number(e.target.value)))}
                    className="input-field"
                  />
                </div>
                <div>
                  <span className="block text-xs text-[#5D6B82] mb-1">Hard</span>
                  <input
                    type="number"
                    min={0}
                    value={hardCount}
                    onChange={(e) => setHardCount(Math.max(0, Number(e.target.value)))}
                    className="input-field"
                  />
                </div>
              </div>
              {distributionSum !== totalCount && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Easy + Medium + Hard must equal Total Challenges ({totalCount}).
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-[#25334A] mb-2">Points Distribution</label>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <span className="block text-xs text-[#5D6B82] mb-1">Easy Pts</span>
                  <input type="number" min={50} value={genEasyPts} onChange={(e) => setGenEasyPts(Number(e.target.value))} className="input-field" />
                </div>
                <div>
                  <span className="block text-xs text-[#5D6B82] mb-1">Medium Pts</span>
                  <input type="number" min={50} value={genMedPts} onChange={(e) => setGenMedPts(Number(e.target.value))} className="input-field" />
                </div>
                <div>
                  <span className="block text-xs text-[#5D6B82] mb-1">Hard Pts</span>
                  <input type="number" min={50} value={genHardPts} onChange={(e) => setGenHardPts(Number(e.target.value))} className="input-field" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <label className="flex items-center justify-between rounded-xl border border-[#E5E9F2] px-3.5 py-2.5 cursor-pointer">
                <span className="text-sm font-medium text-[#25334A]">Enable Hints</span>
                <input
                  type="checkbox"
                  checked={enableHints}
                  onChange={(e) => setEnableHints(e.target.checked)}
                  className="h-4 w-4 accent-[#6554C0]"
                />
              </label>
              <label className="flex items-center justify-between rounded-xl border border-[#E5E9F2] px-3.5 py-2.5 cursor-pointer">
                <span className="text-sm font-medium text-[#25334A]">Seed-based Randomization</span>
                <input
                  type="checkbox"
                  checked={useSeed}
                  onChange={(e) => setUseSeed(e.target.checked)}
                  className="h-4 w-4 accent-[#6554C0]"
                />
              </label>
            </div>

            {useSeed && (
              <div>
                <label className="block text-xs font-medium text-[#5D6B82] mb-1">Randomization Seed</label>
                <input
                  type="text"
                  value={randomSeed}
                  onChange={(e) => setRandomSeed(e.target.value)}
                  className="input-field"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5D6B82] mb-1">Scenario Theme</label>
                <select value={theme} onChange={(e) => setTheme(e.target.value)} className="input-field bg-white">
                  <option value="hospital">Hospital / Healthcare</option>
                  <option value="school">University / School</option>
                  <option value="bank">Bank / FinTech</option>
                  <option value="library">Digital Library</option>
                  <option value="ecommerce">E-Commerce</option>
                  <option value="corporate">Corporate IT</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5D6B82] mb-1">
                  LLM Designer ({backendConnected ? `${backendTemplates.length || 13} Factory Templates Online` : 'Offline Simulator'})
                </label>
                <select
                  value={llmProvider}
                  onChange={(e) => setLlmProvider(e.target.value as 'mock' | 'gemini' | 'ollama')}
                  className="input-field bg-white"
                >
                  <option value="mock">MockLLM (Fast Deterministic Offline)</option>
                  <option value="gemini">Gemini API (Uses Server GEMINI_API_KEY)</option>
                  <option value="ollama">Local Ollama (http://localhost:11434)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={!isDistributionValid || running}
              className="btn-primary w-full py-3"
            >
              <Wand2 className="h-4 w-4" />
              {running ? 'Running Generation Pipeline...' : 'Generate Challenges'}
            </button>
          </form>

          {/* Right Pipeline Stepper Card */}
          <div className="card-surface lg:col-span-5 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#25334A]">Generation Pipeline</h2>
              <Sparkles className="h-4 w-4 text-[#6554C0]" />
            </div>

            <div className="space-y-3">
              {PIPELINE_STEPS.map((item) => {
                const done = activeStep > item.step || (!running && completedJobId !== null);
                const current = running && activeStep === item.step;
                return (
                  <div key={item.step} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold border ${
                          done
                            ? 'border-[#6554C0] bg-[#6554C0] text-white'
                            : current
                            ? 'border-[#6554C0] bg-[#F0EEFC] text-[#6554C0]'
                            : 'border-[#D8DFEB] bg-white text-[#8A94A6]'
                        }`}
                      >
                        {item.step}
                      </span>
                      <span
                        className={`text-sm ${
                          done || current ? 'font-semibold text-[#25334A]' : 'text-[#5D6B82]'
                        }`}
                      >
                        {item.label}
                      </span>
                    </div>
                    {done && <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />}
                    {current && (
                      <span className="text-xs font-medium text-[#6554C0] animate-pulse">Running</span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                Automated checks validate schema, flag placeholders, and container builds only. Challenges are sent as <strong>Draft</strong> for Admin review—not marked fully verified automatically.
              </span>
            </div>

            {completedJobId && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 space-y-2">
                <div className="font-semibold">Generation complete!</div>
                <p className="text-xs">
                  Challenges saved to the library for organizer review and approval.
                </p>
                <Link
                  to={`/admin/events/${completedEventId || genEventId}?tab=challenges`}
                  className="btn-primary text-xs py-2 w-full"
                >
                  Review Event Challenges
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
