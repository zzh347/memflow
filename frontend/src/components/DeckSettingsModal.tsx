import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { api } from '../api/client';
import type { DeckNode, IntervalOption, SortOrder } from '../types';

type TimeUnit = 'minute' | 'hour' | 'day' | 'month';

interface IntervalRow {
  value: number;
  unit: TimeUnit;
}

const UNIT_MULTIPLIER: Record<TimeUnit, number> = {
  minute: 1,
  hour: 60,
  day: 1440,
  month: 43200, // 30 days
};

const UNIT_LABEL: Record<TimeUnit, string> = {
  minute: '分钟',
  hour: '小时',
  day: '天',
  month: '个月',
};

function minutesToRow(minutes: number): IntervalRow {
  if (minutes > 0 && minutes % 43200 === 0) {
    return { value: minutes / 43200, unit: 'month' };
  }
  if (minutes > 0 && minutes % 1440 === 0) {
    return { value: minutes / 1440, unit: 'day' };
  }
  if (minutes > 0 && minutes % 60 === 0) {
    return { value: minutes / 60, unit: 'hour' };
  }
  return { value: Math.max(1, minutes), unit: 'minute' };
}

function rowToOption(row: IntervalRow): IntervalOption {
  const val = Math.max(1, Math.floor(row.value || 1));
  return {
    label: `${val}${UNIT_LABEL[row.unit]}后`,
    minutes: val * UNIT_MULTIPLIER[row.unit],
  };
}

const DEFAULT_ROWS: IntervalRow[] = [
  { value: 1, unit: 'minute' },
  { value: 10, unit: 'minute' },
  { value: 1, unit: 'day' },
  { value: 3, unit: 'day' },
  { value: 7, unit: 'day' },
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
    study_sort_order: SortOrder;
    review_sort_order: SortOrder;
    interval_options: IntervalOption[];
    save_as_default: boolean;
  }) => Promise<void>;
}

