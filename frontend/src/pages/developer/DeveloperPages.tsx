import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Container,
  CreditCard,
  Database,
  Edit2,
  RotateCcw,
  Save,
  ShieldAlert,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import { AutoCTFLogo } from '../../components/Logo';
import { StatCard, StatusBadge, formatDateShort } from '../../components/ui';
import { useAutoCTF } from '../../store/AutoCTFContext';
import { PricingPlan } from '../../types/database';
import { PROTOTYPE_MODE } from '../../utils/prototypeMode';

export const DeveloperLoginPage: React.FC = () => {
  const { login, loginDemo } = useAutoCTF();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login(email, password);
      if (!res.ok) {
        setError(res.error || 'Authentication failed');
        return;
      }
      if (res.role !== 'developer') {
        setError('Access denied: Developer role required.');
        return;
      }
      navigate('/developer');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#1B1A43] flex items-center justify-center p-4">
      <div className="card-surface w-full max-w-md p-8">
        <div className="text-center">
          <AutoCTFLogo size="lg" />
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-[#25334A]">
            <Terminal className="h-3.5 w-3.5 text-[#6554C0]" />
            Internal Developer Console
          </div>
          <h1 className="mt-3 text-xl font-bold text-[#25334A]">Developer Sign In</h1>
          <p className="mt-1 text-xs text-[#5D6B82]">
            Restricted access for pricing plan governance, schema/system configuration, and platform maintenance.
          </p>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#25334A] mb-1">Developer Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="dev@autoctf.io"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#25334A] mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-field"
            />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Enter Developer Console'} <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {PROTOTYPE_MODE && (
          <div className="mt-5 border-t border-[#E5E9F2] pt-4">
            <button
              type="button"
              onClick={() => {
                loginDemo('developer');
                navigate('/developer');
              }}
              className="btn-secondary w-full text-xs"
            >
              Prototype Quick Access (dev@autoctf.io)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const DeveloperDashboardPage: React.FC = () => {
  const { state } = useAutoCTF();
  const activePlans = state.pricing_plans.filter((p) => p.is_available).length;
  const runningContainers = state.challenge_instances.filter((i) => i.status === 'running').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">Developer Overview</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">
          Internal system telemetry, pricing plans, and PostgreSQL state governance. Not visible on the public site.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Active Plans" value={activePlans} icon={<CreditCard className="h-5 w-5" />} accent="purple" />
        <StatCard title="Total Users" value={state.users.length} icon={<Users className="h-5 w-5" />} accent="blue" />
        <StatCard title="Running Containers" value={runningContainers} icon={<Container className="h-5 w-5" />} accent="green" />
        <StatCard title="Audit Events" value={state.audit_logs.length} icon={<Database className="h-5 w-5" />} accent="amber" />
      </div>

      <div className="card-surface p-6">
        <h2 className="text-base font-bold text-[#25334A] mb-3">Recent Platform Audit Logs</h2>
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {state.audit_logs.slice(0, 10).map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F4F6FA] px-3.5 py-2.5 text-xs"
            >
              <div>
                <span className="font-semibold text-[#25334A]">{log.action}</span>{' '}
                <span className="text-[#5D6B82]">
                  by {log.actor_name} — {log.details}
                </span>
              </div>
              <span className="text-[#8A94A6]">{formatDateShort(log.created_at)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const DeveloperPricingPage: React.FC = () => {
  const { state, updatePricingPlan } = useAutoCTF();
  const [editing, setEditing] = useState<PricingPlan | null>(null);
  const [featuresText, setFeaturesText] = useState('');

  const openEdit = (plan: PricingPlan) => {
    setEditing({ ...plan });
    setFeaturesText(plan.features.join('\n'));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">Developer Pricing &amp; Plan Editor</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">
          Manage plan pricing, billing cycles, resource quotas, features, and availability. Changes sync across Admin &amp; Public views.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {state.pricing_plans.map((plan) => (
          <div key={plan.id} className="card-surface p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#25334A]">{plan.name}</h2>
                <StatusBadge status={plan.is_available ? 'Published' : 'Archived'} />
              </div>
              <div className="mt-2 text-2xl font-bold text-[#6554C0]">
                {plan.price_display}{' '}
                <span className="text-xs font-normal text-[#5D6B82]">/ {plan.billing_type}</span>
              </div>
              <div className="mt-4 space-y-1 text-xs text-[#5D6B82]">
                <div>Challenge Limit: <strong>{plan.challenge_limit}</strong></div>
                <div>Participant Limit: <strong>{plan.participant_limit}</strong></div>
                <div>Event Limit: <strong>{plan.event_limit}</strong></div>
              </div>
              <ul className="mt-4 list-disc pl-4 space-y-1 text-xs text-[#5D6B82]">
                {plan.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
            <button type="button" onClick={() => openEdit(plan)} className="btn-primary mt-5 w-full">
              <Edit2 className="h-4 w-4" /> Edit Plan
            </button>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="card-surface w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#25334A]">Edit {editing.code} Plan</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#25334A] mb-1">Plan Name</label>
                <input
                  className="input-field"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#25334A] mb-1">Price Display</label>
                <input
                  className="input-field"
                  value={editing.price_display}
                  onChange={(e) => setEditing({ ...editing, price_display: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#25334A] mb-1">Billing Type</label>
              <input
                className="input-field"
                value={editing.billing_type}
                onChange={(e) => setEditing({ ...editing, billing_type: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#25334A] mb-1">Challenges</label>
                <input
                  type="number"
                  className="input-field"
                  value={editing.challenge_limit}
                  onChange={(e) => setEditing({ ...editing, challenge_limit: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#25334A] mb-1">Participants</label>
                <input
                  type="number"
                  className="input-field"
                  value={editing.participant_limit}
                  onChange={(e) => setEditing({ ...editing, participant_limit: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#25334A] mb-1">Events</label>
                <input
                  type="number"
                  className="input-field"
                  value={editing.event_limit}
                  onChange={(e) => setEditing({ ...editing, event_limit: Number(e.target.value) })}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#25334A] mb-1">Features (one per line)</label>
              <textarea
                rows={4}
                className="input-field"
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-[#25334A]">
              <input
                type="checkbox"
                checked={editing.is_available}
                onChange={(e) => setEditing({ ...editing, is_available: e.target.checked })}
                className="accent-[#6554C0]"
              />
              Available on public pricing page
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  updatePricingPlan(editing.id, {
                    ...editing,
                    features: featuresText
                      .split('\n')
                      .map((l) => l.trim())
                      .filter(Boolean),
                  });
                  setEditing(null);
                }}
                className="btn-primary"
              >
                Save Plan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const DeveloperSettingsPage: React.FC = () => {
  const { state, updateSettings, resetDemoDatabase } = useAutoCTF();
  const [form, setForm] = useState(state.settings);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">System Configuration</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">
          Developer-level infrastructure flags, container TTLs, rate limits, and seed database controls.
        </p>
      </div>

      <form onSubmit={handleSave} className="card-surface p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#25334A] mb-1">Platform Name</label>
            <input
              className="input-field"
              value={form.platform_name}
              onChange={(e) => setForm({ ...form, platform_name: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#25334A] mb-1">LAN Subnet</label>
            <input
              className="input-field"
              value={form.lan_subnet}
              onChange={(e) => setForm({ ...form, lan_subnet: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#25334A] mb-1">
              Default Instance TTL (minutes)
            </label>
            <input
              type="number"
              className="input-field"
              value={form.default_instance_ttl_minutes}
              onChange={(e) =>
                setForm({ ...form, default_instance_ttl_minutes: Number(e.target.value) })
              }
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#25334A] mb-1">
              Submission Rate Limit (/ min)
            </label>
            <input
              type="number"
              className="input-field"
              value={form.rate_limit_submissions_per_min}
              onChange={(e) =>
                setForm({ ...form, rate_limit_submissions_per_min: Number(e.target.value) })
              }
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#25334A] mb-1">Ollama / LLM Endpoint</label>
          <input
            className="input-field"
            value={form.ollama_endpoint}
            onChange={(e) => setForm({ ...form, ollama_endpoint: e.target.value })}
          />
        </div>

        <div className="flex flex-wrap justify-between gap-3 pt-3 border-t border-[#E5E9F2]">
          <button type="button" onClick={resetDemoDatabase} className="btn-secondary">
            <RotateCcw className="h-4 w-4" /> Reset Prototype State
          </button>
          <button type="submit" className="btn-primary">
            <Save className="h-4 w-4" /> Save Configuration
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex items-center gap-3 text-xs text-amber-900">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>
          Internal Developer Portal: This route is intentionally excluded from public website navigation and `robots.txt`.
        </span>
      </div>
    </div>
  );
};
