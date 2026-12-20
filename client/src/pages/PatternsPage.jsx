import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  X,
  Plus,
  Save,
  Layers,
  FileText,
  ArrowRight,
  CheckCircle2,
  List
} from 'lucide-react';
import { problemService, patternService } from '../services/api';
import { DifficultyBadge } from '../components/DifficultyBadge';
import { PlatformBadge } from '../components/PlatformBadge';

export const PatternsPage = () => {
  const [problems, setProblems] = useState([]);
  const [savedDescriptions, setSavedDescriptions] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal: View scrollable problems list for a pattern
  const [listModalPattern, setListModalPattern] = useState(null);

  // Modal: View/Edit & save pattern description
  const [descModalPattern, setDescModalPattern] = useState(null);
  const [descDraft, setDescDraft] = useState('');
  const [savingDesc, setSavingDesc] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  // Modal: Add new standalone pattern card
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newPatternName, setNewPatternName] = useState('');
  const [newPatternDesc, setNewPatternDesc] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [probRes, patRes] = await Promise.all([
        problemService.getProblems({ limit: 1000 }),
        patternService.getPatterns().catch(() => ({ success: true, patterns: {} }))
      ]);
      if (probRes?.success) {
        setProblems(probRes.problems || []);
      }
      if (patRes?.success && patRes.patterns) {
        setSavedDescriptions(patRes.patterns);
      }
    } catch (err) {
      console.error('Failed to load patterns data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Group problems by every topic and custom tag, and include any saved standalone patterns
  const patternsList = useMemo(() => {
    const map = new Map();

    const ensureEntry = (name, type = 'Pattern') => {
      if (!map.has(name)) {
        map.set(name, {
          name,
          type,
          problems: [],
          description: savedDescriptions[name]?.description || '',
          updatedAt: savedDescriptions[name]?.updatedAt || null
        });
      }
      return map.get(name);
    };

    problems.forEach((prob) => {
      const seenForProblem = new Set();

      (prob.topics || []).forEach((topic) => {
        const clean = (topic || '').trim();
        if (!clean || clean === 'Other' || seenForProblem.has(clean)) return;
        seenForProblem.add(clean);
        ensureEntry(clean, 'Pattern').problems.push(prob);
      });

      (prob.customTags || []).forEach((tag) => {
        const clean = (tag || '').trim();
        if (!clean || seenForProblem.has(clean)) return;
        seenForProblem.add(clean);
        ensureEntry(clean, 'Tag').problems.push(prob);
      });
    });

    // Include saved pattern notes even if they have 0 problems yet
    Object.entries(savedDescriptions).forEach(([name, meta]) => {
      if (!name.trim()) return;
      const entry = ensureEntry(name, 'Pattern');
      entry.description = meta?.description || '';
      entry.updatedAt = meta?.updatedAt || null;
    });

    const arr = Array.from(map.values()).sort((a, b) => {
      if (b.problems.length !== a.problems.length) {
        return b.problems.length - a.problems.length;
      }
      return a.name.localeCompare(b.name);
    });

    const q = searchQuery.trim().toLowerCase();
    if (!q) return arr;

    return arr.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.problems.some((prob) => prob.title?.toLowerCase().includes(q))
    );
  }, [problems, savedDescriptions, searchQuery]);

  const openDescriptionModal = (pattern) => {
    setDescModalPattern(pattern);
    setDescDraft(pattern.description || '');
    setSavedBanner(false);
  };

  const handleSaveDescription = async (e) => {
    e.preventDefault();
    if (!descModalPattern) return;
    setSavingDesc(true);
    setSavedBanner(false);
    try {
      const res = await patternService.savePatternDescription(
        descModalPattern.name,
        descDraft
      );
      if (res?.success) {
        setSavedDescriptions(res.patterns || {});
        setDescModalPattern((prev) =>
          prev ? { ...prev, description: descDraft } : null
        );
        setSavedBanner(true);
        setTimeout(() => setSavedBanner(false), 1800);
      }
    } catch (err) {
      console.error('Failed to save pattern description:', err);
    } finally {
      setSavingDesc(false);
    }
  };

  const handleCreatePattern = async (e) => {
    e.preventDefault();
    const trimmed = newPatternName.trim();
    if (!trimmed) return;
    try {
      const res = await patternService.savePatternDescription(
        trimmed,
        newPatternDesc
      );
      if (res?.success) {
        setSavedDescriptions(res.patterns || {});
        setNewPatternName('');
        setNewPatternDesc('');
        setIsAddOpen(false);
      }
    } catch (err) {
      console.error('Failed to create pattern:', err);
    }
  };

  // Close modals on Escape
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setListModalPattern(null);
        setDescModalPattern(null);
        setIsAddOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="space-y-6 pb-12 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-light tracking-[-0.03em] text-[#f3f0eb]">
            Patterns &amp; <span className="italic font-normal text-white">notes.</span>
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1.5 max-w-xl">
            Click a pattern&apos;s problem count to browse all questions inside it,
            or click its description area to write and save what the pattern is.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-[#f25c19] hover:bg-[#ff6d2c] text-white text-xs sm:text-sm font-medium transition-colors self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Pattern</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search patterns, descriptions, or problem titles..."
          className="w-full pl-10 pr-8 py-2.5 text-xs sm:text-sm rounded-xl border border-white/10 bg-[#111111] text-[#f3f0eb] placeholder:text-neutral-600 focus:outline-none focus:border-[#f25c19]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Pattern Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-56 bg-[#111111] border border-white/10 rounded-2xl" />
          ))}
        </div>
      ) : patternsList.length === 0 ? (
        <div className="p-12 text-center bg-[#111111] border border-dashed border-white/15 rounded-2xl space-y-3">
          <Layers className="w-8 h-8 text-neutral-600 mx-auto" />
          <p className="text-sm font-medium text-[#f3f0eb]">
            {searchQuery ? 'No matching patterns found' : 'No patterns yet'}
          </p>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto">
            Add problems with topics or custom tags, or create a pattern card manually to save notes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {patternsList.map((pattern) => {
            const count = pattern.problems.length;
            const previewProblems = pattern.problems.slice(0, 3);
            return (
              <article
                key={pattern.name}
                className="flex flex-col justify-between bg-[#111111] border border-white/10 hover:border-white/25 rounded-2xl p-5 transition-colors"
              >
                {/* Top: Name & Clickable Problem Count */}
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                        {pattern.type === 'Tag' ? '#custom tag' : 'pattern'}
                      </span>
                      <h2 className="text-lg font-medium text-[#f3f0eb] truncate mt-0.5">
                        {pattern.name}
                      </h2>
                    </div>

                    {/* Clicking count opens scrollable questions popup */}
                    <button
                      type="button"
                      onClick={() => setListModalPattern(pattern)}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1a1a1a] hover:bg-[#f25c19] text-[#f3f0eb] hover:text-white border border-white/15 hover:border-[#f25c19] text-xs font-mono transition-colors cursor-pointer"
                      title="Click to view all questions in this pattern"
                    >
                      <List className="w-3 h-3" />
                      <span>
                        {count} {count === 1 ? 'problem' : 'problems'}
                      </span>
                    </button>
                  </div>

                  {/* Preview of problems in this pattern */}
                  <div className="space-y-1.5 mb-4">
                    {previewProblems.length === 0 ? (
                      <p className="text-xs text-neutral-600 italic py-1">
                        No problems tagged with this pattern yet.
                      </p>
                    ) : (
                      previewProblems.map((prob) => (
                        <Link
                          key={prob._id}
                          to={`/problems/${prob._id}`}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0b0b0b] hover:bg-[#191919] border border-white/[0.06] text-xs transition-colors"
                        >
                          <span className="truncate text-neutral-300">
                            <span className="font-mono text-neutral-500 mr-1.5">
                              #{prob.problemNumber}
                            </span>
                            {prob.title}
                          </span>
                          <ArrowRight className="w-3 h-3 text-neutral-600 shrink-0" />
                        </Link>
                      ))
                    )}
                    {count > 3 && (
                      <button
                        type="button"
                        onClick={() => setListModalPattern(pattern)}
                        className="text-[11px] font-mono text-[#fb923c] hover:underline px-1 pt-0.5 cursor-pointer"
                      >
                        + {count - 3} more — view all
                      </button>
                    )}
                  </div>
                </div>

                {/* Clickable Description Section (opens edit/save popup) */}
                <button
                  type="button"
                  onClick={() => openDescriptionModal(pattern)}
                  className="w-full text-left p-3.5 rounded-xl bg-[#0b0b0b] hover:bg-[#161616] border border-white/10 hover:border-[#f25c19]/50 transition-colors cursor-pointer group"
                  title="Click to write or edit description"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-neutral-500 group-hover:text-[#fb923c] transition-colors">
                      <FileText className="w-3 h-3" />
                      <span>Description</span>
                    </span>
                    <span className="font-mono text-[10px] text-neutral-600 group-hover:text-neutral-300">
                      {pattern.description ? 'edit' : 'add'}
                    </span>
                  </div>
                  <p
                    className={`text-xs leading-relaxed line-clamp-2 ${
                      pattern.description ? 'text-neutral-300' : 'text-neutral-600 italic'
                    }`}
                  >
                    {pattern.description || 'Click here to write what this pattern is and when to use it...'}
                  </p>
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal 1: Scrollable Questions List for Selected Pattern */}
      {listModalPattern && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setListModalPattern(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-[#0f0f0f] border border-white/15 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[80vh]"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-wider text-neutral-500">
                  Pattern Questions
                </p>
                <h3 className="text-xl font-medium text-[#f3f0eb] mt-0.5">
                  {listModalPattern.name}{' '}
                  <span className="font-mono text-xs text-[#fb923c] ml-1.5">
                    ({listModalPattern.problems.length})
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setListModalPattern(null)}
                className="p-2 rounded-full text-neutral-500 hover:text-white hover:bg-white/5 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
              {listModalPattern.problems.length === 0 ? (
                <div className="py-12 text-center text-xs text-neutral-500">
                  No problems assigned to this pattern yet.
                </div>
              ) : (
                listModalPattern.problems.map((prob) => (
                  <Link
                    key={prob._id}
                    to={`/problems/${prob._id}`}
                    onClick={() => setListModalPattern(null)}
                    className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#141414] hover:bg-[#1c1c1c] border border-white/10 hover:border-white/25 transition-colors"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-neutral-500 shrink-0">
                          #{prob.problemNumber}
                        </span>
                        <span className="text-sm font-medium text-[#f3f0eb] truncate">
                          {prob.title}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <PlatformBadge
                          platform={prob.platform}
                          customPlatformName={prob.customPlatformName}
                          size="xs"
                        />
                        <DifficultyBadge difficulty={prob.difficulty} size="xs" />
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-neutral-500 shrink-0" />
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Edit & Save Pattern Description */}
      {descModalPattern && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setDescModalPattern(null)}
        >
          <form
            onSubmit={handleSaveDescription}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-[#0f0f0f] border border-white/15 rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-wider text-neutral-500">
                  Pattern Description
                </p>
                <h3 className="text-xl font-medium text-[#f3f0eb] mt-0.5">
                  {descModalPattern.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDescModalPattern(null)}
                className="p-2 rounded-full text-neutral-500 hover:text-white hover:bg-white/5 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <textarea
                rows={8}
                value={descDraft}
                onChange={(e) => setDescDraft(e.target.value)}
                placeholder="Write what this pattern is, how to recognize it, key invariants, or a reusable template..."
                autoFocus
                className="w-full p-4 rounded-xl border border-white/10 bg-[#0b0b0b] text-sm text-[#f3f0eb] placeholder:text-neutral-600 focus:outline-none focus:border-[#f25c19] leading-relaxed resize-y"
              />

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-mono text-emerald-400 flex items-center gap-1.5 min-h-[20px]">
                  {savedBanner && (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Saved to vault</span>
                    </>
                  )}
                </span>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDescModalPattern(null)}
                    className="px-4 py-2 rounded-full text-xs font-medium text-neutral-300 border border-white/15 hover:bg-white/5 transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={savingDesc}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#f25c19] hover:bg-[#ff6d2c] text-white text-xs font-medium transition-colors disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingDesc ? 'Saving...' : 'Save Description'}</span>
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal 3: Create Standalone Pattern */}
      {isAddOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setIsAddOpen(false)}
        >
          <form
            onSubmit={handleCreatePattern}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#0f0f0f] border border-white/15 rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <h3 className="text-lg font-medium text-[#f3f0eb]">New Pattern Card</h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="p-2 rounded-full text-neutral-500 hover:text-white hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block font-mono text-[10.5px] uppercase tracking-wider text-neutral-500 mb-1.5">
                  Pattern Name
                </label>
                <input
                  type="text"
                  required
                  value={newPatternName}
                  onChange={(e) => setNewPatternName(e.target.value)}
                  placeholder="e.g. Sliding Window, Binary Search on Answer"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-white/10 bg-[#0b0b0b] text-[#f3f0eb] placeholder:text-neutral-600 focus:outline-none focus:border-[#f25c19]"
                />
              </div>
              <div>
                <label className="block font-mono text-[10.5px] uppercase tracking-wider text-neutral-500 mb-1.5">
                  Description <span className="text-neutral-600">(optional)</span>
                </label>
                <textarea
                  rows={5}
                  value={newPatternDesc}
                  onChange={(e) => setNewPatternDesc(e.target.value)}
                  placeholder="Explain when this pattern applies and the core idea..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-white/10 bg-[#0b0b0b] text-[#f3f0eb] placeholder:text-neutral-600 focus:outline-none focus:border-[#f25c19]"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 rounded-full text-xs font-medium text-neutral-300 border border-white/15 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#f25c19] hover:bg-[#ff6d2c] text-white text-xs font-medium"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Create Pattern</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
