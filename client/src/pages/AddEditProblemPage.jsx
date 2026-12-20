import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  HelpCircle,
  Code2,
  AlertCircle,
  Calendar,
  ArrowDown
} from 'lucide-react';
import { problemService } from '../services/api';
import { TopicSelector } from '../components/TopicSelector';
import { SynchronizedVariantTabs } from '../components/SynchronizedVariantTabs';
import { CodeEditor } from '../components/CodeEditor';
import {
  SUPPORTED_PLATFORMS,
  SUPPORTED_LANGUAGES,
  isVariantFilled
} from '../utils/helpers';

const FILE_TABS = [
  { id: 'sec-info', label: 'Problem', file: 'info.md', comment: '// problem info & metadata' },
  { id: 'sec-topics', label: 'Topics', file: 'tags.json', comment: '// algorithms, data structures & custom tags' },
  { id: 'sec-code', label: 'Approaches', file: 'code.tsx', comment: '// synchronized variants & implementation' },
  { id: 'sec-notes', label: 'Confusion', file: 'notes.md', comment: '// traps, edge cases & revision observations' }
];

const GutterLine = ({ num, children, className = '' }) => (
  <div className={`grid grid-cols-[2.25rem_1fr] gap-3 sm:gap-4 items-start ${className}`}>
    <span className="font-mono text-[11px] text-neutral-600 select-none text-right pt-2.5">
      {num}
    </span>
    <div className="min-w-0">{children}</div>
  </div>
);

