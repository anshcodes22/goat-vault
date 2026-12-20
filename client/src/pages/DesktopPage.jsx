import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Lightbulb, Search, ArrowLeft, Download } from 'lucide-react';
import { statsService, updateService } from '../services/api';
import { QuickSearchModal } from '../components/QuickSearchModal';
import { FolderCard } from '../components/FolderCard';
import { StreakModal } from '../components/StreakModal';

const USER_NAME_KEY = 'goat_vault_user_name';

/**
 * Dense dark square pixel-grid background closely matching the attached reference:
 * subtle near-black base tiles across the area around the statue with organically
 * scattered mid-grey/charcoal squares and very gentle slow shimmer.
 */
const StatuePixelGrid = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const CELL = 20;
    const GAP = 3;
    let rafId = 0;
    let tiles = [];
    let w = 0;
    let h = 0;

    // Deterministic pseudo-random helper
    const hash = (x, y, s = 0) => {
      const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453123;
      return v - Math.floor(v);
    };

    const buildGrid = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      tiles = [];
      const cx = w * 0.5;
      const cy = h * 0.54;
      const rx = Math.min(w * 0.44, 540);
      const ry = Math.min(h * 0.5, 420);

      const cols = Math.ceil(w / CELL);
      const rows = Math.ceil(h / CELL);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const px = c * CELL + CELL * 0.5;
          const py = r * CELL + CELL * 0.5;
          const dx = (px - cx) / rx;
          const dy = (py - cy) / ry;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist > 1.25) continue;

          // Smooth falloff so far corners stay pure black
          const falloff = Math.pow(Math.max(0, 1 - dist / 1.25), 1.35);
          const n = hash(c, r, 1);
          const n2 = hash(c, r, 2);

          // Base subtle dark grid square + scattered lighter charcoal accent squares
          let shade = 14 + Math.floor(falloff * 14);
          let alpha = falloff * 0.85;
          let twinkle = false;

          if (n > 0.88) {
            // Bright crisp pixel squares like the reference image
            shade = 56 + Math.floor(n2 * 38);
            alpha = Math.min(1, 0.35 + falloff * 0.65);
            twinkle = true;
          } else if (n > 0.72) {
            // Mid-grey charcoal pixel squares
            shade = 34 + Math.floor(n2 * 22);
            alpha = Math.min(1, 0.25 + falloff * 0.72);
            twinkle = n2 > 0.65;
          } else if (n > 0.45) {
            shade = 22 + Math.floor(n2 * 10);
            alpha = falloff * 0.88;
          }

          if (alpha < 0.03) continue;

          tiles.push({
            x: c * CELL + GAP * 0.5,
            y: r * CELL + GAP * 0.5,
            size: CELL - GAP,
            shade,
            baseAlpha: alpha,
            phase: hash(c, r, 3) * Math.PI * 2,
            speed: 0.45 + hash(c, r, 4) * 0.9,
            twinkle
          });
        }
      }
    };

    const draw = (time) => {
      ctx.clearRect(0, 0, w, h);
      const t = time * 0.001;

      for (let i = 0; i < tiles.length; i++) {
        const tile = tiles[i];
        let a = tile.baseAlpha;
        if (tile.twinkle) {
          a *= 0.68 + 0.32 * Math.sin(t * tile.speed + tile.phase);
        }
        ctx.fillStyle = `rgba(${tile.shade}, ${tile.shade}, ${tile.shade}, ${a.toFixed(3)})`;
        ctx.fillRect(tile.x, tile.y, tile.size, tile.size);
      }

      rafId = window.requestAnimationFrame(draw);
    };

    buildGrid();
    rafId = window.requestAnimationFrame(draw);

    window.addEventListener('resize', buildGrid);
    return () => {
      window.removeEventListener('resize', buildGrid);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-0"
      aria-hidden="true"
    />
  );
};

