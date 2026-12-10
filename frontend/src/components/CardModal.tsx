import React, { useState } from 'react';
import { X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import type { Card } from '../types';

interface CardModalProps {
  deckId: number;
  card?: Card | null;
  onClose: () => void;
  onSave: (data: { deck_id: number; front: string; back: string; card_type: string }) => Promise<void>;
}

export function CardModal({ deckId, card, onClose, onSave }: CardModalProps) {
  const [front, setFront] = useState(card?.front ?? '');
  const [back, setBack] = useState(card?.back ?? '');
  const [cardType, setCardType] = useState(card?.card_type ?? 'general');
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim()) {
      setError('卡头和卡面内容均不能为空');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        deck_id: deckId,
        front: front.trim(),
        back: back.trim(),
        card_type: cardType,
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
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 text-lg">{card ? '编辑卡片' : '新建卡片'}</h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreview((p) => !p)}
              className="px-3 py-1 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700"
            >
              {preview ? '返回编辑' : 'Markdown 预览'}
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-sm border border-rose-200">{error}</div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">卡片类型</label>
            <select
              value={cardType}
              onChange={(e) => setCardType(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="general">通用卡片</option>
              <option value="vocab">单词卡片</option>
              <option value="qa">问答题</option>
              <option value="concept">知识点卡</option>
            </select>
          </div>

          {preview ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs font-medium text-slate-400 mb-1">卡头（封面）</div>
                <div className="card-markdown text-slate-900 font-medium">
                  <ReactMarkdown>{front || '*（空）*'}</ReactMarkdown>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-indigo-50/40 border border-indigo-100">
                <div className="text-xs font-medium text-indigo-400 mb-1">卡面（详细内容）</div>
                <div className="card-markdown text-slate-800">
                  <ReactMarkdown>{back || '*（空）*'}</ReactMarkdown>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  卡头（封面 / 单词 / 问题）
                </label>
                <textarea
                  rows={3}
                  required
                  value={front}
                  onChange={(e) => setFront(e.target.value)}
                  placeholder="例如：ephemeral 或 什么是 HTTP 幂等性？"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  卡面（详细内容，支持 Markdown）
                </label>
                <textarea
                  rows={6}
                  required
                  value={back}
                  onChange={(e) => setBack(e.target.value)}
                  placeholder="例如：音标、词性、释义、例句，或完整解答..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono"
                />
              </div>
            </>
          )}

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
              {saving ? '保存中...' : '保存卡片'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