export const AddEditProblemPage = () => {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();

  // Scroll-spy active file tab state
  const [activeTabId, setActiveTabId] = useState(FILE_TABS[0].id);
  const sectionRefs = useRef({});
  const lockSpyUntilRef = useRef(0);

  // Basic Details state
  const [title, setTitle] = useState('');
  const [problemNumber, setProblemNumber] = useState('');
  const [platform, setPlatform] = useState('LeetCode');
  const [customPlatformName, setCustomPlatformName] = useState('');
  const [problemUrl, setProblemUrl] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [language, setLanguage] = useState('C++');
  const [firstSolveStatus, setFirstSolveStatus] = useState('');
  const [firstSolvedAt, setFirstSolvedAt] = useState(
    new Date().toISOString().split('T')[0]
  );

  // Topics & Custom Tags
  const [selectedTopics, setSelectedTopics] = useState([]);
  const [selectedCustomTags, setSelectedCustomTags] = useState([]);

  // Confusion Notes
  const [confusionNotes, setConfusionNotes] = useState('');

  // Approach Variants
  const [approaches, setApproaches] = useState([
    {
      id: 'var-1',
      name: 'Brute Force',
      explanation: '',
      code: '',
      language: 'C++',
      timeComplexity: '',
      spaceComplexity: '',
      notes: ''
    },
    {
      id: 'var-2',
      name: 'Better',
      explanation: '',
      code: '',
      language: 'C++',
      timeComplexity: '',
      spaceComplexity: '',
      notes: ''
    },
    {
      id: 'var-3',
      name: 'Optimal',
      explanation: '',
      code: '',
      language: 'C++',
      timeComplexity: '',
      spaceComplexity: '',
      notes: ''
    }
  ]);
  const [activeVariantId, setActiveVariantId] = useState('var-1');

  // Form submission & loading states
  const [loading, setLoading] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  // Load problem details if in edit mode
  useEffect(() => {
    if (!isEditMode) return;

    const loadProblem = async () => {
      try {
        setLoading(true);
        const res = await problemService.getProblemById(id);
        if (res.success && res.problem) {
          const p = res.problem;
          setTitle(p.title || '');
          setProblemNumber(p.problemNumber || '');
          setPlatform(p.platform || 'LeetCode');
          setCustomPlatformName(p.customPlatformName || '');
          setProblemUrl(p.problemUrl || '');
          setDifficulty(p.difficulty || 'Medium');
          setLanguage(p.language || 'C++');
          setFirstSolveStatus(p.firstSolveStatus || '');
          if (p.firstSolvedAt) {
            setFirstSolvedAt(new Date(p.firstSolvedAt).toISOString().split('T')[0]);
          }
          setSelectedTopics(p.topics || []);
          setSelectedCustomTags(p.customTags || []);
          setConfusionNotes(p.confusionNotes || '');

          if (p.approaches && p.approaches.length > 0) {
            const filled = p.approaches.filter(isVariantFilled);
            const toSet = filled.length > 0 ? filled : [p.approaches[0]];
            setApproaches(toSet);
            setActiveVariantId(toSet[0].id);
          }
        }
      } catch (err) {
        console.error('Error loading problem for edit:', err);
        setErrorMessage('Failed to load problem data.');
      } finally {
        setLoading(false);
      }
    };

    loadProblem();
  }, [id, isEditMode]);

  // Automatic scroll-spy: switches active sticky file tab as user scrolls sections
  useEffect(() => {
    if (loading) return;
    const scroller = document.getElementById('gv-main-scroll') || window;

    const computeActiveSection = () => {
      if (Date.now() < lockSpyUntilRef.current) return;

      const isWindow = scroller === window;
      const containerTop = isWindow ? 0 : scroller.getBoundingClientRect().top;
      const containerHeight = isWindow ? window.innerHeight : scroller.clientHeight;
      const scrollTop = isWindow ? window.scrollY : scroller.scrollTop;
      const maxScroll = isWindow
        ? document.documentElement.scrollHeight - window.innerHeight
        : scroller.scrollHeight - scroller.clientHeight;

      // If scrolled near very bottom, activate last file tab
      if (maxScroll > 20 && scrollTop >= maxScroll - 24) {
        setActiveTabId(FILE_TABS[FILE_TABS.length - 1].id);
        return;
      }

      // Trigger line slightly below sticky header
      const triggerY = containerTop + Math.min(180, containerHeight * 0.28);
      let current = FILE_TABS[0].id;

      for (const tab of FILE_TABS) {
        const el = sectionRefs.current[tab.id];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= triggerY) {
          current = tab.id;
        }
      }
      setActiveTabId(current);
    };

    computeActiveSection();
    scroller.addEventListener('scroll', computeActiveSection, { passive: true });
    window.addEventListener('resize', computeActiveSection);
    return () => {
      scroller.removeEventListener('scroll', computeActiveSection);
      window.removeEventListener('resize', computeActiveSection);
    };
  }, [loading]);

  const scrollToSection = useCallback((tabId) => {
    setActiveTabId(tabId);
    lockSpyUntilRef.current = Date.now() + 650;
    const el = sectionRefs.current[tabId];
    const scroller = document.getElementById('gv-main-scroll');
    if (el && scroller) {
      const targetTop =
        el.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop -
        72;
      scroller.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
    } else if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  // Variant handlers
  const updateActiveVariant = (field, value) => {
    setApproaches((prev) =>
      prev.map((app) => (app.id === activeVariantId ? { ...app, [field]: value } : app))
    );
  };

  const handleAddVariant = (name) => {
    const newVariant = {
      id: `var-${Date.now()}`,
      name,
      explanation: '',
      code: '',
      language: language || 'C++',
      timeComplexity: '',
      spaceComplexity: '',
      notes: ''
    };
    setApproaches((prev) => [...prev, newVariant]);
    setActiveVariantId(newVariant.id);
  };

  const handleRenameVariant = (variantId, newName) => {
    setApproaches((prev) =>
      prev.map((app) => (app.id === variantId ? { ...app, name: newName } : app))
    );
  };

  const handleDeleteVariant = (variantId) => {
    if (approaches.length <= 1) return;
    const remaining = approaches.filter((app) => app.id !== variantId);
    setApproaches(remaining);
    if (activeVariantId === variantId) {
      setActiveVariantId(remaining[0].id);
    }
  };

  // Submission handler
  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMessage(null);

    if (!title.trim()) {
      setErrorMessage('Problem title is required.');
      scrollToSection('sec-info');
      return;
    }
    if (!problemNumber.toString().trim()) {
      setErrorMessage('Question number / identifier is required.');
      scrollToSection('sec-info');
      return;
    }
    if (platform === 'Other' && !customPlatformName.trim()) {
      setErrorMessage('Custom platform name is required when platform is Other.');
      scrollToSection('sec-info');
      return;
    }

    try {
      setSubmitting(true);
      const filledApproaches = approaches.filter(isVariantFilled);
      const approachesToSave =
        filledApproaches.length > 0
          ? filledApproaches
          : [approaches.find((a) => a.id === activeVariantId) || approaches[0]];

      const payload = {
        title: title.trim(),
        problemNumber: problemNumber.toString().trim(),
        platform,
        customPlatformName: platform === 'Other' ? customPlatformName.trim() : '',
        problemUrl: problemUrl.trim(),
        difficulty,
        topics: selectedTopics,
        customTags: selectedCustomTags,
        language,
        firstSolveStatus: firstSolveStatus.trim(),
        firstSolvedAt: new Date(firstSolvedAt),
        confusionNotes,
        approaches: approachesToSave
      };

      const res = isEditMode
        ? await problemService.updateProblem(id, payload)
        : await problemService.createProblem(payload);

      if (res.success && res.problem) {
        navigate(`/problems/${res.problem._id}`);
      }
    } catch (err) {
      console.error('Error saving problem:', err);
      const msg =
        err.response?.data?.message || 'Failed to save problem. Please check input values.';
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto space-y-6 animate-pulse">
        <div className="h-20 bg-[#111111] rounded-xl border border-white/10" />
        <div className="h-96 bg-[#111111] rounded-xl border border-white/10" />
      </div>
    );
  }

  const activeVariant =
    approaches.find((a) => a.id === activeVariantId) || approaches[0] || {};
  const activeTabIndex = FILE_TABS.findIndex((t) => t.id === activeTabId);
  const activeTab = FILE_TABS[Math.max(0, activeTabIndex)];
  const nextTab = FILE_TABS[activeTabIndex + 1] || null;

  return (
    <div className="max-w-6xl mx-auto pb-16">
      {/* Editorial Header (matches Image 1: "// selected work" / "Selected work." / "// one file per project") */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div className="flex items-start gap-3.5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mt-4 p-2 rounded-full text-neutral-400 hover:text-white hover:bg-white/5 border border-white/10 hover:border-white/25 transition-colors"
            title="Go back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-editorial text-3xl sm:text-5xl font-light tracking-[-0.03em] text-[#f3f0eb] leading-none">
              {isEditMode ? 'Update ' : 'Selected '}
              <span className="italic font-normal text-white">
                {isEditMode ? 'entry.' : 'problem.'}
              </span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium text-white bg-[#f25c19] hover:bg-[#ff6d2c] rounded-full transition-colors disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>
              {submitting ? 'Saving...' : isEditMode ? 'Update Problem' : 'Save Problem'}
            </span>
          </button>
        </div>
      </div>

      {/* Error alert if any */}
      {errorMessage && (
        <div className="mb-5 bg-[#1b0e0e] border border-rose-500/40 rounded-xl p-4 flex items-center gap-3 text-rose-300 text-xs sm:text-sm font-mono">
          <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* IDE File-Tab Window Container (Image 1 design) */}
      <form onSubmit={handleSubmit} className="rounded-xl border border-white/10 bg-[#0f0f0f] overflow-visible">
        {/* Sticky Top File Tabs Bar — Automatically switches as user scrolls */}
        <div className="sticky -top-4 sm:-top-6 lg:-top-8 z-30 flex items-stretch overflow-x-auto bg-[#0b0b0b] border-b border-white/10 rounded-t-xl">
          {FILE_TABS.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => scrollToSection(tab.id)}
                className={`relative flex-1 min-w-[148px] px-4 py-3.5 text-left border-r last:border-r-0 border-white/10 transition-colors font-mono text-[11.5px] sm:text-xs flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#121212] text-white'
                    : 'bg-[#0b0b0b] text-neutral-500 hover:text-neutral-300 hover:bg-[#101010]'
                }`}
              >
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#f25c19] shrink-0" />
                )}
                <span className={isActive ? 'font-medium text-white' : 'text-neutral-500'}>
                  {tab.label}
                </span>
                <span className={isActive ? 'text-neutral-400' : 'text-neutral-600'}>
                  {tab.file}
                </span>
                {isActive && (
                  <span className="absolute bottom-[-1px] left-0 right-0 h-[1px] bg-[#121212]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Section 1: Problem Info (info.md) */}
        <section
          id="sec-info"
          ref={(el) => (sectionRefs.current['sec-info'] = el)}
          className="scroll-mt-24 border-b border-white/10 bg-[#121212]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left IDE Summary Column */}
            <div className="lg:col-span-4 p-6 sm:p-7 border-b lg:border-b-0 lg:border-r border-white/10 space-y-5">
              <p className="font-mono text-[11px] text-neutral-500">
                // 01 • info.md
              </p>
              <h2 className="font-editorial text-2xl sm:text-[26px] font-light tracking-[-0.02em] leading-snug text-[#f3f0eb]">
                identifiers, source
                <br />
                &amp; <span className="italic text-white">first solve</span>
              </h2>
              <p className="text-xs leading-relaxed text-neutral-500">
                Record the core question title, platform identifier, difficulty,
                primary language, and whether you cracked it independently.
              </p>
              <div className="pt-2 space-y-2 font-mono text-[11px] text-neutral-400 border-t border-white/[0.06]">
                <div className="flex justify-between">
                  <span className="text-neutral-600">platform</span>
                  <span>{platform === 'Other' ? customPlatformName || 'Other' : platform}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-600">difficulty</span>
                  <span className={difficulty === 'Hard' ? 'text-rose-400' : difficulty === 'Easy' ? 'text-emerald-400' : 'text-[#fb923c]'}>
                    {difficulty}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-600">language</span>
                  <span>{language}</span>
                </div>
              </div>
            </div>

            {/* Right Line-Numbered Form Inputs */}
            <div className="lg:col-span-8 p-6 sm:p-7 space-y-4">
              <GutterLine num={1}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block font-mono text-[10.5px] text-neutral-500 uppercase tracking-wider mb-1.5">
                      Problem Title <span className="text-[#f25c19]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Trapping Rain Water, Two Sum"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full text-sm rounded-lg border border-white/10 bg-[#0b0b0b] px-3.5 py-2.5 text-[#f3f0eb] placeholder:text-neutral-600 focus:outline-none focus:border-[#f25c19]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10.5px] text-neutral-500 uppercase tracking-wider mb-1.5">
                      Identifier <span className="text-[#f25c19]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="42, CSES-1068"
                      value={problemNumber}
                      onChange={(e) => setProblemNumber(e.target.value)}
                      className="w-full text-sm font-mono rounded-lg border border-white/10 bg-[#0b0b0b] px-3.5 py-2.5 text-[#f3f0eb] placeholder:text-neutral-600 focus:outline-none focus:border-[#f25c19]"
                    />
                  </div>
                </div>
              </GutterLine>

              <GutterLine num={2}>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div>
                    <label className="block font-mono text-[10.5px] text-neutral-500 uppercase tracking-wider mb-1.5">
                      Platform
                    </label>
                    <select
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value)}
                      className="w-full text-sm rounded-lg border border-white/10 bg-[#0b0b0b] px-3 py-2.5 text-[#f3f0eb] focus:outline-none focus:border-[#f25c19]"
                    >
                      {SUPPORTED_PLATFORMS.map((plat) => (
                        <option key={plat} value={plat}>
                          {plat}
                        </option>
                      ))}
                    </select>
                  </div>

                  {platform === 'Other' && (
                    <div>
                      <label className="block font-mono text-[10.5px] text-neutral-500 uppercase tracking-wider mb-1.5">
                        Custom Name <span className="text-[#f25c19]">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="SPOJ, HackerRank"
                        value={customPlatformName}
                        onChange={(e) => setCustomPlatformName(e.target.value)}
                        className="w-full text-sm rounded-lg border border-white/10 bg-[#0b0b0b] px-3 py-2.5 text-[#f3f0eb] focus:outline-none focus:border-[#f25c19]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block font-mono text-[10.5px] text-neutral-500 uppercase tracking-wider mb-1.5">
                      Difficulty
                    </label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                      className="w-full text-sm rounded-lg border border-white/10 bg-[#0b0b0b] px-3 py-2.5 text-[#f3f0eb] focus:outline-none focus:border-[#f25c19]"
                    >
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                      <option value="Unknown">Unknown</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-mono text-[10.5px] text-neutral-500 uppercase tracking-wider mb-1.5">
                      Language
                    </label>
                    <select
                      value={language}
                      onChange={(e) => {
                        setLanguage(e.target.value);
                        updateActiveVariant('language', e.target.value);
                      }}
                      className="w-full text-sm rounded-lg border border-white/10 bg-[#0b0b0b] px-3 py-2.5 text-[#f3f0eb] focus:outline-none focus:border-[#f25c19]"
                    >
                      {SUPPORTED_LANGUAGES.map((lang) => (
                        <option key={lang.value} value={lang.value}>
                          {lang.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-mono text-[10.5px] text-neutral-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-neutral-500" />
                      <span>Solved Date</span>
                    </label>
                    <input
                      type="date"
                      value={firstSolvedAt}
                      onChange={(e) => setFirstSolvedAt(e.target.value)}
                      className="w-full text-sm rounded-lg border border-white/10 bg-[#0b0b0b] px-3 py-2 text-[#f3f0eb] focus:outline-none focus:border-[#f25c19]"
                    />
                  </div>
                </div>
              </GutterLine>

              <GutterLine num={3}>
                <label className="block font-mono text-[10.5px] text-neutral-500 uppercase tracking-wider mb-1.5">
                  Problem URL <span className="text-neutral-600 font-normal">(optional)</span>
                </label>
                <input
                  type="url"
                  placeholder="https://leetcode.com/problems/trapping-rain-water/"
                  value={problemUrl}
                  onChange={(e) => setProblemUrl(e.target.value)}
                  className="w-full text-sm font-mono rounded-lg border border-white/10 bg-[#0b0b0b] px-3.5 py-2.5 text-[#f3f0eb] placeholder:text-neutral-600 focus:outline-none focus:border-[#f25c19]"
                />
              </GutterLine>

              <GutterLine num={4}>
                <label className="block font-mono text-[10.5px] text-neutral-500 uppercase tracking-wider mb-1.5">
                  First Solve Self-Assessment
                </label>
                <input
                  type="text"
                  placeholder="Solved independently without hints, or needed a nudge on the DP transition..."
                  value={firstSolveStatus}
                  onChange={(e) => setFirstSolveStatus(e.target.value)}
                  className="w-full text-sm rounded-lg border border-white/10 bg-[#0b0b0b] px-3.5 py-2.5 text-[#f3f0eb] placeholder:text-neutral-600 focus:outline-none focus:border-[#f25c19]"
                />
              </GutterLine>
            </div>
          </div>
        </section>

        {/* Section 2: Topics & Custom Tags (tags.json) */}
        <section
          id="sec-topics"
          ref={(el) => (sectionRefs.current['sec-topics'] = el)}
          className="scroll-mt-24 border-b border-white/10 bg-[#101010]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-4 p-6 sm:p-7 border-b lg:border-b-0 lg:border-r border-white/10 space-y-4">
              <p className="font-mono text-[11px] text-neutral-500">
                // 02 • tags.json
              </p>
              <h2 className="font-editorial text-2xl sm:text-[26px] font-light tracking-[-0.02em] leading-snug text-[#f3f0eb]">
                patterns, topics
                <br />
                &amp; <span className="italic text-white">custom tags</span>
              </h2>
              <p className="text-xs leading-relaxed text-neutral-500">
                Tag algorithms and reusable sets like <span className="font-mono text-neutral-300">#Blind75</span> or <span className="font-mono text-neutral-300">#StriverSDE</span> for instant filtering later.
              </p>
              <div className="pt-2 font-mono text-[11px] text-neutral-500 border-t border-white/[0.06]">
                {selectedTopics.length} topics • {selectedCustomTags.length} custom tags
              </div>
            </div>

            <div className="lg:col-span-8 p-6 sm:p-7">
              <GutterLine num={5}>
                <TopicSelector
                  selectedTopics={selectedTopics}
                  selectedCustomTags={selectedCustomTags}
                  onChangeTopics={setSelectedTopics}
                  onChangeCustomTags={setSelectedCustomTags}
                />
              </GutterLine>
            </div>
          </div>
        </section>

        {/* Section 3: Approaches & Code (code.tsx) */}
        <section
          id="sec-code"
          ref={(el) => (sectionRefs.current['sec-code'] = el)}
          className="scroll-mt-24 border-b border-white/10 bg-[#121212] p-6 sm:p-7 space-y-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <p className="font-mono text-[11px] text-neutral-500 mb-1">
                // 03 • code.tsx
              </p>
              <h2 className="font-editorial text-2xl sm:text-[26px] font-light tracking-[-0.02em] text-[#f3f0eb] flex items-center gap-2.5">
                <Code2 className="w-5 h-5 text-[#f25c19]" />
                <span>
                  Approaches &amp; <span className="italic text-white">implementation</span>
                </span>
              </h2>
            </div>
            <span className="font-mono text-[11px] text-neutral-500">
              // synchronized variant tabs
            </span>
          </div>

          <SynchronizedVariantTabs
            variants={approaches}
            activeVariantId={activeVariantId}
            onSelectVariant={setActiveVariantId}
            onAddVariant={handleAddVariant}
            onRenameVariant={handleRenameVariant}
            onDeleteVariant={handleDeleteVariant}
            sectionLabel="Editing Variant"
            canEditStructure={true}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Complexities & Intuition */}
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 bg-[#0b0b0b] p-3.5 rounded-xl border border-white/10">
                <div>
                  <label className="block font-mono text-[10px] text-neutral-500 uppercase tracking-wider mb-1">
                    Time Complexity
                  </label>
                  <input
                    type="text"
                    placeholder="O(N)"
                    value={activeVariant.timeComplexity || ''}
                    onChange={(e) => updateActiveVariant('timeComplexity', e.target.value)}
                    className="w-full text-xs font-mono px-3 py-1.5 rounded-lg border border-white/10 bg-[#121212] text-[#f3f0eb] focus:outline-none focus:border-[#f25c19]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-neutral-500 uppercase tracking-wider mb-1">
                    Space Complexity
                  </label>
                  <input
                    type="text"
                    placeholder="O(1)"
                    value={activeVariant.spaceComplexity || ''}
                    onChange={(e) => updateActiveVariant('spaceComplexity', e.target.value)}
                    className="w-full text-xs font-mono px-3 py-1.5 rounded-lg border border-white/10 bg-[#121212] text-[#f3f0eb] focus:outline-none focus:border-[#f25c19]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10.5px] text-neutral-500 uppercase tracking-wider mb-1.5">
                  Approach Intuition &amp; Explanation
                </label>
                <textarea
                  rows={9}
                  value={activeVariant.explanation || ''}
                  onChange={(e) => updateActiveVariant('explanation', e.target.value)}
                  placeholder={`Detail the logic for "${activeVariant.name}":\n• Core idea and intuition\n• Key invariants or pointers\n• Why this complexity is achieved`}
                  className="w-full p-3.5 text-xs sm:text-sm rounded-xl border border-white/10 bg-[#0b0b0b] text-[#f3f0eb] placeholder:text-neutral-600 focus:outline-none focus:border-[#f25c19] leading-relaxed resize-y"
                />
              </div>

              <div>
                <label className="block font-mono text-[10.5px] text-neutral-500 uppercase tracking-wider mb-1">
                  Variant Notes <span className="text-neutral-600 font-normal">(optional)</span>
                </label>
                <textarea
                  rows={3}
                  value={activeVariant.notes || ''}
                  onChange={(e) => updateActiveVariant('notes', e.target.value)}
                  placeholder="Tradeoffs, subtle optimizations, or observations..."
                  className="w-full p-2.5 text-xs rounded-lg border border-white/10 bg-[#0b0b0b] text-[#f3f0eb] placeholder:text-neutral-600 focus:outline-none focus:border-[#f25c19] resize-y"
                />
              </div>
            </div>

            {/* Right: Code Editor */}
            <div>
              <CodeEditor
                code={activeVariant.code || ''}
                language={activeVariant.language || language || 'C++'}
                onChangeCode={(newCode) => updateActiveVariant('code', newCode)}
                onChangeLanguage={(newLang) => updateActiveVariant('language', newLang)}
                minHeight="390px"
              />
            </div>
          </div>
        </section>

        {/* Section 4: Confusion & Mistakes (notes.md) */}
        <section
          id="sec-notes"
          ref={(el) => (sectionRefs.current['sec-notes'] = el)}
          className="scroll-mt-24 bg-[#101010]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-4 p-6 sm:p-7 border-b lg:border-b-0 lg:border-r border-white/10 space-y-4">
              <p className="font-mono text-[11px] text-neutral-500">
                // 04 • notes.md
              </p>
              <h2 className="font-editorial text-2xl sm:text-[26px] font-light tracking-[-0.02em] leading-snug text-[#f3f0eb] flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-[#f25c19] shrink-0" />
                <span>
                  Confusion &amp; <span className="italic text-white">mistakes</span>
                </span>
              </h2>
              <p className="text-xs leading-relaxed text-neutral-500">
                Log thought traps, missed edge cases, and what you must recall
                during your next spaced-revision pass.
              </p>
            </div>

            <div className="lg:col-span-8 p-6 sm:p-7 space-y-5">
              <GutterLine num={6}>
                <textarea
                  rows={6}
                  value={confusionNotes}
                  onChange={(e) => setConfusionNotes(e.target.value)}
                  placeholder={`• What confused me:\n• Why my initial idea failed:\n• Edge cases I missed:\n• Mistakes made while coding:\n• What I need to remember when revisiting:`}
                  className="w-full p-4 text-xs sm:text-sm font-mono rounded-xl border border-white/10 bg-[#0b0b0b] text-[#f3f0eb] placeholder:text-neutral-600 focus:outline-none focus:border-[#f25c19] leading-relaxed"
                />
              </GutterLine>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <Link
                  to={isEditMode ? `/problems/${id}` : '/problems'}
                  className="px-5 py-2.5 text-xs sm:text-sm font-medium text-neutral-300 hover:text-white bg-transparent hover:bg-white/[0.05] border border-white/15 rounded-full transition-colors"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-medium text-white bg-[#f25c19] hover:bg-[#ff6d2c] rounded-full transition-colors disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {submitting ? 'Saving...' : isEditMode ? 'Update Problem' : 'Save Problem'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom IDE Status Bar (matches Image 1 bottom strip) */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 bg-[#0a0a0a] border-t border-white/10 rounded-b-xl font-mono text-[10.5px] text-neutral-500">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#f25c19]" />
            <span>main</span>
            <span className="text-neutral-700">•</span>
            <span className="text-neutral-300">
              {activeTab.label.toLowerCase()}-{activeTab.file}
            </span>
            <span className="text-neutral-700">•</span>
            <span>
              file {activeTabIndex + 1} of {FILE_TABS.length}
            </span>
          </div>

          {nextTab ? (
            <button
              type="button"
              onClick={() => scrollToSection(nextTab.id)}
              className="inline-flex items-center gap-1.5 text-neutral-400 hover:text-[#f25c19] transition-colors cursor-pointer"
            >
              <span>next file: {nextTab.file}</span>
              <ArrowDown className="w-3 h-3" />
            </button>
          ) : (
            <span className="text-neutral-400">// ready to save</span>
          )}
        </div>
      </form>
    </div>
  );
};
