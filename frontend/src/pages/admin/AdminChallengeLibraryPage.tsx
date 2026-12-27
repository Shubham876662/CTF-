import React, { useState } from 'react';
import { Archive, Check, Edit2, Eye, RefreshCw, UploadCloud, X } from 'lucide-react';
import { CategoryPill, DifficultyPill, StatusBadge } from '../../components/ui';
import { ChallengeInspectorModal } from '../../components/ChallengeInspectorModal';
import { useAutoCTF } from '../../store/AutoCTFContext';
import { Challenge, DifficultyLevel } from '../../types/database';

export const AdminChallengeLibraryPage: React.FC = () => {
  const {
    state,
    updateChallenge,
    regenerateChallenge,
    approveChallenge,
    setChallengePublication,
  } = useAutoCTF();

  const [viewing, setViewing] = useState<Challenge | null>(null);
  const [editing, setEditing] = useState<Challenge | null>(null);
  const [catFilter, setCatFilter] = useState<string>('all');

  const filtered = state.challenges.filter((c) =>
    catFilter === 'all' ? true : c.category_slug === catFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Challenge Library</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Inspect quality checks, ML difficulty predictions, approve, publish or archive challenges.
          </p>
        </div>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="input-field w-44 bg-surface"
        >
          <option value="all">All Categories</option>
          {state.categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-canvas text-xs font-semibold uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Difficulty</th>
              <th className="px-4 py-3">Points</th>
              <th className="px-4 py-3">Template</th>
              <th className="px-4 py-3">Quality</th>
              <th className="px-4 py-3">Publication</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((ch) => (
              <tr key={ch.id} className="hover:bg-canvas/40">
                <td className="px-4 py-3 font-semibold text-ink">{ch.title}</td>
                <td className="px-4 py-3">
                  <CategoryPill category={ch.category_slug} />
                </td>
                <td className="px-4 py-3">
                  <DifficultyPill difficulty={ch.difficulty} />
                </td>
                <td className="px-4 py-3 font-medium">{ch.points}</td>
                <td className="px-4 py-3 text-xs text-ink-muted">{ch.module_type}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={ch.quality_status} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={ch.publication_status} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      title="View Details"
                      onClick={() => setViewing(ch)}
                      className="rounded-md p-1.5 text-ink-muted hover:bg-surface-hover"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Edit"
                      onClick={() => setEditing(ch)}
                      className="rounded-md p-1.5 text-ink-muted hover:bg-surface-hover"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Regenerate Parameters"
                      onClick={() => regenerateChallenge(ch.id)}
                      className="rounded-md p-1.5 text-ink-muted hover:bg-surface-hover"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                    {ch.publication_status === 'draft' && (
                      <button
                        type="button"
                        title="Approve"
                        onClick={() => approveChallenge(ch.id)}
                        className="rounded-md p-1.5 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    )}
                    {ch.publication_status !== 'published' && (
                      <button
                        type="button"
                        title="Publish"
                        onClick={() => setChallengePublication(ch.id, 'published')}
                        className="rounded-md p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                      >
                        <UploadCloud className="h-4 w-4" />
                      </button>
                    )}
                    {ch.publication_status !== 'archived' && (
                      <button
                        type="button"
                        title="Archive"
                        onClick={() => setChallengePublication(ch.id, 'archived')}
                        className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-surface-hover"
                      >
                        <Archive className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Rich Challenge Inspector Modal */}
      {viewing && (
        <ChallengeInspectorModal
          challenge={viewing}
          prediction={state.difficulty_predictions.find((p) => p.challenge_id === viewing.id)}
          checks={state.quality_checks.filter((q) => q.challenge_id === viewing.id)}
          hints={state.challenge_hints
            .filter((h) => h.challenge_id === viewing.id)
            .sort((a, b) => a.sort_order - b.sort_order)}
          onClose={() => setViewing(null)}
        />
      )}

      {/* Edit Challenge Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="card-surface w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">Edit Challenge</h2>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Title</label>
              <input
                className="input-field"
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Description</label>
              <textarea
                rows={3}
                className="input-field"
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Difficulty</label>
                <select
                  className="input-field"
                  value={editing.difficulty}
                  onChange={(e) => setEditing({ ...editing, difficulty: e.target.value as DifficultyLevel })}
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Points</label>
                <input
                  type="number"
                  className="input-field"
                  value={editing.points}
                  onChange={(e) => setEditing({ ...editing, points: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  updateChallenge(editing.id, editing);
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
