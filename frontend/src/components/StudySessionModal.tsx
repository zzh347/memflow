import { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, Eye, RotateCw, Sparkles, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { api } from '../api/client';
import type { DeckNode, QueueResponse } from '../types';

interface StudySessionModalProps {
  deck: DeckNode;
  mode: 'study' | 'review';
  onClose: () => void;
  onFinished: () => void;
}

export function StudySessionModal({
  deck,
  mode,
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
            ? await api.getStudyQueue(deck.id, opts)
            : await api.getReviewQueue(deck.id, opts);
        setQueue(res);
        setIndex(0);
        setRevealed(false);
      } finally {
        setLoading(false);
      }
    },
    [deck.id, mode]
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
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4 md:p-6">
      <div className="bg-white rounded-[28px] shadow-2xl w-full max-w-4xl h-[82vh] min-h-[540px] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-8 py-5 border-b border-slate-100 flex items-center justify-between bg-[#F8FAFD]">
          <div className="flex items-center gap-3">
            <span
              className={`px-3 py-1 rounded-full text-xs font-medium ${
                mode === 'study' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              {mode === 'study' ? '学习新卡' : '复习记忆'}
            </span>
            <h3 className="font-semibold text-slate-900 text-lg">{deck.name}</h3>
            {queue && !isDone && (
              <span className="text-sm text-slate-500 ml-2">
                第 {index + 1} / {queue.cards.length} 张
              </span>
            )}
          </div>
          <button
            onClick={() => {
              onFinished();
              onClose();
            }}
            className="p-2 rounded-full hover:bg-slate-200/70 text-slate-500 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-8 md:p-10 flex-1 overflow-y-auto flex flex-col justify-between">
          {loading ? (
            <div className="flex-1 flex items-center justify-center text-slate-500 text-base">
              加载卡片队列中...
            </div>
          ) : isDone ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <CheckCircle2 className="w-16 h-16 text-emerald-600 mb-4" />
              <h4 className="text-2xl font-semibold text-slate-900 mb-2">
                {queue?.limit_reached
                  ? `今日${mode === 'study' ? '学习' : '复习'}上限已达成`
                  : completedCount > 0
                  ? '本轮记忆已完成'
                  : `暂无待${mode === 'study' ? '学习' : '复习'}的卡片`}
              </h4>
              <p className="text-sm text-slate-600 mb-8 max-w-md">
                {completedCount > 0
                  ? `本次共完成了 ${completedCount} 张卡片。`
                  : queue?.limit_reached
                  ? `今日已完成 ${queue.done_today} / ${queue.daily_limit} 张。`
                  : mode === 'study'
                  ? '该卡组的新卡片都已经学习过，现在它们已进入复习队列。'
                  : '目前没有到期的复习卡片。'}
              </p>

              <div className="flex flex-wrap gap-3 justify-center">
                {queue?.limit_reached && (
                  <button
                    onClick={() => loadQueue({ ignore_limit: true })}
                    className="px-5 py-2.5 rounded-full bg-[#E8F0FE] text-[#1967D2] hover:bg-blue-100 text-sm font-medium flex items-center gap-2 transition"
                  >
                    <Sparkles className="w-4 h-4" /> 突破每日上限继续
                  </button>
                )}
                {mode === 'review' && !queue?.limit_reached && (
                  <button
                    onClick={() => loadQueue({ ahead: true, ignore_limit: true })}
                    className="px-5 py-2.5 rounded-full bg-amber-50 text-amber-800 hover:bg-amber-100 text-sm font-medium flex items-center gap-2 transition"
                  >
                    <RotateCw className="w-4 h-4" /> 提前复习所有已学卡片
                  </button>
                )}
                <button
                  onClick={() => {
                    onFinished();
                    onClose();
                  }}
                  className="px-6 py-2.5 rounded-full bg-[#1A73E8] text-white hover:bg-[#1765CC] text-sm font-medium transition"
                >
                  返回卡组
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-6 my-auto">
                {/* Front (卡头) */}
                <div className="p-8 rounded-3xl bg-[#F8FAFD] border border-slate-200/80 text-center">
                  <div className="text-xs font-medium text-slate-500 mb-3">
                    卡头 · {currentCard?.card_type}
                  </div>
                  <div className="card-markdown text-2xl md:text-3xl font-semibold text-slate-900">
                    <ReactMarkdown>{currentCard?.front ?? ''}</ReactMarkdown>
                  </div>
                </div>

                {/* Back (卡面) */}
                {revealed && (
                  <div className="p-8 rounded-3xl bg-white border border-blue-200 shadow-sm">
                    <div className="text-xs font-medium text-[#1A73E8] mb-3">卡面详细内容</div>
                    <div className="card-markdown text-base text-slate-800 leading-relaxed">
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
                    className="w-full py-4 rounded-full bg-[#1A73E8] hover:bg-[#1765CC] text-white font-medium text-base flex items-center justify-center gap-2 shadow-sm transition"
                  >
                    <Eye className="w-5 h-5" />
                    <span>显示卡面 (Space)</span>
                  </button>
                ) : (
                  <div>
                    <div className="text-xs text-slate-500 text-center mb-3">
                      选择下次出现时间（固定间隔，按数字键 1-{queue?.deck.interval_options.length} 快捷选择）
                    </div>
                    <div className="flex flex-wrap gap-2.5 justify-center">
                      {queue?.deck.interval_options.map((opt, idx) => (
                        <button
                          key={`${opt.label}-${idx}`}
                          disabled={submitting}
                          onClick={() => handleRate(opt.minutes)}
                          className="flex-1 min-w-[110px] py-3 px-4 rounded-2xl border border-slate-200 bg-white hover:border-[#1A73E8] hover:bg-[#E8F0FE]/60 text-slate-800 font-medium text-sm transition flex flex-col items-center"
                        >
                          <span>{opt.label}</span>
                          <span className="text-xs text-slate-400 mt-0.5">[{idx + 1}]</span>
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
