import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, User } from 'lucide-react';

const KEYWORDS = [
  'GOAT VAULT',
  'DYNAMIC PROGRAMMING',
  'STACK',
  'QUEUE',
  'GRAPHS',
  'TREES',
  'BINARY SEARCH',
  'SLIDING WINDOW',
  'TWO POINTERS',
  'BACKTRACKING',
  'GREEDY',
  'HEAP',
  'TRIE',
  'SEGMENT TREE',
  'UNION FIND',
  'BIT MANIPULATION',
  'LINKED LIST',
  'MONOTONIC STACK',
  'PREFIX SUM',
  'HASH MAP',
  'RECURSION',
  'DIJKSTRA',
  'BFS',
  'DFS',
  'KMP'
];

const SHORT_KEYWORDS = ['GOAT VAULT', 'STACK', 'QUEUE', 'BFS', 'DFS', 'TRIE', 'HEAP', 'KMP', 'DP'];
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const USER_NAME_KEY = 'goat_vault_user_name';

// Deterministic PRNG so swirl rings stay identical across renders
const createRng = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

const randomLetters = (rng, minLen, maxLen) => {
  const len = minLen + Math.floor(rng() * (maxLen - minLen + 1));
  let out = '';
  for (let i = 0; i < len; i++) {
    out += ALPHABET[Math.floor(rng() * ALPHABET.length)];
  }
  return out;
};

const buildRingText = (radius, ringIndex) => {
  const rng = createRng((ringIndex + 1) * 9173 + radius * 13);
  const approxFontSize = Math.min(14.5, 9 + ringIndex * 0.22);
  const charAdvance = approxFontSize * 0.78;
  const totalChars = Math.max(36, Math.floor((2 * Math.PI * radius) / charAdvance));
  const heavyChars = Math.floor(totalChars * 0.56);

  let text = '';
  let kwCursor = ringIndex * 3;

  while (text.length < heavyChars) {
    const roll = rng();
    if (roll < 0.34) {
      const kw = KEYWORDS[kwCursor % KEYWORDS.length];
      kwCursor += 1 + Math.floor(rng() * 3);
      text += kw + (rng() < 0.6 ? ' ' : ' ');
    } else if (roll < 0.78) {
      text += randomLetters(rng, 2, 6) + ' ';
    } else {
      text += randomLetters(rng, 1, 2) + '  ';
    }
  }

  while (text.length < totalChars) {
    const roll = rng();
    const gap = ' '.repeat(3 + Math.floor(rng() * 7));
    if (roll < 0.16) {
      text += SHORT_KEYWORDS[Math.floor(rng() * SHORT_KEYWORDS.length)] + gap;
    } else {
      text += randomLetters(rng, 1, 4) + gap;
    }
  }

  return text;
};

const RING_RADII = [
  64, 84, 105, 127, 149, 172, 195, 219, 243, 268, 293, 319, 345,
  371, 398, 425, 452, 480, 508, 536, 565, 594, 623, 653, 683, 714
];

const RING_OPACITIES = [
  0.42, 0.56, 0.72, 0.48, 0.84, 0.58, 0.76, 0.46, 0.86, 0.6, 0.78, 0.44, 0.88,
  0.54, 0.82, 0.62, 0.9, 0.48, 0.8, 0.56, 0.84, 0.52, 0.76, 0.6, 0.72, 0.46
];

const SWIRL_RINGS = RING_RADII.map((radius, idx) => ({
  radius,
  fontSize: Number(Math.min(14.5, 9 + idx * 0.22).toFixed(1)),
  letterSpacingPx: Number((Math.min(14.5, 9 + idx * 0.22) * (0.12 + idx * 0.0025)).toFixed(2)),
  opacity: RING_OPACITIES[idx % RING_OPACITIES.length],
  angleBiasRad: ((((idx * 17) % 44) - 22) * Math.PI) / 180,
  layer: idx % 5, // distributed across 5 GPU-cached offscreen canvases
  text: buildRingText(radius, idx)
}));

const LAYER_SPEEDS_RAD_PER_SEC = [
  (Math.PI * 2) / 52,
  (Math.PI * 2) / 64,
  (Math.PI * 2) / 76,
  (Math.PI * 2) / 90,
  (Math.PI * 2) / 106
];

