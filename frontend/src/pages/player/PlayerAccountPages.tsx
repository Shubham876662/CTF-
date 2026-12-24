import React, { useState } from 'react';
import { Award, Download, Save } from 'lucide-react';
import { StatusBadge, formatDateShort } from '../../components/ui';
import { useAutoCTF } from '../../store/AutoCTFContext';
import { generateAndDownloadCertificatePdf } from '../../utils/pdfCertificate';

export const PlayerSubmissionsPage: React.FC = () => {
  const { state, currentUser } = useAutoCTF();
  const myTeamIds = state.team_members
    .filter((tm) => tm.user_id === currentUser?.id)
    .map((tm) => tm.team_id);

  const subs = state.submissions.filter(
    (s) => s.user_id === currentUser?.id || (s.team_id && myTeamIds.includes(s.team_id))
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">My Submissions</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">Your flag submission history and verification results.</p>
      </div>
      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E5E9F2] bg-[#F4F6FA] text-xs font-semibold uppercase text-[#5D6B82]">
            <tr>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Challenge</th>
              <th className="px-4 py-3">Submitted Flag</th>
              <th className="px-4 py-3">Points</th>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E9F2]">
            {subs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#8A94A6]">
                  You have not submitted any flags yet.
                </td>
              </tr>
            ) : (
              subs.map((sub) => {
                const ev = state.events.find((e) => e.id === sub.event_id);
                const ch = state.challenges.find((c) => c.id === sub.challenge_id);
                return (
                  <tr key={sub.id} className="hover:bg-[#F4F6FA]/40">
                    <td className="px-4 py-3 text-xs text-[#5D6B82]">{ev?.name}</td>
                    <td className="px-4 py-3 font-semibold text-[#25334A]">{ch?.title}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#5D6B82]">{sub.submitted_preview}</td>
                    <td className="px-4 py-3 font-semibold text-[#25334A]">{sub.points_awarded}</td>
                    <td className="px-4 py-3 text-xs text-[#8A94A6]">{formatDateShort(sub.submitted_at)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={sub.is_correct ? 'Correct' : 'Incorrect'} />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const PlayerCertificatesPage: React.FC = () => {
  const { state, currentUser } = useAutoCTF();
  const myCerts = state.certificates.filter(
    (c) => c.user_id === currentUser?.id && c.status === 'issued'
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">Certificates</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">Download your verified PDF achievement certificates.</p>
      </div>

      {myCerts.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-[#8A94A6]">
          No certificates have been issued to your account yet.
        </div>
      ) : (
        <div className="space-y-4">
          {myCerts.map((cert) => {
            const ev = state.events.find((e) => e.id === cert.event_id);
            const tpl = state.certificate_templates.find((t) => t.id === cert.template_id);
            return (
              <div
                key={cert.id}
                className="card-surface p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F0EEFC] text-[#6554C0]">
                    <Award className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#25334A]">{ev?.name || 'CTF Event'}</h2>
                    <p className="text-xs text-[#5D6B82] mt-0.5">
                      {cert.achievement} • {cert.rank_label}
                    </p>
                    <p className="text-[11px] text-[#8A94A6] mt-0.5">
                      Issued on {new Date(cert.issued_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })} • ID:{' '}
                      <span className="font-mono">{cert.certificate_code}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    currentUser && ev && generateAndDownloadCertificatePdf(cert, currentUser, ev, tpl)
                  }
                  className="btn-secondary"
                >
                  <Download className="h-4 w-4 text-[#6554C0]" /> Download
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const PlayerProfilePage: React.FC = () => {
  const { currentUser, updateProfile } = useAutoCTF();
  const [fullName, setFullName] = useState(currentUser?.full_name || '');
  const [organization, setOrganization] = useState(currentUser?.organization || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatar_url || '');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      full_name: fullName.trim(),
      organization: organization.trim(),
      phone: phone.trim() || undefined,
      avatar_url: avatarUrl.trim() || undefined,
    });
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#25334A]">Profile</h1>
        <p className="mt-1 text-sm text-[#5D6B82]">Manage your participant details displayed on certificates and teams.</p>
      </div>

      <form onSubmit={handleSave} className="card-surface p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-[#25334A] mb-1.5">Full Name</label>
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#25334A] mb-1.5">Email Address</label>
          <input
            disabled
            value={currentUser?.email || ''}
            className="input-field bg-[#F4F6FA] text-[#8A94A6] cursor-not-allowed"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#25334A] mb-1.5">College / Organization</label>
          <input
            required
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#25334A] mb-1.5">Phone Number (Optional)</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#25334A] mb-1.5">Profile Image URL (Optional)</label>
          <input
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
            placeholder="https://..."
            className="input-field"
          />
        </div>
        <button type="submit" className="btn-primary">
          <Save className="h-4 w-4" /> Save Profile
        </button>
      </form>
    </div>
  );
};
