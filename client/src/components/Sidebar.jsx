import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Monitor,
  LayoutDashboard,
  Code2,
  Lightbulb,
  Layers,
  PlusCircle,
  HardDrive,
  Settings,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export const Sidebar = ({ isCollapsed, onToggleCollapse, isMobileOpen, onCloseMobile }) => {
  const navItems = [
    { to: '/desktop', label: 'Desktop', icon: Monitor, end: true },
    { to: '/problems', label: 'All Problems', icon: Code2, end: true },
    { to: '/tricks', label: 'Known Tricks', icon: Lightbulb, end: false },
    { to: '/patterns', label: 'Patterns', icon: Layers, end: true },
    { to: '/problems/new', label: 'Add Problem', icon: PlusCircle, end: true },
    { to: '/storage', label: 'Data Transfer', icon: HardDrive, end: true },
    { to: '/settings', label: 'Settings', icon: Settings, end: true },
    { to: '/dashboard', label: 'Stats', icon: LayoutDashboard, end: true }
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 flex flex-col bg-[#0a0a0a] border-r border-white/10 transition-all duration-300 ease-in-out ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${isCollapsed ? 'w-16' : 'w-60'}`}
      >
        {/* Top bar */}
        <div className="h-12 flex items-center justify-between px-4 border-b border-white/[0.06]">
          {!isCollapsed && (
            <span className="text-xs font-medium tracking-wide text-white">
              Workspace
            </span>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex items-center justify-center w-6 h-6 rounded text-neutral-500 hover:text-white hover:bg-white/5 transition-colors ml-auto"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `relative flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[#141414] text-[#f3f0eb] border border-white/10'
                      : 'text-neutral-500 hover:bg-white/[0.04] hover:text-neutral-200 border border-transparent'
                  } ${isCollapsed ? 'justify-center px-2' : ''}`
                }
                title={isCollapsed ? item.label : undefined}
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-4 h-4 flex-shrink-0 ${
                        isActive ? 'text-[#f25c19]' : ''
                      }`}
                    />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                    {isActive && !isCollapsed && (
                      <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#f25c19]" />
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </aside>
    </>
  );
};