/**
 * High-performance HTML5 Canvas Swirl:
 * Pre-renders all 26 concentric rings once onto 5 offscreen bitmaps,
 * then rotates those 5 cached textures at 60-120fps with near-zero CPU usage.
 */
const SwirlCanvas = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });

    const LOGICAL_SIZE = 1520;
    const HALF = LOGICAL_SIZE / 2;
    let rafId = 0;
    let cancelled = false;
    let layerCanvases = [];

    const drawRingOnCtx = (lctx, ring) => {
      lctx.save();
      lctx.translate(HALF, HALF);
      lctx.rotate(ring.angleBiasRad);
      lctx.font = `500 ${ring.fontSize}px 'JetBrains Mono', monospace`;
      lctx.fillStyle = `rgba(243, 240, 235, ${ring.opacity})`;
      lctx.textAlign = 'center';
      lctx.textBaseline = 'middle';

      let angle = -Math.PI / 2;
      const chars = ring.text;
      const maxAngle = angle + Math.PI * 2 - 0.04;

      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        const w = lctx.measureText(ch).width + ring.letterSpacingPx;
        const step = w / ring.radius;
        if (angle + step > maxAngle) break;
        angle += step * 0.5;
        if (ch !== ' ') {
          lctx.save();
          lctx.rotate(angle + Math.PI / 2);
          lctx.fillText(ch, 0, -ring.radius);
          lctx.restore();
        }
        angle += step * 0.5;
      }

      lctx.restore();
    };

    const buildLayers = () => {
      layerCanvases = LAYER_SPEEDS_RAD_PER_SEC.map(() => {
        const off = document.createElement('canvas');
        off.width = LOGICAL_SIZE;
        off.height = LOGICAL_SIZE;
        return off;
      });

      const layerCtxs = layerCanvases.map((c) => c.getContext('2d'));
      SWIRL_RINGS.forEach((ring) => {
        drawRingOnCtx(layerCtxs[ring.layer], ring);
      });
    };

    let viewW = 0;
    let viewH = 0;
    let drawSize = 0;

    const handleResize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewW = parent.clientWidth;
      viewH = parent.clientHeight;
      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawSize = Math.max(viewW, viewH) * 1.38;
    };

    const startLoop = () => {
      if (cancelled) return;
      buildLayers();
      handleResize();
      const startTime = performance.now();

      const render = (now) => {
        if (cancelled) return;
        const elapsed = (now - startTime) * 0.001;
        ctx.clearRect(0, 0, viewW, viewH);

        const cx = viewW * 0.5;
        const cy = viewH * 0.5;
        const halfDraw = drawSize * 0.5;

        for (let i = 0; i < layerCanvases.length; i++) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(elapsed * LAYER_SPEEDS_RAD_PER_SEC[i]);
          ctx.drawImage(layerCanvases[i], -halfDraw, -halfDraw, drawSize, drawSize);
          ctx.restore();
        }

        rafId = window.requestAnimationFrame(render);
      };

      rafId = window.requestAnimationFrame(render);
    };

    const fontsReady = document.fonts?.ready || Promise.resolve();
    fontsReady.then(startLoop);

    window.addEventListener('resize', handleResize);
    return () => {
      cancelled = true;
      window.removeEventListener('resize', handleResize);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="block w-full h-full will-change-transform"
      aria-label="GOAT Vault DSA topics swirling animation"
    />
  );
};

