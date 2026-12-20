import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Code2,
  AlertCircle,
  Layers,
  ArrowRight,
  Tag as TagIcon,
  Plus
} from 'lucide-react';
import { statsService } from '../services/api';
import { DifficultyBadge } from '../components/DifficultyBadge';
import { PlatformBadge } from '../components/PlatformBadge';
import { formatRelativeTime } from '../utils/helpers';

export const DashboardPage = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await statsService.getDashboardStats();
      if (res.success) {
        setStats(res.stats);
      }
    } catch (err) {
      console.error('Error fetching dashboard stats:', err);
      setError('Failed to load statistics. Ensure the server is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse max-w-6xl mx-auto">
        <div className="h-28 bg-[#111111] rounded-2xl border border-white/10" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="h-64 bg-[#111111] rounded-2xl border border-white/10" />
          <div className="h-64 bg-[#111111] rounded-2xl border border-white/10" />
          <div className="h-64 bg-[#111111] rounded-2xl border border-white/10" />
        </div>
        <div className="h-64 bg-[#111111] rounded-2xl border border-white/10" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-[#1b0e0e] border border-rose-500/30 rounded-2xl p-6 text-center text-rose-300 max-w-xl mx-auto">
        <AlertCircle className="w-8 h-8 mx-auto mb-2 text-rose-400" />
        <p className="font-medium text-sm">{error}</p>
        <button
          onClick={fetchStats}
          className="mt-4 px-4 py-2 bg-[#f25c19] text-white text-xs font-semibold rounded-full hover:bg-[#ff6d2c] transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  const {
    totalProblems = 0,
    byPlatform = [],
    byDifficulty = { Easy: 0, Medium: 0, Hard: 0, Unknown: 0 },
    byTopic = [],
    recentlyAdded = []
  } = stats || {};

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Total Number of Problems Solved Across All Platforms */}
      <div className="bg-[#111111] border border-white/10 rounded-2xl p-6 flex items-center justify-between">
        <div>
          <p className="font-mono text-[11px] font-medium text-neutral-500 uppercase tracking-wider">
            Total Solved
          </p>
          <h2 className="font-editorial text-4xl font-light text-[#f3f0eb] mt-1 tracking-tight">
            {totalProblems}
          </h2>
          <p className="text-xs text-neutral-500 mt-1">Across all platforms</p>
        </div>
        <div className="w-12 h-12 rounded-xl bg-[#1f1610] border border-[#f25c19]/30 flex items-center justify-center text-[#f25c19]">
          <Code2 className="w-6 h-6" />
        </div>
      </div>

      {/* Analytics: Difficulty Distribution, Problems by Platform, Top Topics & Tags */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Difficulty Distribution */}
        <div className="bg-[#111111] border border-white/10 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-medium text-[#f3f0eb] flex items-center gap-2 mb-4">
              <span className="w-2 h-2 rounded-full bg-[#f25c19]" />
              Difficulty Distribution
            </h3>

            <div className="space-y-3.5">
              {[
                { label: 'Easy', count: byDifficulty.Easy || 0, color: 'bg-emerald-500', text: 'text-emerald-400' },
                { label: 'Medium', count: byDifficulty.Medium || 0, color: 'bg-[#f25c19]', text: 'text-[#fb923c]' },
                { label: 'Hard', count: byDifficulty.Hard || 0, color: 'bg-rose-500', text: 'text-rose-400' },
                ...(byDifficulty.Unknown > 0
                  ? [{ label: 'Unknown', count: byDifficulty.Unknown, color: 'bg-neutral-500', text: 'text-neutral-400' }]
                  : [])
              ].map((diff) => {
                const percentage = totalProblems > 0 ? Math.round((diff.count / totalProblems) * 100) : 0;
                return (
                  <div key={diff.label}>
                    <div className="flex items-center justify-between text-xs font-medium mb-1.5">
                      <span className={diff.text}>{diff.label}</span>
                      <span className="font-mono text-neutral-400">
                        {diff.count} <span className="text-neutral-600">({percentage}%)</span>
                      </span>
                    </div>
                    <div className="w-full bg-[#1a1a1a] rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-1.5 rounded-full ${diff.color} transition-all duration-500`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-3.5 border-t border-white/[0.08] flex items-center justify-between font-mono text-[11px] text-neutral-500">
            <span>Standard DSA ratios</span>
            <span className="text-neutral-300">100% Calculated</span>
          </div>
        </div>

        {/* Problems by Platform */}
        <div className="bg-[#111111] border border-white/10 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-medium text-[#f3f0eb] flex items-center gap-2 mb-4">
              <Layers className="w-4 h-4 text-[#f25c19]" />
              Problems by Platform
            </h3>

            {byPlatform.length === 0 ? (
              <p className="text-xs text-neutral-600 italic">No platform data available yet.</p>
            ) : (
              <div className="space-y-2">
                {byPlatform.map((item) => (
                  <div
                    key={item.platform}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0b0b0b] border border-white/[0.06]"
                  >
                    <span className="text-xs font-medium text-[#f3f0eb]">
                      {item.platform}
                    </span>
                    <div className="flex items-center gap-2.5 font-mono">
                      <span className="text-xs font-semibold text-[#fb923c] bg-[#1a1410] px-2 py-0.5 rounded border border-[#f25c19]/25">
                        {item.count}
                      </span>
                      <span className="text-[11px] text-neutral-500 w-10 text-right">
                        {item.percentage}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.08] text-right">
            <Link
              to="/problems"
              className="text-xs font-mono text-[#fb923c] hover:text-white inline-flex items-center gap-1 transition-colors"
            >
              <span>View all problems</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Top Topics & Tags */}
        <div className="bg-[#111111] border border-white/10 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-medium text-[#f3f0eb] flex items-center gap-2 mb-4">
              <TagIcon className="w-4 h-4 text-[#f25c19]" />
              Top Topics &amp; Tags
            </h3>

            {byTopic.length === 0 ? (
              <p className="text-xs text-neutral-600 italic">No topics recorded yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {byTopic.map((item) => (
                  <Link
                    key={item.topic}
                    to={`/problems?topic=${encodeURIComponent(item.topic)}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-[#181818] hover:bg-[#222222] text-neutral-200 border border-white/10 hover:border-[#f25c19]/40 transition-colors"
                  >
                    <span>{item.topic}</span>
                    <span className="font-mono text-[10px] text-[#fb923c] bg-[#0c0c0c] px-1.5 rounded border border-white/10">
                      {item.count}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.08] text-xs font-mono text-neutral-500">
            Click any topic to filter problems.
          </div>
        </div>
      </div>

      {/* Recently Added Problems */}
      <div className="bg-[#111111] border border-white/10 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-medium text-[#f3f0eb] flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#f25c19]" />
            Recently Added Problems
          </h3>
          <Link
            to="/problems"
            className="text-xs font-mono text-[#fb923c] hover:text-white inline-flex items-center gap-1 transition-colors"
          >
            <span>View all</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {recentlyAdded.length === 0 ? (
          <div className="p-8 text-center bg-[#0b0b0b] rounded-xl border border-dashed border-white/15">
            <Code2 className="w-8 h-8 text-neutral-600 mx-auto mb-2" />
            <p className="text-xs font-medium text-neutral-400">No problems added yet</p>
            <Link
              to="/problems/new"
              className="mt-2 inline-flex items-center gap-1 text-xs font-mono text-[#fb923c] hover:underline"
            >
              <Plus className="w-3 h-3" />
              <span>Add your first question</span>
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.07]">
            {recentlyAdded.map((prob) => (
              <div
                key={prob._id}
                className="py-3 flex items-center justify-between gap-3 group"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-neutral-500">
                      #{prob.problemNumber}
                    </span>
                    <Link
                      to={`/problems/${prob._id}`}
                      className="text-sm font-medium text-[#f3f0eb] group-hover:text-[#fb923c] truncate block transition-colors"
                    >
                      {prob.title}
                    </Link>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <PlatformBadge
                      platform={prob.platform}
                      customPlatformName={prob.customPlatformName}
                      size="xs"
                    />
                    <DifficultyBadge difficulty={prob.difficulty} size="xs" />
                    <span className="text-[11px] font-mono text-neutral-500">
                      Added {formatRelativeTime(prob.createdAt)}
                    </span>
                  </div>
                </div>

                <Link
                  to={`/problems/${prob._id}`}
                  className="p-1.5 text-neutral-500 hover:text-[#fb923c] rounded-lg hover:bg-white/5 transition-colors"
                >
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
