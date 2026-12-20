import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { problemService } from '../services/api';

const toDateKey = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatHumanDate = (date) =>
  date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

const formatShortDate = (date) =>
  date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

const GRID_COLS = 9;
const GRID_ROWS = 7;
const TOTAL_CELLS = GRID_COLS * GRID_ROWS;

/**
 * Submission streak heatmap modal.
 * Strictly counts submitted problems (never visits).
 * Supports hover/click, arrow keys (with auto-panning), prev/next buttons,
 * and wheel/trackpad scrolling forward & backward through any past date range.
 */
export const StreakModal = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(TOTAL_CELLS - 1);
  // How many weeks back from today the end of the visible 9-week window sits
  const [offsetWeeks, setOffsetWeeks] = useState(0);
  const lastWheelRef = useRef(0);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setHoveredIdx(null);
    setSelectedIdx(TOTAL_CELLS - 1);
    setOffsetWeeks(0);

    problemService
      .getProblems({ limit: 1000 })
      .then((res) => {
        if (active && res?.success) {
          setProblems(res.problems || []);
        }
      })
      .catch(() => {
        if (active) setProblems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  // Keyboard navigation: Escape closes, Arrow keys move across grid & auto-scroll window
  useEffect(() => {
    if (!isOpen) return;

    const onKey = (e) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        setHoveredIdx(null);
        const cur = selectedIdx === null ? TOTAL_CELLS - 1 : selectedIdx;

        if (e.key === 'ArrowLeft') {
          if (cur > 0) {
            setSelectedIdx(cur - 1);
          } else {
            setOffsetWeeks((w) => w + 1);
            setSelectedIdx(6);
          }
        } else if (e.key === 'ArrowRight') {
          if (cur < TOTAL_CELLS - 1) {
            setSelectedIdx(cur + 1);
          } else if (offsetWeeks > 0) {
            setOffsetWeeks((w) => Math.max(0, w - 1));
            setSelectedIdx(TOTAL_CELLS - 7);
          }
        } else if (e.key === 'ArrowUp') {
          if (cur >= GRID_COLS) setSelectedIdx(cur - GRID_COLS);
        } else if (e.key === 'ArrowDown') {
          if (cur + GRID_COLS < TOTAL_CELLS) setSelectedIdx(cur + GRID_COLS);
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, selectedIdx, offsetWeeks]);

  const {
    gridDays,
    currentStreak,
    longestStreak,
    totalSubmissions,
    activeDaysCount,
    rangeLabel
  } = useMemo(() => {
    const countsByDay = new Map();

    problems.forEach((p) => {
      const rawDate = p.firstSolvedAt || p.createdAt;
      if (!rawDate) return;
      const d = new Date(rawDate);
      if (Number.isNaN(d.getTime())) return;
      const key = toDateKey(d);
      countsByDay.set(key, (countsByDay.get(key) || 0) + 1);
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = toDateKey(today);

    // Current streak (consecutive days with >= 1 submitted problem)
    let streak = 0;
    const cursor = new Date(today);
    if (!countsByDay.has(toDateKey(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (countsByDay.has(toDateKey(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    // Longest streak across all submitted problem dates
    const sortedKeys = Array.from(countsByDay.keys()).sort();
    let best = 0;
    let run = 0;
    let prevTime = null;
    for (const k of sortedKeys) {
      const [yy, mm, dd] = k.split('-').map(Number);
      const t = new Date(yy, mm - 1, dd).getTime();
      if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > best) best = run;
      prevTime = t;
    }

    // Build visible 63-day window ending at (today - offsetWeeks * 7 days)
    const endDate = new Date(today);
    endDate.setDate(today.getDate() - offsetWeeks * 7);

    const days = [];
    for (let i = TOTAL_CELLS - 1; i >= 0; i--) {
      const d = new Date(endDate);
      d.setDate(endDate.getDate() - i);
      const key = toDateKey(d);
      days.push({
        key,
        date: d,
        count: countsByDay.get(key) || 0,
        isToday: key === todayKey
      });
    }

    const startLabel = formatShortDate(days[0].date);
    const endLabel = formatShortDate(days[days.length - 1].date);

    return {
      gridDays: days,
      currentStreak: streak,
      longestStreak: best,
      totalSubmissions: problems.length,
      activeDaysCount: countsByDay.size,
      rangeLabel: `${startLabel} – ${endLabel}`
    };
  }, [problems, offsetWeeks]);

  if (!isOpen) return null;

  const handleGridWheel = (e) => {
    const now = Date.now();
    if (now - lastWheelRef.current < 85) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 6) return;
    e.preventDefault();
    lastWheelRef.current = now;
    // Scroll down/left → go further back in time; scroll up/right → move toward today
    if (delta > 0) {
      setOffsetWeeks((w) => w + 1);
    } else {
      setOffsetWeeks((w) => Math.max(0, w - 1));
    }
  };

  const activeIdx = hoveredIdx !== null ? hoveredIdx : selectedIdx;
  const activeDay = activeIdx !== null ? gridDays[activeIdx] : null;

  const getTileClass = (day, isActive) => {
    const activeRing = isActive ? 'ring-1 ring-white' : '';
    if (day.isToday && day.count > 0) {
      return `bg-[#f25c19] border-[#f25c19] ${activeRing}`;
    }
    if (day.isToday && day.count === 0) {
      return `bg-[#1a1a1a] border-[#f25c19]/75 ${activeRing}`;
    }
    if (day.count >= 4) return `bg-[#ece8e0] border-transparent ${activeRing}`;
    if (day.count === 3) return `bg-[#c9c4bb] border-transparent ${activeRing}`;
    if (day.count === 2) return `bg-[#8d8981] border-transparent ${activeRing}`;
    if (day.count === 1) return `bg-[#4f4d49] border-transparent ${activeRing}`;
    return `bg-[#191919] border-white/[0.04] ${activeRing}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl bg-[#0c0c0c] border border-white/15 rounded-2xl p-7 sm:p-10 text-[#f3f0eb] shadow-[0_32px_80px_rgba(0,0,0,0.9)]"
      >
        {/* Close */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-neutral-500 hover:text-white hover:bg-white/5 border border-transparent hover:border-white/10 transition-colors"
          aria-label="Close streak modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Editorial Column */}
          <div className="lg:col-span-5 space-y-5">
            <p className="font-mono text-[11px] tracking-[0.08em] text-neutral-500">
              // submission streak
            </p>

            <h2 className="font-editorial text-4xl sm:text-[44px] leading-[1.06] tracking-[-0.03em] font-light text-[#f3f0eb]">
              {currentStreak} day{currentStreak === 1 ? '' : 's'} solved.
              <br />
              <span className="italic font-normal text-white">Keep building.</span>
            </h2>

            <p className="text-sm leading-relaxed text-[#9e9a92] max-w-sm">
              Each square is a day. Scroll over the grid, use the arrows, or
              click any box to check earlier weeks. Visits do not count — only
              submitted problems build your streak.
            </p>

            {/* Compact stats line */}
            <div className="grid grid-cols-3 gap-3 pt-1 font-mono">
              <div className="border-t border-white/10 pt-2.5">
                <p className="text-[10px] text-neutral-500 uppercase tracking-wider">longest</p>
                <p className="text-lg font-medium text-[#f3f0eb] mt-0.5">{longestStreak}d</p>
              </div>
              <div className="border-t border-white/10 pt-2.5">
                <p className="text-[10px] text-neutral-500 uppercase tracking-wider">submitted</p>
                <p className="text-lg font-medium text-[#f3f0eb] mt-0.5">{totalSubmissions}</p>
              </div>
              <div className="border-t border-white/10 pt-2.5">
                <p className="text-[10px] text-neutral-500 uppercase tracking-wider">active</p>
                <p className="text-lg font-medium text-[#f3f0eb] mt-0.5">{activeDaysCount}d</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/problems/new');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#f25c19] hover:bg-[#ff6d2c] text-white text-xs sm:text-sm font-medium transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add problem</span>
              </button>
            </div>
          </div>

          {/* Right Scrollable Rounded-Square Heatmap Grid */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            {/* Navigation controls: always visible backward/forward window controls */}
            <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
              <span className="text-neutral-400 whitespace-nowrap truncate">
                {rangeLabel}
              </span>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setOffsetWeeks((w) => w + GRID_COLS)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-white/15 bg-[#141414] hover:bg-[#1f1f1f] hover:border-white/30 text-neutral-300 transition-colors cursor-pointer"
                  title="Previous 9 weeks"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Earlier</span>
                </button>

                {offsetWeeks > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setOffsetWeeks(0);
                      setSelectedIdx(TOTAL_CELLS - 1);
                    }}
                    className="px-2 py-1 rounded-md border border-[#f25c19]/40 bg-[#1f1610] hover:bg-[#f25c19]/20 text-[#fb923c] transition-colors cursor-pointer"
                    title="Jump back to current week"
                  >
                    Today
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setOffsetWeeks((w) => Math.max(0, w - GRID_COLS))}
                  disabled={offsetWeeks === 0}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-white/15 bg-[#141414] hover:bg-[#1f1f1f] hover:border-white/30 text-neutral-300 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                  title="Next 9 weeks"
                >
                  <span className="hidden sm:inline">Later</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 9x7 Rounded Squares Grid (wheel/trackpad scrollable) */}
            <div
              onWheel={handleGridWheel}
              onMouseLeave={() => setHoveredIdx(null)}
              className="grid grid-cols-9 gap-2 sm:gap-2.5 select-none"
              title="Scroll to browse earlier or later weeks"
            >
              {gridDays.map((day, idx) => (
                <button
                  key={day.key}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={() => setSelectedIdx(idx)}
                  className={`aspect-square rounded-md border transition-colors duration-100 cursor-pointer focus:outline-none hover:border-white/70 ${getTileClass(
                    day,
                    activeIdx === idx
                  )}`}
                  aria-label={`${formatHumanDate(day.date)}: ${day.count} problem${
                    day.count === 1 ? '' : 's'
                  } submitted`}
                />
              ))}
            </div>

            {/* Fixed-height single-line inspection strip */}
            <div className="flex items-center justify-between gap-4 pt-2 border-t border-white/[0.08] font-mono text-[11px] h-7 overflow-hidden">
              <span className="text-neutral-300 whitespace-nowrap truncate flex-1 min-w-0 leading-5">
                {loading
                  ? '// loading submissions...'
                  : activeDay
                  ? `${formatHumanDate(activeDay.date)}  •  ${activeDay.count} problem${
                      activeDay.count === 1 ? '' : 's'
                    }`
                  : '—'}
              </span>

              <div className="flex items-center gap-1.5 text-[10px] text-neutral-500 shrink-0">
                <span>less</span>
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#191919] border border-white/10" />
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#4f4d49]" />
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#8d8981]" />
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#ece8e0]" />
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#f25c19]" />
                <span>more</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
