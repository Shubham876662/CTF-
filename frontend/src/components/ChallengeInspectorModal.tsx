import React, { useState } from 'react';
import { CheckCircle2, Code2, Download, FileText, ShieldCheck, Sparkles, X, XCircle } from 'lucide-react';
import { CategoryPill, DifficultyPill, StatusBadge } from './ui';
import { Challenge, DifficultyPrediction, QualityCheck, ChallengeHint } from '../types/database';

interface Props {
  challenge: Challenge;
  prediction?: DifficultyPrediction;
  checks: QualityCheck[];
  hints?: ChallengeHint[];
  onClose: () => void;
}

export const ChallengeInspectorModal: React.FC<Props> = ({
  challenge,
  prediction,
  checks,
  hints = [],
  onClose,
}) => {
  const [tab, setTab] = useState<'overview' | 'files' | 'design'>('overview');
  const qr = challenge.quality_report || null;
  const designInfo = challenge.design_info || null;

  const handleDownloadText = (name: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="card-surface w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#E5E9F2] px-6 py-4 bg-white">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-[#25334A]">{challenge.title}</h2>
              <StatusBadge status={challenge.publication_status} />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#5D6B82]">
              <CategoryPill category={challenge.category_slug} />
              <DifficultyPill difficulty={challenge.difficulty} />
              <span className="font-semibold text-[#6554C0]">{challenge.points} pts</span>
              <span>•</span>
              <span className="font-mono bg-slate-100 px-2 py-0.5 rounded">
                template: {challenge.template_id || challenge.module_type}
              </span>
              {challenge.parameters?.seed !== undefined && (
                <span className="font-mono bg-slate-100 px-2 py-0.5 rounded">
                  seed: {String(challenge.parameters.seed)}
                </span>
              )}
              {challenge.parameters?.source && (
                <span className="font-mono bg-indigo-50 text-[#6554C0] px-2 py-0.5 rounded">
                  {String(challenge.parameters.source)}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex gap-5 border-b border-[#E5E9F2] bg-[#F4F6FA]/60 px-6 pt-2.5 text-xs sm:text-sm font-semibold">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={`inline-flex items-center gap-1.5 pb-2.5 border-b-2 transition-colors ${tab === 'overview'
              ? 'border-[#6554C0] text-[#6554C0]'
              : 'border-transparent text-[#5D6B82] hover:text-[#25334A]'
              }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Quality &amp; Solver Verification
          </button>
          <button
            type="button"
            onClick={() => setTab('files')}
            className={`inline-flex items-center gap-1.5 pb-2.5 border-b-2 transition-colors ${tab === 'files'
              ? 'border-[#6554C0] text-[#6554C0]'
              : 'border-transparent text-[#5D6B82] hover:text-[#25334A]'
              }`}
          >
            <FileText className="h-4 w-4" />
            Generated Challenge Files ({challenge.artifacts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('design')}
            className={`inline-flex items-center gap-1.5 pb-2.5 border-b-2 transition-colors ${tab === 'design'
              ? 'border-[#6554C0] text-[#6554C0]'
              : 'border-transparent text-[#5D6B82] hover:text-[#25334A]'
              }`}
          >
            <Code2 className="h-4 w-4" />
            Design JSON &amp; Hints ({hints.length})
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {tab === 'overview' && (
            <>
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase text-[#8A94A6]">Challenge Prompt</div>
                <p className="text-sm text-[#25334A]">{challenge.description}</p>
                {challenge.story_context && challenge.story_context !== challenge.description && (
                  <div className="rounded-lg bg-[#F4F6FA] p-3 text-xs text-[#5D6B82]">
                    <strong className="text-[#25334A]">Story Context:</strong> {challenge.story_context}
                  </div>
                )}
              </div>

              {qr ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-[#E5E9F2] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-[#25334A]">
                        Hard Gates (Non-Overridable)
                      </span>
                      <span className="text-xs font-bold text-[#6554C0]">
                        Score: {qr.total_score ?? 100}/100
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-lg bg-[#F4F6FA] px-3 py-2 text-xs">
                      <span className="font-semibold text-[#25334A]">Correctness Gate</span>
                      {qr.correctness?.passed ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" /> PASS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                          <XCircle className="h-3.5 w-3.5" /> FAIL
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between rounded-lg bg-[#F4F6FA] px-3 py-2 text-xs">
                      <span className="font-semibold text-[#25334A]">Solvability Gate (Reference Solver)</span>
                      {qr.solvability?.passed ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" /> PASS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                          <XCircle className="h-3.5 w-3.5" /> FAIL
                        </span>
                      )}
                    </div>

                    {qr.correctness?.checks && (
                      <div className="pt-1 space-y-1">
                        <div className="text-[11px] font-semibold text-[#5D6B82]">
                          Leak, Shortcut &amp; Bundle Checks:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(Array.isArray(qr.correctness.checks)
                            ? qr.correctness.checks.map((c: any) => [c.name, c.passed])
                            : Object.entries(qr.correctness.checks)
                          ).map(([chkName, ok]: [string, any]) => (
                            <span
                              key={chkName}
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-mono ${
                                ok
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : 'bg-rose-50 border-rose-200 text-rose-800'
                              }`}
                            >
                              {chkName}: {ok ? 'PASS' : 'FAIL'}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {(() => {
                      const steps: string[] = Array.isArray(qr.solvability?.steps)
                        ? qr.solvability.steps
                        : Array.isArray(qr.solvability?.solver_steps)
                        ? qr.solvability.solver_steps
                        : [];
                      return steps.length > 0 ? (
                        <div className="pt-1">
                          <div className="text-[11px] font-semibold text-[#5D6B82] mb-1">
                            Verified Solver Step Trace:
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {steps.map((st: string, i: number) => (
                              <span
                                key={i}
                                className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-mono text-emerald-800"
                              >
                                {i + 1}. {st}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null;
                    })()}

                    <div className="pt-1 border-t border-[#E5E9F2] space-y-1 text-[11px] text-[#5D6B82]">
                      <div>
                        <strong className="text-[#25334A]">design_source:</strong>{' '}
                        <span className="font-mono">{qr.design_source || String(challenge.parameters?.source || '-')}</span>
                      </div>
                      <div>
                        <strong className="text-[#25334A]">image_digest:</strong>{' '}
                        <span className="font-mono break-all">{qr.image_digest || (challenge.requires_docker ? 'build-pending' : 'files-only')}</span>
                      </div>
                      {Array.isArray(qr.failure_reasons) && qr.failure_reasons.length > 0 && (
                        <div className="rounded-md bg-rose-50 border border-rose-200 p-2 text-rose-800">
                          <strong>Rejection Reasons:</strong> {qr.failure_reasons.join('; ')}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E5E9F2] p-4 space-y-2.5">
                    <div className="text-xs font-bold uppercase text-[#25334A]">
                      5-Dimension Quality &amp; Difficulty
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-[#F4F6FA] p-2">
                        <div className="text-[11px] text-[#5D6B82]">Clarity</div>
                        <div className="text-sm font-bold text-[#25334A]">{qr.clarity?.score ?? '-'}</div>
                      </div>
                      <div className="rounded-lg bg-[#F4F6FA] p-2">
                        <div className="text-[11px] text-[#5D6B82]">Creativity</div>
                        <div className="text-sm font-bold text-[#25334A]">{qr.creativity?.score ?? '-'}</div>
                      </div>
                      <div className="rounded-lg bg-[#F4F6FA] p-2">
                        <div className="text-[11px] text-[#5D6B82]">Writeup</div>
                        <div className="text-sm font-bold text-[#25334A]">{qr.writeup?.score ?? '-'}</div>
                      </div>
                    </div>

                    {prediction && (
                      <div className="rounded-lg bg-[#F4F6FA] p-3 text-xs space-y-1">
                        <div className="font-semibold text-[#25334A] flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 text-[#6554C0]" />
                          Difficulty Estimator ({prediction.model_used})
                        </div>
                        <div className="text-[#5D6B82]">
                          Predicted: <strong className="capitalize">{prediction.predicted_difficulty}</strong>
                        </div>
                        <div className="text-[11px] font-mono text-[#8A94A6] break-all">
                          {prediction.feature_summary}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {prediction && (
                    <div className="rounded-xl border border-[#E5E9F2] p-3.5 text-xs space-y-1">
                      <div className="font-bold text-[#25334A]">Difficulty Prediction</div>
                      <div className="text-[#5D6B82]">
                        Predicted: <strong className="capitalize">{prediction.predicted_difficulty}</strong> (
                        {prediction.model_used})
                      </div>
                      <div className="text-[#8A94A6]">Features: {prediction.feature_summary}</div>
                    </div>
                  )}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-[#25334A]">Automated Quality Checks</div>
                    {checks.length === 0 ? (
                      <p className="text-xs text-[#8A94A6]">No checks recorded yet.</p>
                    ) : (
                      checks.map((qc) => (
                        <div
                          key={qc.id}
                          className="flex items-start justify-between rounded-lg border border-[#E5E9F2] p-2.5 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-[#25334A]">{qc.check_name}</div>
                            <div className="text-[#5D6B82]">{qc.details}</div>
                          </div>
                          <StatusBadge status={qc.status} />
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </>
          )}

          {tab === 'files' && (
            <div className="space-y-4">
              {challenge.artifacts.length === 0 ? (
                <p className="text-sm text-[#8A94A6]">
                  No compiled files attached. Run backend sync or inspect a challenge generated by the factory.
                </p>
              ) : (
                challenge.artifacts.map((art) => (
                  <div key={art.name} className="rounded-xl border border-[#E5E9F2] overflow-hidden">
                    <div className="flex items-center justify-between bg-[#F4F6FA] px-4 py-2.5 border-b border-[#E5E9F2]">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#25334A]">{art.name}</span>
                        <span className="text-[#8A94A6]">
                          {art.mime_type} • {art.size}
                        </span>
                      </div>
                      {!art.data_url && art.content_preview && (
                        <button
                          type="button"
                          onClick={() => handleDownloadText(art.name, art.content_preview)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#D8DFEB] bg-white px-2.5 py-1 text-xs font-medium text-[#25334A] hover:bg-slate-50"
                        >
                          <Download className="h-3.5 w-3.5" /> Save Copy
                        </button>
                      )}
                    </div>
                    {art.data_url ? (
                      <div className="p-4 bg-white flex flex-col items-start gap-2">
                        <img
                          src={art.data_url}
                          alt={art.name}
                          className="max-h-64 rounded-lg border border-[#E5E9F2]"
                        />
                        <span className="text-xs text-[#8A94A6]">{art.content_preview}</span>
                      </div>
                    ) : (
                      <pre className="max-h-72 overflow-auto bg-[#1E1D46] p-4 text-xs font-mono text-indigo-100 whitespace-pre-wrap">
                        {art.content_preview || '[empty file]'}
                      </pre>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'design' && (
            <div className="space-y-4">
              {hints.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase text-[#8A94A6]">Configured Hints</div>
                  {hints.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-lg border border-[#E5E9F2] bg-[#F4F6FA]/60 p-3 text-xs text-[#25334A]"
                    >
                      <span className="font-bold">Level {h.sort_order} (-{h.cost_points} pts): </span>
                      {h.content}
                    </div>
                  ))}
                </div>
              )}
              <div>
                <div className="text-xs font-bold uppercase text-[#8A94A6] mb-1.5">
                  Stored Deterministic DESIGN JSON
                </div>
                <pre className="max-h-80 overflow-auto rounded-xl bg-[#1E1D46] p-4 text-xs font-mono text-indigo-100">
                  {JSON.stringify(designInfo || { parameters: challenge.parameters }, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
