import React, { useState } from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import {
  PROMISE_STATUS_LABELS,
  formatBengaliDate,
  safeExternalUrl,
  type PromiseItem,
  type PromiseStatus,
} from '../types/civic';
import {
  createPromise,
  deletePromiseById,
  updatePromiseStatus,
} from '../lib/civicService';

interface PromiseTrackerSectionProps {
  promises: PromiseItem[];
  loading: boolean;
  isAdmin: boolean;
  onRefresh: () => void;
}

export function PromiseTrackerSection({
  promises,
  loading,
  isAdmin,
  onRefresh,
}: PromiseTrackerSectionProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState<PromiseStatus>('not_started');
  const [sourceUrl, setSourceUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleAddPromise = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (title.trim().length < 4 || department.trim().length < 2) {
      setFormError('প্রতিশ্রুতির শিরোনাম এবং দপ্তরের নাম সঠিকভাবে লিখুন।');
      return;
    }
    if (sourceUrl.trim() && !safeExternalUrl(sourceUrl)) {
      setFormError('সূত্রের লিংক অবশ্যই https:// দিয়ে শুরু হতে হবে।');
      return;
    }
    setSaving(true);
    try {
      await createPromise({
        title,
        department,
        status,
        sourceUrl,
        notes,
      });
      setTitle('');
      setDepartment('');
      setStatus('not_started');
      setSourceUrl('');
      setNotes('');
      setShowAddForm(false);
      onRefresh();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'প্রতিশ্রুতি যুক্ত করা যায়নি।',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: PromiseStatus) => {
    try {
      await updatePromiseStatus(id, nextStatus);
      onRefresh();
    } catch (err) {
      console.error('Promise update failed:', err);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deletePromiseById(id);
      onRefresh();
    } catch (err) {
      console.error('Promise delete failed:', err);
    }
  };

  const completedCount = promises.filter((p) => p.status === 'completed').length;
  const inProgressCount = promises.filter((p) => p.status === 'in_progress').length;
  const notStartedCount = promises.filter((p) => p.status === 'not_started').length;

  return (
    <section id="tracker" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold text-indigo-mid mb-1">
            জনস্বার্থ ও জবাবদিহিতা
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-indigo-deep">
            প্রতিশ্রুতি ট্র্যাকার
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-ink-muted tabular-nums">
          <span>
            মোট: <strong className="text-indigo-deep">{promises.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            সম্পন্ন: <strong className="text-status-verified">{completedCount}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            চলছে: <strong className="text-status-progress">{inProgressCount}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            শুরু হয়নি: <strong className="text-status-danger">{notStartedCount}</strong>
          </span>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-deep text-white text-xs font-semibold rounded-lg hover:bg-indigo-mid transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              নতুন প্রতিশ্রুতি
            </button>
          )}
        </div>
      </div>

      {/* Admin Add Form */}
      {isAdmin && showAddForm && (
        <form
          onSubmit={handleAddPromise}
          className="bg-surface border border-line rounded-xl p-6 mb-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="প্রতিশ্রুতির শিরোনাম *"
              maxLength={200}
              required
              className="sm:col-span-2 h-11 px-3.5 bg-surface border border-line-strong rounded-lg text-sm text-ink"
            />
            <input
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="দপ্তর (যেমন: স্বাস্থ্য দপ্তর) *"
              maxLength={80}
              required
              className="h-11 px-3.5 bg-surface border border-line-strong rounded-lg text-sm text-ink"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as PromiseStatus)}
              className="h-11 px-3 bg-surface border border-line-strong rounded-lg text-sm text-ink"
            >
              <option value="not_started">শুরু হয়নি</option>
              <option value="in_progress">চলছে</option>
              <option value="completed">সম্পন্ন</option>
            </select>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="সরকারি সূত্র বা সংবাদ লিংক (https://…)"
              maxLength={500}
              className="h-11 px-3.5 bg-surface border border-line-strong rounded-lg text-sm text-ink"
            />
          </div>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="সংক্ষিপ্ত মন্তব্য বা বর্তমান অগ্রগতি"
            maxLength={600}
            className="w-full h-11 px-3.5 bg-surface border border-line-strong rounded-lg text-sm text-ink"
          />
          {formError && <p className="text-xs text-status-danger">{formError}</p>}
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-marigold text-indigo-deep text-sm font-bold rounded-lg hover:bg-marigold-hover cursor-pointer"
            >
              {saving ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষণ করুন'}
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-sm text-ink-muted hover:text-ink cursor-pointer"
            >
              বাতিল
            </button>
          </div>
        </form>
      )}

      {/* Clean Institutional Table */}
      <div className="bg-surface border border-line rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-indigo-deep text-white text-xs sm:text-sm">
                <th className="py-3.5 px-5 font-semibold">প্রতিশ্রুতি ও বিবরণ</th>
                <th className="py-3.5 px-4 font-semibold whitespace-nowrap">দপ্তর</th>
                <th className="py-3.5 px-4 font-semibold whitespace-nowrap">অবস্থা</th>
                <th className="py-3.5 px-4 font-semibold whitespace-nowrap">সর্বশেষ হালনাগাদ</th>
                {isAdmin && (
                  <th className="py-3.5 px-4 font-semibold text-right whitespace-nowrap">
                    পরিচালনা
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 5 : 4} className="py-8 px-5 text-center text-ink-muted">
                    প্রতিশ্রুতির তালিকা লোড হচ্ছে…
                  </td>
                </tr>
              ) : promises.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 5 : 4} className="py-10 px-5 text-center text-ink-muted">
                    এখনো কোনো প্রতিশ্রুতি যুক্ত করা হয়নি। যাচাইকৃত সরকারি ঘোষণা ও সূত্র এখানে হালনাগাদ করা হবে।
                  </td>
                </tr>
              ) : (
                promises.map((item) => {
                  const statusMeta = PROMISE_STATUS_LABELS[item.status];
                  const sourceHref = safeExternalUrl(item.sourceUrl);
                  return (
                    <tr key={item.id} className="hover:bg-paper/60 transition-colors align-top">
                      <td className="py-4 px-5 min-w-[240px]">
                        <div className="font-semibold text-indigo-deep mb-0.5">
                          {item.title}
                        </div>
                        {item.notes && (
                          <div className="text-xs text-ink-muted leading-relaxed">
                            {item.notes}
                          </div>
                        )}
                        {sourceHref && (
                          <a
                            href={sourceHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-mid hover:underline mt-1.5"
                          >
                            সূত্র দেখুন
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </td>
                      <td className="py-4 px-4 text-ink-muted whitespace-nowrap">
                        {item.department}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 rounded text-xs font-semibold ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-xs text-ink-subtle tabular-nums whitespace-nowrap">
                        {formatBengaliDate(item.updatedAt)}
                      </td>
                      {isAdmin && (
                        <td className="py-4 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <select
                              aria-label={`${item.title} অবস্থা পরিবর্তন`}
                              value={item.status}
                              onChange={(e) => {
                                void handleStatusChange(
                                  item.id,
                                  e.target.value as PromiseStatus,
                                );
                              }}
                              className="h-8 px-2 bg-surface border border-line-strong rounded text-xs text-ink"
                            >
                              <option value="not_started">শুরু হয়নি</option>
                              <option value="in_progress">চলছে</option>
                              <option value="completed">সম্পন্ন</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                void handleDelete(item.id);
                              }}
                              aria-label="প্রতিশ্রুতি মুছে ফেলুন"
                              className="p-1.5 text-status-danger hover:bg-status-danger-bg rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="mt-4 text-xs text-ink-muted leading-relaxed">
        নমুনা চিহ্নিত তথ্যগুলো প্রদর্শনের জন্য। আসল প্রতিশ্রুতি ও নির্ভরযোগ্য সরকারি সূত্র যাচাই করে হালনাগাদ করা হয়।
      </p>
    </section>
  );
}
