import React, { useState } from 'react';
import { Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { api } from '../api/client';
import type { CardTypeItem } from '../types';

interface EditableCardType {
  id: number; // positive = persisted in DB, negative = newly added locally
  name: string;
  prompt: string;
}

interface CardTypeManagerModalProps {
  cardTypes: CardTypeItem[];
  onSaved: (types: CardTypeItem[]) => void;
  onClose: () => void;
}

export function CardTypeManagerModal({ cardTypes, onSaved, onClose }: CardTypeManagerModalProps) {
  const [items, setItems] = useState<EditableCardType[]>(() =>
    cardTypes.map((t) => ({ id: t.id, name: t.name, prompt: t.prompt }))
  );
  const [deletedIds, setDeletedIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleAdd = () => {
    setItems((prev) => [
      ...prev,
      {
        id: -Date.now(),
        name: '新卡片类型',
        prompt: '请说明 front（卡头）和 back（卡面）的具体格式与要求...',
      },
    ]);
  };

  const handleChange = (idx: number, field: 'name' | 'prompt', value: string) => {
    setItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleDelete = (idx: number) => {
    const target = items[idx];
    if (target && target.id > 0) {
      setDeletedIds((prev) => [...prev, target.id]);
    }
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleReset = async () => {
    setSaving(true);
    setError('');
    try {
      const defaults = await api.resetCardTypes();
      setItems(defaults.map((t) => ({ id: t.id, name: t.name, prompt: t.prompt })));
      setDeletedIds([]);
      onSaved(defaults);
    } catch (err) {
      setError(err instanceof Error ? err.message : '恢复默认失败');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      for (const id of deletedIds) {
        await api.deleteCardType(id);
      }
      for (const item of items) {
        const name = item.name.trim();
        const prompt = item.prompt.trim();
        if (!name) continue;
        if (item.id > 0) {
          await api.updateCardType(item.id, name, prompt);
        } else {
          await api.createCardType(name, prompt);
        }
      }
      const fresh = await api.listCardTypes();
      onSaved(fresh);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-[28px] shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden border border-slate-200"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-[#F8FAFD]">
          <div>
            <h3 className="font-semibold text-slate-900 text-lg">管理卡片类型与提示词</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              数据同步保存在你的账号中；选中某个类型后，每次发送对话都会附带对应的格式提示词
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-200/70 text-slate-500 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          {items.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-sm">
              暂无自定义卡片类型，点击下方「添加卡片类型」或「恢复默认」。
            </div>
          ) : (
            items.map((item, idx) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl border border-slate-200 bg-[#F8FAFD]/60 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      类型名称
                    </label>
                    <input
                      type="text"
                      required
                      value={item.name}
                      onChange={(e) => handleChange(idx, 'name', e.target.value)}
                      placeholder="例如：单词卡、错题卡、代码片段卡"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:ring-2 focus:ring-[#1A73E8] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(idx)}
                    title="删除此类型"
                    className="mt-5 p-2 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    附带提示词（格式与生成要求）
                  </label>
                  <textarea
                    rows={2}
                    value={item.prompt}
                    onChange={(e) => handleChange(idx, 'prompt', e.target.value)}
                    placeholder="描述你希望 AI 生成的 front 和 back 结构要求..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:ring-2 focus:ring-[#1A73E8] focus:outline-none resize-y"
                  />
                </div>
              </div>
            ))
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleAdd}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#E8F0FE] text-[#1967D2] hover:bg-blue-100 text-xs font-medium transition"
              >
                <Plus className="w-4 h-4" /> 添加卡片类型
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-medium transition"
              >
                <RotateCcw className="w-3.5 h-3.5" /> 恢复默认
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full text-sm text-slate-600 hover:bg-slate-100 transition"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-full bg-[#1A73E8] hover:bg-[#1765CC] disabled:opacity-60 text-white text-sm font-medium transition"
              >
                {saving ? '保存中...' : '保存配置'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