export const DesktopPage = () => {
  const navigate = useNavigate();
  const [clock, setClock] = useState(() => new Date());
  const [stats, setStats] = useState({ totalProblems: 0, dueForRevisionCount: 0 });
  const [updateInfo, setUpdateInfo] = useState(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isStreakOpen, setIsStreakOpen] = useState(false);
  const [userName, setUserName] = useState(() => {
    try {
      return (localStorage.getItem(USER_NAME_KEY) || '').trim();
    } catch {
      return '';
    }
  });

  // Live OS top-bar clock
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Keep user name in sync if changed in Settings or another tab
  useEffect(() => {
    const syncName = () => {
      try {
        setUserName((localStorage.getItem(USER_NAME_KEY) || '').trim());
      } catch {
        // ignore
      }
    };
    window.addEventListener('storage', syncName);
    window.addEventListener('focus', syncName);
    return () => {
      window.removeEventListener('storage', syncName);
      window.removeEventListener('focus', syncName);
    };
  }, []);

  // Load revision notification indicator
  useEffect(() => {
    let active = true;
    statsService
      .getDashboardStats()
      .then((res) => {
        if (active && res?.success && res?.stats) {
          setStats({
            totalProblems: res.stats.totalProblems || 0,
            dueForRevisionCount: res.stats.dueForRevisionCount || 0
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Check GitHub for new updates on mount and every 5 minutes
  useEffect(() => {
    let active = true;
    const check = () => {
      updateService
        .checkUpdates()
        .then((res) => {
          if (active && res?.success) {
            setUpdateInfo(res);
          }
        })
        .catch(() => {});
    };
    check();
    const poll = setInterval(check, 5 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, []);

  // '/' keyboard shortcut opens quick search modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const formattedClock = clock
    .toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
    .replace(',', '');

  const hasUpdate = Boolean(updateInfo?.updateAvailable);

  const desktopFolders = [
    { to: '/problems', label: 'All Problems', hasNotification: false },
    { to: '/tricks', label: 'Known Tricks', hasNotification: false },
    { to: '/patterns', label: 'Patterns', hasNotification: false },
    { to: '/storage', label: 'Data Transfer', hasNotification: false },
    { to: '/settings', label: 'Settings', hasNotification: hasUpdate, isSettings: true }
  ];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#000000] text-[#f3f0eb] flex flex-col select-none">
      {/* Pure black background + crisp dense square pixel-grid behind & around statue */}
      <StatuePixelGrid />

      {/* Thin OS System Top Bar */}
      <div className="relative z-30 h-7 px-4 bg-[#050505]/90 border-b border-white/[0.07] flex items-center justify-between text-[11px] font-mono text-neutral-400 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="w-2.5 h-1.5 rounded-full bg-[#f97316]" />
            <span className="w-1.5 h-1.5 rounded-full bg-white/25" />
            <span className="w-1.5 h-1.5 rounded-full bg-white/25" />
          </div>
          <span className="hidden sm:inline text-neutral-500 tracking-wider uppercase text-[10px]">
            goat-os
          </span>
        </div>

        <span className="text-neutral-200 tracking-wide font-medium">
          {formattedClock}
        </span>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="inline-flex items-center gap-1.5 text-neutral-400 hover:text-white transition-colors"
            title="Quick Search (/)"
          >
            <Search className="w-3 h-3" />
            <span className="hidden sm:inline text-[10px]">/</span>
          </button>
          <span className="w-2 h-2 rounded-full bg-[#f97316]" title="Local Vault Ready" />
        </div>
      </div>

      {/* Main Desktop Header: Brand + Cursive Streak Button on Left, Orange Known Tricks & Add Problem on Right */}
      <header className="relative z-20 flex items-start justify-between px-5 sm:px-9 pt-4 pb-2">
        <div className="flex flex-col items-start gap-2.5">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 group text-white/90 hover:text-white transition-colors"
            title="Back to Intro Page"
          >
            <img
              src="/goat-mark.png"
              alt="GOAT Vault"
              className="w-7 h-7 object-contain invert opacity-90 group-hover:opacity-100 transition-opacity"
            />
            <span className="font-mono text-sm sm:text-[15px] tracking-tight">
              <span className="text-neutral-500">/*goat*/</span>{' '}
              <span className="font-semibold text-white">vault</span>
            </span>
          </Link>

          {/* Transparent white-bordered Streak trigger with Jon Jolly-style cursive italic font */}
          <button
            type="button"
            onClick={() => setIsStreakOpen(true)}
            className="bg-transparent border border-white/80 hover:border-white hover:bg-white/[0.05] rounded-full px-5 py-0.5 text-white transition-colors cursor-pointer leading-tight"
            title="View submission streak"
          >
            <span className="font-script text-[24px] sm:text-[26px] tracking-wide block -mt-0.5 -mb-1">
              Streak
            </span>
          </button>
        </div>

        {/* Top Action Buttons: Orange Known Tricks + Add Problem */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <Link
            to="/tricks"
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-xs sm:text-sm font-semibold shadow-[0_0_26px_rgba(234,88,12,0.38)] transition-all active:scale-95"
          >
            <Lightbulb className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>Known Tricks</span>
          </Link>

          <button
            type="button"
            onClick={() => navigate('/problems/new')}
            className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 rounded-full bg-[#111111] hover:bg-[#1e1e1e] text-white border border-white/20 hover:border-[#f97316]/60 text-xs sm:text-sm font-semibold transition-all active:scale-95"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#f97316]" />
            <span>Add Problem</span>
          </button>
        </div>
      </header>

      {/* Center Desktop Canvas: Completely Stable High-Res Pixel-Mosaic Statue */}
      <main className="relative z-10 flex-1 flex items-center justify-center pointer-events-none">
        <img
          src="/statue-bust.png"
          alt="Classical Bust Statue"
          className="h-[46vh] sm:h-[60vh] lg:h-[68vh] max-h-[600px] w-auto object-contain translate-x-[9%] select-none"
          draggable={false}
        />
      </main>

      {/* Separate 3D Opening Folders (Uiverse.io Cobp, Flat Dark Grey Theme) */}
      <nav
        aria-label="Desktop Folders Navigation"
        className="relative md:fixed z-20 px-4 pb-5 md:p-0 md:right-5 lg:right-7 md:top-1/2 md:-translate-y-1/2 flex flex-row flex-wrap md:flex-col items-center justify-center gap-2 sm:gap-2.5 md:gap-1"
      >
        {desktopFolders.map((folder) => (
          <div key={folder.to} className="relative flex items-center">
            {/* Orange update notification popup beside Settings when a GitHub update is available */}
            {folder.isSettings && hasUpdate && (
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="hidden md:inline-flex items-center gap-1.5 mr-2 px-3 py-1.5 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-black text-[11px] font-mono font-semibold whitespace-nowrap transition-colors cursor-pointer"
                title="Click to view and apply update"
              >
                <Download className="w-3 h-3" />
                <span>Update available</span>
              </button>
            )}
            <FolderCard
              label={folder.label}
              hasNotification={folder.hasNotification}
              onClick={() => navigate(folder.to)}
            />
          </div>
        ))}
      </nav>

      {/* Bottom-left OS footer: User's Name replaces the search line */}
      <footer className="hidden md:flex fixed bottom-5 left-7 z-20 items-center gap-4 text-[11px] font-mono text-neutral-500">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 hover:text-[#fb923c] transition-colors"
        >
          <ArrowLeft className="w-3 h-3" />
          <span>Intro</span>
        </Link>
        <span className="text-neutral-700">|</span>
        <span>
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#f97316] mr-2 align-middle" />
          dsa-vault workspace
        </span>
        <span className="text-neutral-700">|</span>
        <Link
          to="/settings"
          className="text-neutral-200 hover:text-[#fb923c] transition-colors font-medium"
          title="Edit your name in Settings"
        >
          {userName || 'Guest'}
        </Link>
      </footer>

      <QuickSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      />

      <StreakModal
        isOpen={isStreakOpen}
        onClose={() => setIsStreakOpen(false)}
      />
    </div>
  );
};