export function DeckSettingsModal({ deck, parentId, onClose, onSave }: DeckSettingsModalProps) {
  const [name, setName] = useState(deck?.name ?? '');
  const [description, setDescription] = useState(deck?.description ?? '');
  const [dailyNew, setDailyNew] = useState(deck?.daily_new_limit ?? 20);
  const [dailyReview, setDailyReview] = useState(deck?.daily_review_limit ?? 50);
  const [studySortOrder, setStudySortOrder] = useState<SortOrder>(
    deck?.study_sort_order ?? deck?.sort_order ?? 'created_desc'
  );
  const [reviewSortOrder, setReviewSortOrder] = useState<SortOrder>(
    deck?.review_sort_order ?? 'last_studied_asc'
  );
  const [rows, setRows] = useState<IntervalRow[]>(
    deck?.interval_options?.length ? deck.interval_options.map((o) => minutesToRow(o.minutes)) : DEFAULT_ROWS
  );
  const [saveAsDefault, setSaveAsDefault] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // When creating a new deck, load the user's saved default settings
  useEffect(() => {
    if (deck) return;
    api
      .getDeckDefaults()
      .then((defaults) => {
        setDailyNew(defaults.daily_new_limit);
        setDailyReview(defaults.daily_review_limit);
        setStudySortOrder(defaults.study_sort_order);
        setReviewSortOrder(defaults.review_sort_order);
        if (defaults.interval_options?.length) {
          setRows(defaults.interval_options.map((o) => minutesToRow(o.minutes)));
        }
      })
      .catch(() => {
        // fallback to built-in defaults
      });
  }, [deck]);

  const handleAddInterval = () => {
    setRows((prev) => [...prev, { value: 12, unit: 'hour' }]);
  };

  const handleRemoveInterval = (idx: number) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRowChange = (idx: number, patch: Partial<IntervalRow>) => {
    setRows((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('请输入卡组名称');
      return;
    }
    const validOptions = rows.filter((r) => r.value > 0).map(rowToOption);
    if (validOptions.length === 0) {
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
        study_sort_order: studySortOrder,
        review_sort_order: reviewSortOrder,
        interval_options: validOptions,
        save_as_default: saveAsDefault,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-[28px] shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-[#F8FAFD]">
          <h3 className="font-semibold text-slate-900 text-lg">
            {deck ? '卡组设置' : parentId ? '新建子卡组' : '新建卡组'}
          </h3>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-200/70 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 text-rose-700 text-sm border border-rose-200">{error}</div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">卡组名称</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：英语核心词汇 / 操作系统"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-[#1A73E8] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">描述（可选）</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="简要说明卡组用途"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-[#1A73E8] focus:outline-none"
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
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-[#1A73E8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">每日复习上限</label>
              <input
                type="number"
                min={1}
                value={dailyReview}
                onChange={(e) => setDailyReview(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-[#1A73E8] focus:outline-none"
              />
            </div>
          </div>

          {/* Separate Study & Review Sort Orders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">学习卡片出现顺序</label>
              <select
                value={studySortOrder}
                onChange={(e) => setStudySortOrder(e.target.value as SortOrder)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:ring-2 focus:ring-[#1A73E8] focus:outline-none"
              >
                <option value="created_desc">导入时间：从新到旧</option>
                <option value="created_asc">导入时间：从旧到新</option>
                <option value="random">随机顺序</option>
                <option value="study_count_asc">学习次数：从少到多</option>
                <option value="study_count_desc">学习次数：从多到少</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">复习卡片出现顺序</label>
              <select
                value={reviewSortOrder}
                onChange={(e) => setReviewSortOrder(e.target.value as SortOrder)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:ring-2 focus:ring-[#1A73E8] focus:outline-none"
              >
                <option value="last_studied_asc">学习时间：从旧到新（先最老）</option>
                <option value="last_studied_desc">学习时间：从新到旧（先最近）</option>
                <option value="created_desc">导入时间：从新到旧</option>
                <option value="created_asc">导入时间：从旧到新</option>
                <option value="random">随机顺序</option>
                <option value="study_count_asc">学习次数：从少到多</option>
                <option value="study_count_desc">学习次数：从多到少</option>
              </select>
            </div>
          </div>

          {/* Custom Interval Options with Value + Unit */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">自定义固定间隔选项</label>
                <p className="text-xs text-slate-400">翻面后显示为「数值 + 单位 + 后」</p>
              </div>
              <button
                type="button"
                onClick={handleAddInterval}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1967D2] hover:bg-blue-100 px-3 py-1.5 rounded-full bg-[#E8F0FE] transition"
              >
                <Plus className="w-3.5 h-3.5" /> 添加选项
              </button>
            </div>

            <div className="space-y-2">
              {rows.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={row.value}
                    onChange={(e) => handleRowChange(idx, { value: Number(e.target.value) })}
                    className="w-28 px-3 py-1.5 rounded-xl border border-slate-200 text-sm text-center focus:ring-2 focus:ring-[#1A73E8] focus:outline-none"
                  />
                  <select
                    value={row.unit}
                    onChange={(e) => handleRowChange(idx, { unit: e.target.value as TimeUnit })}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white focus:ring-2 focus:ring-[#1A73E8] focus:outline-none"
                  >
                    <option value="minute">分</option>
                    <option value="hour">小时</option>
                    <option value="day">天</option>
                    <option value="month">月</option>
                  </select>
                  <span className="flex-1 text-xs text-slate-500 pl-1">
                    显示为：<span className="font-medium text-slate-700">{rowToOption(row).label}</span>
                  </span>
                  <button
                    type="button"
                    disabled={rows.length <= 1}
                    onClick={() => handleRemoveInterval(idx)}
                    className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Save as Default Settings Checkbox */}
          <label className="flex items-center gap-2.5 pt-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={saveAsDefault}
              onChange={(e) => setSaveAsDefault(e.target.checked)}
              className="w-4 h-4 rounded text-[#1A73E8] focus:ring-[#1A73E8]"
            />
            <span className="text-xs text-slate-600">
              同时保存为我的默认卡组设置（下次新建卡组时自动继承）
            </span>
          </label>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-sm text-slate-600 hover:bg-slate-100"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-full text-sm font-medium bg-[#1A73E8] hover:bg-[#1765CC] text-white disabled:opacity-60"
            >
              {saving ? '保存中...' : '保存设置'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
