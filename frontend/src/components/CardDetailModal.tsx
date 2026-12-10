import { Edit3, Trash2, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import type { Card } from '../types';

interface CardDetailModalProps {
  card: Card;
  onClose: () => void;
  onEdit: (card: Card) => void;
  onDelete: (card: Card) => void;
}

export function CardDetailModal({ card, onClose, onEdit, onDelete }: CardDetailModalProps) {
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-[28px] shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden border border-slate-200"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                card.study_count === 0
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {card.study_count === 0 ? '未学新卡' : `已学习 ${card.study_count} 次`}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-xs">
              {card.card_type}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                onClose();
                onEdit(card);
              }}
              className="p-2 rounded-full text-slate-600 hover:bg-slate-100 transition"
              title="编辑卡片"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                onClose();
                onDelete(card);
              }}
              className="p-2 rounded-full text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition"
              title="删除卡片"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-full text-slate-500 hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 md:p-8 overflow-y-auto space-y-5">
          <div className="p-5 rounded-2xl bg-[#F8FAFD] border border-slate-200/80">
            <div className="text-xs font-medium text-slate-500 mb-2">卡头</div>
            <div className="card-markdown text-lg font-semibold text-slate-900">
              <ReactMarkdown>{card.front}</ReactMarkdown>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-slate-200/80">
            <div className="text-xs font-medium text-[#1A73E8] mb-2">卡面详细内容</div>
            <div className="card-markdown text-sm md:text-base text-slate-800 leading-relaxed">
              <ReactMarkdown>{card.back}</ReactMarkdown>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-slate-500 pt-1">
            <span>创建时间：{new Date(card.created_at).toLocaleString()}</span>
            {card.next_review_at && (
              <span>下次复习：{new Date(card.next_review_at).toLocaleString()}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
