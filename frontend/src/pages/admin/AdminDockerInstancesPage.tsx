import React, { useState } from 'react';
import { Container, Eye, Play, RotateCw, Shield, Square, X } from 'lucide-react';
import { StatusBadge, formatDateShort } from '../../components/ui';
import { useAutoCTF } from '../../store/AutoCTFContext';
import { ChallengeInstance } from '../../types/database';

export const AdminDockerInstancesPage: React.FC = () => {
  const { state, startChallengeInstance, stopChallengeInstance, restartChallengeInstance } = useAutoCTF();
  const [inspecting, setInspecting] = useState<ChallengeInstance | null>(null);
  const [launchEventId, setLaunchEventId] = useState(state.events[0]?.id || '');
  const [launchChallengeId, setLaunchChallengeId] = useState(
    state.challenges.find((c) => c.requires_docker)?.id || ''
  );

  const dockerChallenges = state.challenges.filter((c) => c.requires_docker);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#25334A]">Docker Instances</h1>
          <p className="mt-1 text-sm text-[#5D6B82]">
            Manage isolated, non-root challenge containers controlled exclusively by authorized backend workers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={launchEventId}
            onChange={(e) => setLaunchEventId(e.target.value)}
            className="input-field w-44 bg-white py-2"
          >
            {state.events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name}
              </option>
            ))}
          </select>
          <select
            value={launchChallengeId}
            onChange={(e) => setLaunchChallengeId(e.target.value)}
            className="input-field w-44 bg-white py-2"
          >
            {dockerChallenges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => startChallengeInstance(launchEventId, launchChallengeId)}
            className="btn-primary py-2"
          >
            <Play className="h-4 w-4" /> Start Instance
          </button>
        </div>
      </div>

      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E5E9F2] bg-[#F4F6FA] text-xs font-semibold uppercase text-[#5D6B82]">
            <tr>
              <th className="px-4 py-3">Challenge</th>
              <th className="px-4 py-3">Image &amp; Version</th>
              <th className="px-4 py-3">Instance ID</th>
              <th className="px-4 py-3">Assigned To</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Started / Expiry</th>
              <th className="px-4 py-3">Resources</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E9F2]">
            {state.challenge_instances.map((inst) => {
              const ch = state.challenges.find((c) => c.id === inst.challenge_id);
              const img = state.docker_images.find((d) => d.id === inst.docker_image_id);
              const team = state.teams.find((t) => t.id === inst.team_id);
              const user = state.users.find((u) => u.id === inst.user_id);
              return (
                <tr key={inst.id} className="hover:bg-[#F4F6FA]/40">
                  <td className="px-4 py-3 font-semibold text-[#25334A]">{ch?.title || 'Challenge'}</td>
                  <td className="px-4 py-3 text-xs text-[#5D6B82] font-mono">
                    {img ? `${img.image_name}:${img.tag}` : 'autoctf/web-runner:1.0'}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#25334A]">{inst.container_id}</td>
                  <td className="px-4 py-3 text-xs text-[#5D6B82]">
                    {team ? team.name : user?.full_name || 'Organizer Preview'}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={inst.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-[#5D6B82]">
                    <div>Start: {formatDateShort(inst.started_at)}</div>
                    <div>Exp: {formatDateShort(inst.expires_at)}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#5D6B82]">
                    {inst.cpu_usage_pct}% CPU • {inst.memory_usage_mb} MB
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {inst.status === 'running' ? (
                        <button
                          type="button"
                          title="Stop"
                          onClick={() => stopChallengeInstance(inst.id)}
                          className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Square className="h-4 w-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          title="Start / Restart"
                          onClick={() => restartChallengeInstance(inst.id)}
                          className="rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50"
                        >
                          <Play className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        title="Restart"
                        onClick={() => restartChallengeInstance(inst.id)}
                        className="rounded-md p-1.5 text-[#5D6B82] hover:bg-slate-100"
                      >
                        <RotateCw className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Inspect"
                        onClick={() => setInspecting(inst)}
                        className="rounded-md p-1.5 text-[#6554C0] hover:bg-[#F0EEFC]"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {inspecting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="card-surface w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Container className="h-5 w-5 text-[#6554C0]" />
                <h2 className="text-lg font-bold text-[#25334A]">Inspect {inspecting.container_id}</h2>
              </div>
              <button type="button" onClick={() => setInspecting(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-xl bg-[#F4F6FA] p-4 text-xs space-y-2 font-mono text-[#25334A]">
              <div>URL: {inspecting.access_url}</div>
              <div>Status: {inspecting.status}</div>
              <div>CPU: {inspecting.cpu_usage_pct}% (Limit: 0.5 vCPU)</div>
              <div>Memory: {inspecting.memory_usage_mb} MB (Limit: 256 MB)</div>
              <div>PID Limit: 64 • Privileged: false • User: 10001:10001</div>
              <div>Network: autoctf_challenge_isolated (No Main DB Access)</div>
            </div>
            <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
              <Shield className="h-4 w-4 shrink-0" />
              <span>Dynamic flag injected via restricted runner runtime environment.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
