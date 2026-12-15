import React, { useState, useEffect, useMemo } from 'react';
import {
  Lightbulb,
  Plus,
  Search,
  Code2,
  Copy,
  Check,
  Edit2,
  Trash2,
  X,
  ChevronDown,
  ChevronUp,
  Tag as TagIcon,
  Filter,
  Sparkles,
  BookOpen
} from 'lucide-react';
import { trickService } from '../services/api';
import { CodeEditor } from '../components/CodeEditor';
import { DeleteConfirmModal } from '../components/DeleteConfirmModal';
import { SUPPORTED_LANGUAGES, PREDEFINED_TOPICS, formatRelativeTime } from '../utils/helpers';

export const TricksPage = () => {
  const [tricks, setTricks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('All');
  const [selectedTag, setSelectedTag] = useState('All');

  // Modal state for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTrick, setEditingTrick] = useState(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formLanguage, setFormLanguage] = useState('C++');
  const [formTags, setFormTags] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Card copy states: { [trickId]: boolean }
  const [copiedMap, setCopiedMap] = useState({});

  // Expand / collapse code snippets for long code
  const [expandedCards, setExpandedCards] = useState({});

  // Fetch tricks
  const fetchTricks = async () => {
    setLoading(true);
    try {
      const res = await trickService.getTricks();
      if (res.success) {
        setTricks(res.tricks || []);
      }
    } catch (err) {
      console.error('Failed to load tricks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTricks();
  }, []);

  // Collect all unique tags from stored tricks for quick filter pills
  const allUniqueTags = useMemo(() => {
    const set = new Set();
    tricks.forEach((t) => {
      if (Array.isArray(t.tags)) {
        t.tags.forEach((tag) => set.add(tag));
      }
    });
    return Array.from(set).sort();
  }, [tricks]);

  // Filtered tricks based on search query, language, and tag
  const filteredTricks = useMemo(() => {
    return tricks.filter((trick) => {
      // Language filter
      if (selectedLanguage !== 'All' && trick.language !== selectedLanguage) {
        return false;
      }

      // Tag filter
      if (selectedTag !== 'All' && (!trick.tags || !trick.tags.includes(selectedTag))) {
        return false;
      }

      // Search query filter (matches title, description, code, or tags)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = trick.title?.toLowerCase().includes(q);
        const matchesDesc = trick.description?.toLowerCase().includes(q);
        const matchesCode = trick.code?.toLowerCase().includes(q);
        const matchesTags = trick.tags?.some((t) => t.toLowerCase().includes(q));

        if (!matchesTitle && !matchesDesc && !matchesCode && !matchesTags) {
          return false;
        }
      }

      return true;
    });
  }, [tricks, searchQuery, selectedLanguage, selectedTag]);

  // Open Add Modal
  const handleOpenAddModal = () => {
    setEditingTrick(null);
    setFormTitle('');
    setFormDescription('');
    setFormCode('');
    setFormLanguage('C++');
    setFormTags([]);
    setTagInput('');
    setFormError('');
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (trick) => {
    setEditingTrick(trick);
    setFormTitle(trick.title || '');
    setFormDescription(trick.description || '');
    setFormCode(trick.code || '');
    setFormLanguage(trick.language || 'C++');
    setFormTags(Array.isArray(trick.tags) ? [...trick.tags] : []);
    setTagInput('');
    setFormError('');
    setIsModalOpen(true);
  };

  // Close Modal
  const handleCloseModal = () => {
    if (isSubmitting) return;
    setIsModalOpen(false);
    setEditingTrick(null);
    setFormError('');
  };

  // Tag management in modal
  const handleAddTag = (tagToAdd) => {
    const clean = (tagToAdd || tagInput).trim();
    if (!clean) return;
    if (!formTags.includes(clean)) {
      setFormTags([...formTags, clean]);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove) => {
    setFormTags(formTags.filter((t) => t !== tagToRemove));
  };

  // Submit Add / Edit Form
  const handleSubmitForm = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      setFormError('Please provide a title for the trick.');
      return;
    }

    setIsSubmitting(true);
    setFormError('');

    try {
      const payload = {
        title: formTitle.trim(),
        description: formDescription.trim(),
        code: formCode,
        language: formLanguage,
        tags: formTags
      };

      if (editingTrick) {
        const res = await trickService.updateTrick(editingTrick._id, payload);
        if (res.success && res.trick) {
          setTricks((prev) =>
            prev.map((t) => (t._id === editingTrick._id ? res.trick : t))
          );
          setIsModalOpen(false);
        }
      } else {
        const res = await trickService.createTrick(payload);
        if (res.success && res.trick) {
          setTricks((prev) => [res.trick, ...prev]);
          setIsModalOpen(false);
        }
      }
    } catch (err) {
      console.error('Failed to save trick:', err);
      setFormError(err.response?.data?.message || 'Failed to save trick. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Trick
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await trickService.deleteTrick(deleteTarget._id);
      if (res.success) {
        setTricks((prev) => prev.filter((t) => t._id !== deleteTarget._id));
        setDeleteTarget(null);
      }
    } catch (err) {
      console.error('Failed to delete trick:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  // Copy code to clipboard
  const handleCopyCode = async (id, codeText) => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopiedMap((prev) => ({ ...prev, [id]: true }));
      setTimeout(() => {
        setCopiedMap((prev) => ({ ...prev, [id]: false }));
      }, 2000);
    } catch (err) {
      console.error('Failed to copy code:', err);
    }
  };

  // Toggle card code expand
  const toggleCardExpand = (id) => {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Top Banner / Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-50 border border-amber-200/70 rounded-xl text-amber-600 shadow-2xs">
              <Lightbulb className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  Known Tricks & Patterns
                </h1>
                <span className="px-2.5 py-0.5 text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded-full">
                  {tricks.length} {tricks.length === 1 ? 'Trick' : 'Tricks'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Save, organize, and quickly recall recurring algorithmic tricks, bitwise hacks, and code snippets.
              </p>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <button
          type="button"
          onClick={handleOpenAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-95 rounded-xl shadow-sm hover:shadow transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Trick</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tricks by title, description, keywords, or code..."
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Language Selector */}
          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer w-full md:w-auto"
            >
              <option value="All">All Languages</option>
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>

            {/* Tag Selector */}
            {allUniqueTags.length > 0 && (
              <select
                value={selectedTag}
                onChange={(e) => setSelectedTag(e.target.value)}
                className="text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer w-full md:w-auto"
              >
                <option value="All">All Topics</option>
                {allUniqueTags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            )}

            {(searchQuery || selectedLanguage !== 'All' || selectedTag !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedLanguage('All');
                  setSelectedTag('All');
                }}
                className="text-xs text-blue-600 hover:text-blue-800 font-medium whitespace-nowrap px-2 py-2 hover:bg-blue-50 rounded-lg transition-colors"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Quick Tag Pills if available */}
        {allUniqueTags.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-1 no-scrollbar text-xs">
            <span className="text-slate-400 text-[11px] font-medium mr-1 flex items-center gap-1">
              <Filter className="w-3 h-3" /> Filter:
            </span>
            <button
              onClick={() => setSelectedTag('All')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                selectedTag === 'All'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All
            </button>
            {allUniqueTags.map((t) => (
              <button
                key={t}
                onClick={() => setSelectedTag(t === selectedTag ? 'All' : t)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedTag === t
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Loading state */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-xl border border-slate-200 shadow-2xs">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="mt-3 text-xs text-slate-500 font-medium">Loading tricks repository...</p>
        </div>
      ) : filteredTricks.length === 0 ? (
        /* Empty State */
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center shadow-2xs">
          <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-500 mx-auto mb-3">
            <Sparkles className="w-6 h-6" />
          </div>
          {tricks.length === 0 ? (
            <>
              <h3 className="text-base font-semibold text-slate-900">No known tricks yet</h3>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto mt-1 mb-5">
                Record your favorite problem-solving tricks, mathematical formulas, bitwise hacks, or template patterns so you never forget them.
              </p>
              <button
                type="button"
                onClick={handleOpenAddModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Add Your First Trick</span>
              </button>
            </>
          ) : (
            <>
              <h3 className="text-base font-semibold text-slate-900">No tricks match your search</h3>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto mt-1 mb-4">
                Try searching with different keywords or clearing your active filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedLanguage('All');
                  setSelectedTag('All');
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors"
              >
                Clear all filters
              </button>
            </>
          )}
        </div>
      ) : (
        /* Tricks Grid / List */
        <div className="grid grid-cols-1 gap-6">
          {filteredTricks.map((trick) => {
            const isCopied = copiedMap[trick._id];
            const isExpanded = expandedCards[trick._id];
            const codeLines = trick.code ? trick.code.split('\n') : [];
            const isLongCode = codeLines.length > 14;

            return (
              <div
                key={trick._id}
                className="bg-white rounded-xl border border-slate-200 shadow-2xs hover:shadow-sm transition-all overflow-hidden flex flex-col"
              >
                {/* Trick Card Header */}
                <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-start justify-between gap-3 bg-slate-50/50">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        <Code2 className="w-3 h-3" />
                        {trick.language || 'C++'}
                      </span>
                      {Array.isArray(trick.tags) &&
                        trick.tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200"
                          >
                            <TagIcon className="w-2.5 h-2.5 text-slate-400" />
                            {tag}
                          </span>
                        ))}
                      <span className="text-[11px] text-slate-400 ml-auto sm:ml-2">
                        {formatRelativeTime(trick.createdAt)}
                      </span>
                    </div>

                    <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                      {trick.title}
                    </h2>
                  </div>

                  {/* Actions: Edit & Delete */}
                  <div className="flex items-center gap-1.5 self-end sm:self-start">
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(trick)}
                      className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors border border-transparent hover:border-blue-200"
                      title="Edit trick"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(trick)}
                      className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-transparent hover:border-rose-200"
                      title="Delete trick"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Description Body */}
                {trick.description && (
                  <div className="px-4 sm:px-5 py-3.5 text-xs sm:text-sm text-slate-700 leading-relaxed bg-white border-b border-slate-100">
                    <div className="font-semibold text-slate-500 text-[11px] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                      <BookOpen className="w-3 h-3 text-slate-400" />
                      <span>Observation & Explanation</span>
                    </div>
                    <p className="whitespace-pre-line text-slate-700 font-sans">
                      {trick.description}
                    </p>
                  </div>
                )}

                {/* Code Example Area */}
                {trick.code ? (
                  <div className="p-4 sm:p-5 bg-slate-50/70 flex-1 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                        <Code2 className="w-3.5 h-3.5 text-blue-600" />
                        <span>Code Example</span>
                        <span className="text-[11px] text-slate-400 font-normal">
                          ({codeLines.length} {codeLines.length === 1 ? 'line' : 'lines'})
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyCode(trick._id, trick.code)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-md transition-colors shadow-2xs"
                        title="Copy code to clipboard"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-600">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-slate-500" />
                            <span>Copy Code</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Code Container */}
                    <div
                      className={`relative rounded-lg border border-slate-200 bg-white overflow-hidden transition-all font-mono text-xs ${
                        !isExpanded && isLongCode ? 'max-h-64' : 'max-h-none'
                      }`}
                    >
                      <pre className="p-3.5 text-slate-800 overflow-x-auto leading-relaxed select-text font-mono text-xs sm:text-[13px] bg-slate-50/30">
                        <code>{trick.code}</code>
                      </pre>

                      {/* Gradient overlay if long and collapsed */}
                      {!isExpanded && isLongCode && (
                        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white via-white/80 to-transparent pointer-events-none" />
                      )}
                    </div>

                    {/* Expand/Collapse Toggle if code is long */}
                    {isLongCode && (
                      <button
                        type="button"
                        onClick={() => toggleCardExpand(trick._id)}
                        className="mt-2 self-center inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 transition-colors"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" />
                            <span>Show less</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" />
                            <span>Expand code ({codeLines.length} lines)</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="p-4 bg-slate-50/50 text-xs text-slate-400 italic">
                    No code snippet provided for this trick.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Trick Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/40 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl my-8 overflow-hidden animate-scaleUp flex flex-col max-h-[92vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-600">
                  <Lightbulb className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">
                    {editingTrick ? 'Edit Known Trick' : 'Add Known Trick'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Save the trick title, explanation notes, and code example.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={isSubmitting}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitForm} className="flex-1 overflow-y-auto p-6 space-y-5">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Title Input */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Trick Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Brian Kernighan’s Algorithm (n & n - 1), Fast Power, Two Pointers Cycle"
                  required
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-medium"
                />
              </div>

              {/* Tags & Language */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Language */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Programming Language
                  </label>
                  <select
                    value={formLanguage}
                    onChange={(e) => setFormLanguage(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                  >
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <option key={lang.value} value={lang.value}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Topics / Tags Input */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Topics / Tags
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTag();
                        }
                      }}
                      placeholder="Add tag (e.g. Bit Manipulation)..."
                      className="flex-1 px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddTag()}
                      className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>

              {/* Selected Tags Chips & Quick Predefined Suggestions */}
              <div>
                {formTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2.5">
                    {formTags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200"
                      >
                        <span>{t}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(t)}
                          className="hover:text-rose-600 transition-colors p-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Quick Add Suggestion Pills */}
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[11px] text-slate-400 mr-1">Suggestions:</span>
                  {[
                    'Bit Manipulation',
                    'Math',
                    'Two Pointers',
                    'Sliding Window',
                    'Binary Search',
                    'Dynamic Programming',
                    'Graphs',
                    'Arrays',
                    'Strings'
                  ]
                    .filter((s) => !formTags.includes(s))
                    .slice(0, 6)
                    .map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => handleAddTag(suggestion)}
                        className="px-2 py-0.5 rounded text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                      >
                        + {suggestion}
                      </button>
                    ))}
                </div>
              </div>

              {/* Description / Explanation Textarea */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Trick Description & Intuition
                </label>
                <textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  rows={4}
                  placeholder="Explain why this trick works, when to apply it, time/space complexity advantages, and common edge cases..."
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 leading-relaxed font-sans"
                />
              </div>

              {/* Code Editor for Code Example */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    Code Example (Code Editor)
                  </label>
                  <span className="text-[11px] text-slate-400">
                    Monaco editor with syntax highlighting
                  </span>
                </div>
                <CodeEditor
                  code={formCode}
                  language={formLanguage}
                  onChangeCode={(val) => setFormCode(val)}
                  onChangeLanguage={(lang) => setFormLanguage(lang)}
                  readOnly={false}
                  minHeight="280px"
                />
              </div>

              {/* Modal Actions Footer */}
              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-95 rounded-xl shadow-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{editingTrick ? 'Update Trick' : 'Save Trick'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Known Trick"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? This trick will be permanently removed.`}
        confirmText="Delete Trick"
        isDeleting={isDeleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default TricksPage;
