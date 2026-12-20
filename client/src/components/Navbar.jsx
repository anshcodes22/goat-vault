import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, Plus, Search, Lightbulb } from 'lucide-react';

export const Navbar = ({ onToggleSidebar, onOpenSearch }) => {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 bg-[#0c0c0c]/95 backdrop-blur-sm border-b border-white/10">
      <div className="flex items-center justify-between px-4 lg:px-6 h-16">
        {/* Left: Mobile Toggle & Brand */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/5 lg:hidden transition-colors"
            aria-label="Toggle Navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link to="/desktop" className="flex items-center gap-2.5 group" title="Back to Desktop">
            <img
              src="/goat-mark.png"
              alt="GOAT Vault"
              className="w-7 h-7 object-contain invert opacity-90 group-hover:opacity-100 transition-opacity"
            />
            <span className="font-mono text-sm sm:text-[15px] tracking-tight text-white">
              <span className="text-neutral-500">/*goat*/</span>{' '}
              <span className="font-semibold">vault</span>
            </span>
          </Link>
        </div>

        {/* Center: Search Trigger */}
        <div className="hidden md:flex flex-1 max-w-md mx-6">
          <div
            onClick={onOpenSearch}
            className="w-full flex items-center justify-between px-3.5 py-1.5 text-xs font-mono text-neutral-500 bg-[#111111] hover:bg-[#161616] border border-white/10 hover:border-white/20 rounded-full cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-neutral-500" />
              <span>// search problems, topics...</span>
            </span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-neutral-400 bg-black border border-white/10 rounded">
              /
            </kbd>
          </div>
        </div>

        {/* Right: Quick Actions */}
        <div className="flex items-center gap-2.5">
          <Link
            to="/tricks"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs sm:text-sm font-medium text-white bg-[#f25c19] hover:bg-[#ff6d2c] rounded-full transition-colors"
            title="Known Tricks & Patterns"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Known Tricks</span>
            <span className="md:hidden">Tricks</span>
          </Link>

          <button
            onClick={() => navigate('/problems/new')}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs sm:text-sm font-medium text-[#f3f0eb] bg-transparent hover:bg-white/[0.06] border border-white/25 hover:border-white/60 rounded-full transition-colors active:scale-95"
          >
            <Plus className="w-3.5 h-3.5 text-[#f25c19]" />
            <span className="hidden sm:inline">Add Problem</span>
            <span className="sm:hidden">Add</span>
          </button>
        </div>
      </div>
    </header>
  );
};
