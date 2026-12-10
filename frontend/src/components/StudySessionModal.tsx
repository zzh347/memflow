import { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, Eye, RotateCw, Sparkles, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { api } from '../api/client';
import type { DeckNode, QueueResponse } from '../types';

interface StudySessionModalProps {
  deck: DeckNode;
  mode: 'study' | 'review';
  includeChildren: boolean;
  onClose: () => void;
  onFinished: () => void;
}

export function StudySessionModal({
  deck,
  mode,
  includeChildren,
  onClose,
  onFinished,
}: StudySessionModalProps) {
  const [queue, setQueue] = useState<QueueResponse | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);

  const loadQueue = useCallback(
    async (opts?: { ignore_limit?: boolean; ahead?: boolean }) => {
      setLoading(true);
      try {
        const res =
          mode === 'study'
            ? await api.getStudyQueue(deck.id, { include_children: includeChildren, ...opts })
            : await api.getReviewQueue(deck.id, { include_children: includeChildren, ...opts });
        setQueue(res);
        setIndex(0);
        setRevealed(false);
      } finally {
        setLoading(false);
      }
    },
    [deck.id, mode, includeChildren]
  );

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const currentCard = queue?.cards[index];

  const handleRate = useCallback(
    async (minutes: number) => {
      if (!currentCard || submitting) return;
      setSubmitting(true);
      try {
        await api.rateCard(currentCard.id, minutes);
        setCompletedCount((c) => c + 1);
        setRevealed(false);
        setIndex((i) => i + 1);
      } finally {
        setSubmitting(false);
      }
    },
    [currentCard, submitting]
  );

  // Keyboard shortcuts: Space to flip, 1-9 to select interval
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!currentCard || loading) return;
      if (e.code === 'Space' && !revealed) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && queue?.deck.interval_options) {
        const num = Number(e.key);
        if (num >= 1 && num <= queue.deck.interval_options.length) {
          e.preventDefault();
          handleRate(queue.deck.interval_options[num - 1].minutes);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, loading, revealed, queue, handleRate]);

  const isDone = !loading && (!queue || index >= queue.cards.length);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                mode === 'study' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
              }`}
            >
              {mode === 'study' ? '学习新卡' : '复习记忆'}
            </span>
            <h3 className="font-bold text-slate-900">{deck.name}</h3>
            {queue && !isDone && (
              <span className="text-xs text-slate-500 ml-2">
                {index + 1} / {queue.cards.length}
              </span>
            )}
          </div>
          <button
            onClick={() => {
              onFinished();
              onClose();
            }}
            className="p-1.5 rounded-lg hover:bg-slate-200/70 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 md:p-8 flex-1 overflow-y-auto flex flex-col justify-between min-h-[380px]">
          {loading ? (
            <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">加载卡片队列中...</div>
          ) : isDone ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <CheckCircle2 className="w-14 h-14 text-emerald-500 mb-3" />
              <h4 className="text-xl font-bold text-slate-900 mb-1">
                {queue?.limit_reached
                  ? `今日${mode === 'study' ? '学习' : '复习'}上限已达成`
                  : completedCount > 0
                  ? '本轮记忆已完成！'
                  : `暂无待${mode === 'study' ? '学习' : '复习'}的卡片`}
              </h4>
              <p className="text-sm text-slate-500 mb-6">
                {completedCount > 0
                  ? `本次共完成了 ${completedCount} 张卡片。`
                  : queue?.limit_reached
                  ? `今日已完成 ${queue.done_today} / ${queue.daily_limit} 张。`
                  : mode === 'study'
                  ? '该卡组的新卡片都已经学习过，现在它们已进入复习队列。'
                  : '目前没有到期的复习卡片。'}
              </p>

              <div className="flex flex-wrap gap-2 justify-center">
                {queue?.limit_reached && (
                  <button
                    onClick={() => loadQueue({ ignore_limit: true })}
                    className="px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-sm font-medium flex items-center gap-1.5"
                  >
                    <Sparkles className="w-4 h-4" /> 突破每日上限继续
                  </button>
                )}
                {mode === 'review' && !queue?.limit_reached && (
                  <button
                    onClick={() => loadQueue({ ahead: true, ignore_limit: true })}
                    className="px-4 py-2 rounded-xl bg-amber-50 text-amber-700 hover:bg-amber-100 text-sm font-medium flex items-center gap-1.5"
                  >
                    <RotateCw className="w-4 h-4" /> 提前复习所有已学卡片
                  </button>
                )}
                <button
                  onClick={() => {
                    onFinished();
                    onClose();
                  }}
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-sm font-medium"
                >
                  返回卡组
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-5">
                {/* Front (卡头) */}
                <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-2">
                    卡头 · {currentCard?.card_type}
                  </div>
                  <div className="card-markdown text-xl font-semibold text-slate-900">
                    <ReactMarkdown>{currentCard?.front ?? ''}</ReactMarkdown>
                  </div>
                </div>

                {/* Back (卡面) */}
                {revealed && (
                  <div className="p-6 rounded-2xl bg-indigo-50/50 border border-indigo-200/70 animate-fadeIn">
                    <div className="text-[11px] uppercase tracking-wider text-indigo-500 font-semibold mb-2">
                      卡面详细内容
                    </div>
                    <div className="card-markdown text-slate-800 text-sm md:text-base">
                      <ReactMarkdown>{currentCard?.back ?? ''}</ReactMarkdown>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Footer */}
              <div className="pt-6 mt-6 border-t border-slate-100">
                {!revealed ? (
                  <button
                    onClick={() => setRevealed(true)}
                    className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition"
                  >
                    <Eye className="w-4 h-4" />
                    <span>显示卡面 (Space)</span>
                  </button>
                ) : (
                  <div>
                    <div className="text-xs text-slate-400 text-center mb-2.5">
                      选择下次出现时间（固定间隔，按数字键 1-{queue?.deck.interval_options.length} 快捷选择）
                    </div>
                    <div className="flex flex-wrap gap-2 justify-center">
                      {queue?.deck.interval_options.map((opt, idx) => (
                        <button
                          key={`${opt.label}-${idx}`}
                          disabled={submitting}
                          onClick={() => handleRate(opt.minutes)}
                          className="flex-1 min-w-[96px] py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50 text-slate-800 font-medium text-sm transition flex flex-col items-center"
                        >
                          <span>{opt.label}</span>
                          <span className="text-[10px] text-slate-400 mt-0.5">[{idx + 1}]</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
