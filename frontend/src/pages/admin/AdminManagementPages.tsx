import React, { useState } from 'react';
import { Award, Ban, Check, Download, Info, Plus, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { StatusBadge, formatDateShort } from '../../components/ui';
import { useAutoCTF } from '../../store/AutoCTFContext';
import { EnquiryStatus } from '../../types/database';
import { generateAndDownloadCertificatePdf } from '../../utils/pdfCertificate';

export const AdminCertificatesPage: React.FC = () => {
  const { state, createCertificateTemplate, issueCertificate, revokeCertificate } = useAutoCTF();

  const [tplEventId, setTplEventId] = useState(state.events[0]?.id || '');
  const [tplName, setTplName] = useState('');
  const [brandingOrg, setBrandingOrg] = useState('AutoCTF Campus Series');
  const [signatureName, setSignatureName] = useState('Dr. Vikram Nair');

  const [issueEventId, setIssueEventId] = useState(state.events[0]?.id || '');
  const [issueUserId, setIssueUserId] = useState(
    state.users.find((u) => u.id !== 'usr-admin-1')?.id || ''
  );
  const [achievement, setAchievement] = useState('Certificate of Participation & Merit');
  const [rankLabel, setRankLabel] = useState('Top 10% Finisher');

  const handleCreateTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim()) return;
    createCertificateTemplate({
      event_id: tplEventId,
      name: tplName.trim(),
      branding_org: brandingOrg.trim(),
      accent_color: '#6554C0',
      subtitle: 'For outstanding cybersecurity problem solving in',
      signature_name: signatureName.trim(),
    });
    setTplName('');
  };

  const handleIssue = (e: React.FormEvent) => {
    e.preventDefault();
    const tpl = state.certificate_templates.find((t) => t.event_id === issueEventId);
    issueCertificate({
      eventId: issueEventId,
      userId: issueUserId,
      templateId: tpl?.id,
      achievement,
      rankLabel,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">Certificates</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">
          Create branded templates, issue verified PDF certificates, download or revoke credentials.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleCreateTemplate} className="card-surface p-5 space-y-4">
          <h2 className="text-base font-bold text-[#25334A]">Create Certificate Template</h2>
          <div>
            <label className="block text-xs font-medium text-[#25334A] mb-1">Event</label>
            <select value={tplEventId} onChange={(e) => setTplEventId(e.target.value)} className="input-field">
              {state.events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#25334A] mb-1">Template Name *</label>
            <input
              required
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              placeholder="e.g. Cyber Arena Merit Template"
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#25334A] mb-1">Branding Org</label>
              <input value={brandingOrg} onChange={(e) => setBrandingOrg(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#25334A] mb-1">Authorized Signatory</label>
              <input value={signatureName} onChange={(e) => setSignatureName(e.target.value)} className="input-field" />
            </div>
          </div>
          <button type="submit" className="btn-secondary">
            <Plus className="h-4 w-4" /> Save Template
          </button>
        </form>

        <form onSubmit={handleIssue} className="card-surface p-5 space-y-4">
          <h2 className="text-base font-bold text-[#25334A]">Issue Certificate to Participant</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#25334A] mb-1">Event</label>
              <select value={issueEventId} onChange={(e) => setIssueEventId(e.target.value)} className="input-field">
                {state.events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#25334A] mb-1">Participant</label>
              <select value={issueUserId} onChange={(e) => setIssueUserId(e.target.value)} className="input-field">
                {state.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#25334A] mb-1">Achievement</label>
              <input value={achievement} onChange={(e) => setAchievement(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#25334A] mb-1">Rank / Status</label>
              <input value={rankLabel} onChange={(e) => setRankLabel(e.target.value)} className="input-field" />
            </div>
          </div>
          <button type="submit" className="btn-primary">
            <Award className="h-4 w-4" /> Issue Certificate
          </button>
        </form>
      </div>

      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E5E9F2] bg-[#F4F6FA] text-xs font-semibold uppercase text-[#5D6B82]">
            <tr>
              <th className="px-4 py-3">Certificate ID</th>
              <th className="px-4 py-3">Participant</th>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Achievement</th>
              <th className="px-4 py-3">Issued</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E9F2]">
            {state.certificates.map((cert) => {
              const user = state.users.find((u) => u.id === cert.user_id);
              const ev = state.events.find((e) => e.id === cert.event_id);
              const tpl = state.certificate_templates.find((t) => t.id === cert.template_id);
              return (
                <tr key={cert.id} className="hover:bg-[#F4F6FA]/40">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-[#6554C0]">
                    {cert.certificate_code}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#25334A]">{user?.full_name}</td>
                  <td className="px-4 py-3 text-xs text-[#5D6B82]">{ev?.name}</td>
                  <td className="px-4 py-3 text-xs text-[#5D6B82]">
                    {cert.achievement} ({cert.rank_label})
                  </td>
                  <td className="px-4 py-3 text-xs text-[#8A94A6]">{formatDateShort(cert.issued_at)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={cert.status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => user && ev && generateAndDownloadCertificatePdf(cert, user, ev, tpl)}
                        className="btn-secondary px-2.5 py-1 text-xs"
                      >
                        <Download className="h-3.5 w-3.5" /> PDF
                      </button>
                      {cert.status === 'issued' && (
                        <button
                          type="button"
                          onClick={() => revokeCertificate(cert.id)}
                          className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50"
                          title="Revoke Certificate"
                        >
                          <Ban className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminPricingPage: React.FC = () => {
  const { state, selectPlanSimulated } = useAutoCTF();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">Pricing and Plans</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">
          View available organizer plans and resource quotas. Plan configuration is managed internally by the Platform Developer.
        </p>
      </div>

      <div className="rounded-xl border border-[#E5E9F2] bg-white px-4 py-3 flex items-center gap-2.5 text-xs text-[#5D6B82]">
        <Info className="h-4 w-4 text-[#6554C0] shrink-0" />
        <span>
          Read-only view for Admins &amp; Organizers. Plan pricing, feature lists, and hard limits can only be edited from the internal Developer Dashboard.
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {state.pricing_plans.map((plan) => (
          <div
            key={plan.id}
            className={`rounded-2xl bg-white p-6 flex flex-col justify-between ${
              plan.is_highlighted
                ? 'border-2 border-[#6554C0] shadow-elevated'
                : 'border border-[#E5E9F2] shadow-card'
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#25334A]">{plan.name}</h2>
                <StatusBadge status={plan.is_available ? 'Published' : 'Archived'} />
              </div>
              <div className="mt-2 text-2xl font-bold text-[#6554C0]">
                {plan.price_display}{' '}
                <span className="text-xs font-normal text-[#5D6B82]">/ {plan.billing_type}</span>
              </div>
              <div className="mt-4 rounded-xl bg-[#F4F6FA] p-3 grid grid-cols-3 gap-2 text-center text-xs text-[#5D6B82]">
                <div>
                  <div className="font-bold text-[#25334A]">{plan.event_limit}</div>
                  <div>Events</div>
                </div>
                <div>
                  <div className="font-bold text-[#25334A]">{plan.challenge_limit}</div>
                  <div>Challenges</div>
                </div>
                <div>
                  <div className="font-bold text-[#25334A]">{plan.participant_limit}</div>
                  <div>Players</div>
                </div>
              </div>
              <ul className="mt-4 space-y-2 text-xs text-[#5D6B82]">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="h-3.5 w-3.5 text-[#6554C0] shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => selectPlanSimulated(plan.name)}
              className={`mt-5 w-full ${plan.is_highlighted ? 'btn-primary' : 'btn-secondary'}`}
            >
              {plan.code === 'FREE' ? 'Current Tier (Free)' : `Select ${plan.name}`}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminEnquiriesPage: React.FC = () => {
  const { state, updateEnquiryStatus } = useAutoCTF();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">Contact Enquiries</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">
          Review and track messages submitted via the public Contact form.
        </p>
      </div>
      <div className="space-y-4">
        {state.contact_messages.map((msg) => (
          <div key={msg.id} className="card-surface p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-bold text-[#25334A]">{msg.subject}</h2>
                  <StatusBadge status={msg.status} />
                </div>
                <div className="mt-1 text-xs text-[#5D6B82]">
                  {msg.full_name} ({msg.email}) • {msg.organization}
                  {msg.phone ? ` • ${msg.phone}` : ''} • <strong>{msg.enquiry_type}</strong>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={msg.status}
                  onChange={(e) => updateEnquiryStatus(msg.id, e.target.value as EnquiryStatus)}
                  className="input-field py-1.5 text-xs w-36"
                >
                  <option value="New">New</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
            </div>
            <p className="text-sm text-[#5D6B82] bg-[#F4F6FA] rounded-lg p-3.5">{msg.message}</p>
            <div className="text-xs text-[#8A94A6]">Received: {formatDateShort(msg.created_at)}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminSettingsPage: React.FC = () => {
  const { state, updateSettings, resetDemoDatabase } = useAutoCTF();
  const [form, setForm] = useState(state.settings);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">Settings</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">
          Configure College LAN deployment parameters, container TTL, rate limits, and AI endpoints.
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

        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm text-[#25334A]">
            <input
              type="checkbox"
              checked={form.college_lan_mode}
              onChange={(e) => setForm({ ...form, college_lan_mode: e.target.checked })}
              className="accent-[#6554C0]"
            />
            Enable College LAN Deployment Mode
          </label>
          <label className="flex items-center gap-2 text-sm text-[#25334A]">
            <input
              type="checkbox"
              checked={form.llm_assistant_enabled}
              onChange={(e) => setForm({ ...form, llm_assistant_enabled: e.target.checked })}
              className="accent-[#6554C0]"
            />
            Enable LLM Description &amp; Hint Assistant
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5E9F2]">
          <button type="button" onClick={resetDemoDatabase} className="btn-secondary">
            <RotateCcw className="h-4 w-4" /> Reset Prototype Data
          </button>
          <button type="submit" className="btn-primary">
            <Save className="h-4 w-4" /> Save Settings
          </button>
        </div>
      </form>

      <div className="card-surface p-6">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="h-4 w-4 text-[#6554C0]" />
          <h2 className="text-base font-bold text-[#25334A]">Recent Administrative Audit Logs</h2>
        </div>
        <div className="space-y-2 max-h-60 overflow-y-auto">
          {state.audit_logs.slice(0, 8).map((log) => (
            <div key={log.id} className="flex items-center justify-between rounded-lg bg-[#F4F6FA] px-3.5 py-2 text-xs">
              <div>
                <span className="font-semibold text-[#25334A]">{log.action}</span>{' '}
                <span className="text-[#5D6B82]">— {log.details}</span>
              </div>
              <span className="text-[#8A94A6] shrink-0">{formatDateShort(log.created_at)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
