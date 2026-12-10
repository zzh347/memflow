import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { DeckNode, IntervalOption, SortOrder } from '../types';

const DEFAULT_INTERVALS: IntervalOption[] = [
  { label: '1分钟后', minutes: 1 },
  { label: '10分钟后', minutes: 10 },
  { label: '1天后', minutes: 1440 },
  { label: '3天后', minutes: 4320 },
  { label: '7天后', minutes: 10080 },
];

interface DeckSettingsModalProps {
  deck?: DeckNode | null;
  parentId?: number | null;
  onClose: () => void;
  onSave: (data: {
    name: string;
    description: string;
    parent_id: number | null;
    daily_new_limit: number;
    daily_review_limit: number;
    sort_order: SortOrder;
    interval_options: IntervalOption[];
  }) => Promise<void>;
}

export function DeckSettingsModal({ deck, parentId, onClose, onSave }: DeckSettingsModalProps) {
  const [name, setName] = useState(deck?.name ?? '');
  const [description, setDescription] = useState(deck?.description ?? '');
  const [dailyNew, setDailyNew] = useState(deck?.daily_new_limit ?? 20);
  const [dailyReview, setDailyReview] = useState(deck?.daily_review_limit ?? 50);
  const [sortOrder, setSortOrder] = useState<SortOrder>(deck?.sort_order ?? 'created_desc');
  const [intervals, setIntervals] = useState<IntervalOption[]>(
    deck?.interval_options?.length ? deck.interval_options : DEFAULT_INTERVALS
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAddInterval = () => {
    setIntervals([...intervals, { label: '12小时后', minutes: 720 }]);
  };

  const handleRemoveInterval = (idx: number) => {
    if (intervals.length <= 1) return;
    setIntervals(intervals.filter((_, i) => i !== idx));
  };

  const handleIntervalChange = (idx: number, field: 'label' | 'minutes', value: string | number) => {
    setIntervals(
      intervals.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('请输入卡组名称');
      return;
    }
    const validIntervals = intervals.filter((i) => i.label.trim() && i.minutes > 0);
    if (validIntervals.length === 0) {
      setError('请至少保留一个有效的复习间隔选项');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave({
        name: name.trim(),
        description: description.trim(),
        parent_id: deck ? deck.parent_id : (parentId ?? null),
        daily_new_limit: Math.max(1, dailyNew),
        daily_review_limit: Math.max(1, dailyReview),
        sort_order: sortOrder,
        interval_options: validIntervals,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 text-lg">
            {deck ? '卡组设置' : parentId ? '新建子卡组' : '新建卡组'}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-sm border border-rose-200">{error}</div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">卡组名称</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：英语核心词汇 / 操作系统"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">描述（可选）</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="简要说明卡组用途"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">每日学习新卡上限</label>
              <input
                type="number"
                min={1}
                value={dailyNew}
                onChange={(e) => setDailyNew(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">每日复习上限</label>
              <input
                type="number"
                min={1}
                value={dailyReview}
                onChange={(e) => setDailyReview(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">卡片出现顺序</label>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="created_desc">导入时间：从新到旧</option>
              <option value="created_asc">导入时间：从旧到新</option>
              <option value="random">随机顺序</option>
              <option value="study_count_asc">学习次数：从少到多</option>
              <option value="study_count_desc">学习次数：从多到少</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">自定义固定间隔选项</label>
                <p className="text-[11px] text-slate-400">翻面后显示以下按钮，点击即按固定时间安排下次复习</p>
              </div>
              <button
                type="button"
                onClick={handleAddInterval}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 px-2.5 py-1 rounded-lg bg-indigo-50"
              >
                <Plus className="w-3.5 h-3.5" /> 添加选项
              </button>
            </div>

            <div className="space-y-2">
              {intervals.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={opt.label}
                    onChange={(e) => handleIntervalChange(idx, 'label', e.target.value)}
                    placeholder="按钮文案，如 1天后"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-sm"
                  />
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={1}
                      value={opt.minutes}
                      onChange={(e) => handleIntervalChange(idx, 'minutes', Number(e.target.value))}
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-200 text-sm text-right"
                    />
                    <span className="text-xs text-slate-500 w-8">分钟</span>
                  </div>
                  <button
                    type="button"
                    disabled={intervals.length <= 1}
                    onClick={() => handleRemoveInterval(idx)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-60"
            >
              {saving ? '保存中...' : '保存设置'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
