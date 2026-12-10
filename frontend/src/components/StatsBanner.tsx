import { BookOpen, Clock, Flame, Layers } from 'lucide-react';
import type { OverviewStats } from '../types';

export function StatsBanner({ stats }: { stats: OverviewStats | null }) {
  if (!stats) return null;

  const days: { date: string; total: number; study: number; review: number }[] = [];
  const byDate = new Map(stats.heatmap.map((d) => [d.date, d]));
  for (let i = 13; i >= 0; i--) {
    const dt = new Date();
    dt.setDate(dt.getDate() - i);
    const key = dt.toISOString().slice(0, 10);
    const item = byDate.get(key);
    days.push({
      date: key,
      total: item?.total_count ?? 0,
      study: item?.study_count ?? 0,
      review: item?.review_count ?? 0,
    });
  }
  const maxDay = Math.max(1, ...days.map((d) => d.total));

  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80">
        <div className="flex items-center justify-between text-slate-600 text-xs font-medium mb-1.5">
          <span>总卡组 / 卡片</span>
          <Layers className="w-4 h-4 text-[#1A73E8]" />
        </div>
        <div className="text-2xl font-semibold text-slate-900">
          {stats.total_decks}{' '}
          <span className="text-sm font-normal text-slate-500">/ {stats.total_cards}</span>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4 border border-slate-200/80">
        <div className="flex items-center justify-between text-slate-600 text-xs font-medium mb-1.5">
          <span>待学习新卡</span>
          <BookOpen className="w-4 h-4 text-emerald-600" />
        </div>
        <div className="text-2xl font-semibold text-emerald-700">{stats.new_cards}</div>
      </div>

      <div className="bg-white rounded-2xl p-4 border border-slate-200/80">
        <div className="flex items-center justify-between text-slate-600 text-xs font-medium mb-1.5">
          <span>待复习卡片</span>
          <Clock className="w-4 h-4 text-amber-600" />
        </div>
        <div className="text-2xl font-semibold text-amber-700">{stats.review_due_cards}</div>
      </div>

      <div className="bg-white rounded-2xl p-4 border border-slate-200/80">
        <div className="flex items-center justify-between text-slate-600 text-xs font-medium mb-1.5">
          <span>今日已学 / 已复习</span>
          <Flame className="w-4 h-4 text-rose-600" />
        </div>
        <div className="text-2xl font-semibold text-slate-900">
          {stats.today_studied}{' '}
          <span className="text-sm font-normal text-slate-500">/ {stats.today_reviewed}</span>
        </div>
      </div>

      <div className="col-span-2 lg:col-span-1 bg-white rounded-2xl p-4 border border-slate-200/80 flex flex-col justify-between">
        <div className="text-xs font-medium text-slate-600 mb-2">近 14 天记忆热力</div>
        <div className="flex items-end gap-1 h-8">
          {days.map((d) => {
            const pct = d.total === 0 ? 12 : Math.max(22, Math.round((d.total / maxDay) * 100));
            return (
              <div
                key={d.date}
                title={`${d.date}: 学习 ${d.study} 张, 复习 ${d.review} 张`}
                className={`flex-1 rounded-sm transition-all ${
                  d.total === 0
                    ? 'bg-slate-100'
                    : d.total >= maxDay * 0.7
                    ? 'bg-[#1A73E8]'
                    : 'bg-[#8AB4F8]'
                }`}
                style={{ height: `${pct}%` }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