export const LandingPage = () => {
  const navigate = useNavigate();
  const [userName, setUserName] = useState(() => {
    try {
      return localStorage.getItem(USER_NAME_KEY) || '';
    } catch {
      return '';
    }
  });

  const handleNameChange = (e) => {
    const next = e.target.value;
    setUserName(next);
    try {
      localStorage.setItem(USER_NAME_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const handleEnterApp = () => {
    try {
      const trimmed = userName.trim();
      if (trimmed) {
        localStorage.setItem(USER_NAME_KEY, trimmed);
      }
    } catch {
      // ignore storage errors
    }
    navigate('/desktop');
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Enter' && !['INPUT', 'TEXTAREA', 'BUTTON', 'A'].includes(document.activeElement?.tagName)) {
        handleEnterApp();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden lg:h-screen lg:overflow-hidden bg-[#f3f0eb] grid grid-cols-1 lg:grid-cols-2">
      {/* Left Pane: Warm Cream Editorial Panel */}
      <section className="relative flex flex-col justify-between bg-[#f3f0eb] text-[#141413] px-8 sm:px-12 lg:px-16 py-10 lg:py-12 min-h-[72vh] lg:min-h-0">
        {/* Top Logo (cropped wordmark without tagline) */}
        <div className="flex items-center">
          <img
            src="/logo-wordmark.png"
            alt="GOAT Vault"
            className="h-14 sm:h-16 lg:h-[76px] w-auto object-contain select-none"
            draggable={false}
          />
        </div>

        {/* Center Hero Copy & Single Enter Application Button */}
        <div className="my-12 lg:my-0 max-w-xl">
          <p className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.2em] text-[#57544d] mb-4">
            Personal DSA Knowledge Vault.
          </p>

          <h1 className="font-display text-5xl sm:text-6xl xl:text-[74px] font-semibold tracking-[-0.035em] leading-[0.98] text-[#171614]">
            GOAT Vault
          </h1>

          <p className="mt-5 text-[15px] sm:text-base leading-relaxed text-[#4b4842] max-w-md font-sans">
            Dynamic programming, stacks, queues, graphs, and revision cycles —
            every intuition, confusion, and clean implementation stored in one
            offline-ready desktop environment.
          </p>

          {/* Ticket-stub notched Enter Application button (contentarchitecture.dev style) */}
          <div className="mt-8">
            <button
              type="button"
              onClick={handleEnterApp}
              className="group relative inline-flex items-stretch cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f25c19] rounded-lg"
            >
              <span className="relative z-10 flex items-center px-5 py-3.5 rounded-lg bg-[#161615] group-hover:bg-[#222220] text-[#f3f0eb] font-mono text-xs font-semibold uppercase tracking-[0.16em] transition-colors">
                Enter
              </span>
              <span
                aria-hidden="true"
                className="relative -mx-1 my-[5px] w-2 bg-[#161615] group-hover:bg-[#222220] transition-colors flex items-center justify-center"
              >
                <span className="w-[1px] h-[65%] bg-white/15" />
              </span>
              <span className="relative z-10 flex items-center gap-2 px-5 py-3.5 rounded-lg bg-[#161615] group-hover:bg-[#222220] text-[#f3f0eb] font-mono text-xs font-semibold uppercase tracking-[0.16em] transition-colors">
                Application
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 text-[#f25c19]" />
                <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#f25c19] shadow-[0_0_8px_#f25c19]" />
              </span>
            </button>
          </div>
        </div>

        {/* Bottom Footer: Asks for User's Name */}
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-black/10 pt-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleEnterApp();
            }}
            className="flex items-center gap-2.5 flex-1 min-w-[200px] max-w-sm"
          >
            <User className="w-3.5 h-3.5 text-[#57544d] shrink-0" />
            <label
              htmlFor="vault-user-name"
              className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#57544d] shrink-0"
            >
              Name
            </label>
            <input
              id="vault-user-name"
              type="text"
              value={userName}
              onChange={handleNameChange}
              placeholder="Enter your name"
              autoComplete="name"
              className="flex-1 bg-transparent border-b border-black/25 focus:border-[#f25c19] py-1 text-xs font-mono text-[#141413] placeholder:text-[#8f8b82] focus:outline-none transition-colors"
            />
          </form>
          <span className="hidden sm:inline font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#6d6a62] opacity-75">
            v1.0 • Local Desktop
          </span>
        </footer>
      </section>

      {/* Right Pane: GPU-Cached 26-Ring Concentric Swirl Canvas (silky smooth) */}
      <section
        className="relative bg-[#151515] overflow-hidden min-h-[460px] lg:min-h-0"
        style={{ contain: 'layout paint' }}
      >
        <div
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(0,0,0,0.22) 0%, rgba(21,21,21,0) 44%, rgba(0,0,0,0.42) 100%)'
          }}
        />
        <SwirlCanvas />
      </section>
    </div>
  );
};
