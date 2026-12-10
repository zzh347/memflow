import React, { useMemo, useState } from 'react';
import {
  Bot,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Import,
  PlusCircle,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Terminal,
  X,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { api } from '../api/client';
import type { AgentMessage, DeckNode, GeneratedCard } from '../types';

interface AIFloatingWidgetProps {
  decks: DeckNode[];
  activeDeckId: number | null;
  onImported: () => void;
}

interface FlatDeckOption {
  id: number;
  label: string;
}

function flattenDecks(nodes: DeckNode[], prefix = ''): FlatDeckOption[] {
  const result: FlatDeckOption[] = [];
  for (const n of nodes) {
    const label = prefix ? `${prefix} / ${n.name}` : n.name;
    result.push({ id: n.id, label });
    if (n.children?.length) {
      result.push(...flattenDecks(n.children, label));
    }
  }
  return result;
}

export function AIFloatingWidget({ decks, activeDeckId, onImported }: AIFloatingWidgetProps) {
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [candidates, setCandidates] = useState<GeneratedCard[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [cardTypeHint, setCardTypeHint] = useState('vocab');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [targetDeckId, setTargetDeckId] = useState<number | ''>(activeDeckId ?? '');
  const [showTrace, setShowTrace] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const flatDecks = useMemo(() => flattenDecks(decks), [decks]);

  // Keep target deck synced when user hasn't picked one yet
  const effectiveDeckId =
    targetDeckId !== '' ? Number(targetDeckId) : activeDeckId ?? flatDecks[0]?.id ?? 0;

  const ensureSession = async (): Promise<string> => {
    if (sessionId) return sessionId;
    const created = await api.createAISession('AI 制卡对话');
    setSessionId(created.agent_session_id);
    return created.agent_session_id;
  };

  const handleNewSession = async () => {
    setLoading(true);
    setStatusMsg('');
    try {
      const created = await api.createAISession('AI 制卡对话');
      setSessionId(created.agent_session_id);
      setMessages([]);
      setCandidates([]);
      setSelectedIndices(new Set());
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : '创建会话失败');
    } finally {
      setLoading(false);
    }
  };

  const applyChatResponse = (res: {
    messages: AgentMessage[];
    generated_cards: GeneratedCard[];
  }) => {
    setMessages(res.messages);
    if (res.generated_cards.length > 0) {
      setCandidates(res.generated_cards);
      setSelectedIndices(new Set(res.generated_cards.map((_, idx) => idx)));
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || loading) return;

    const userText = input.trim();
    const typeLabel =
      cardTypeHint === 'vocab'
        ? '单词卡（含音标、词性、释义、例句）'
        : cardTypeHint === 'qa'
        ? '问答题（卡头放问题，卡面放详细解答）'
        : cardTypeHint === 'concept'
        ? '知识点卡（卡头放核心概念，卡面放原理与要点）'
        : '自定义记忆卡片';

    const promptToSend =
      messages.length === 0 ? `[期望卡片类型: ${typeLabel}]\n${userText}` : userText;

    setInput('');
    setStatusMsg('');
    setLoading(true);
    // Optimistically show user message
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: promptToSend, timestamp: new Date().toISOString() },
    ]);

    try {
      const sid = await ensureSession();
      const res = await api.chatAI(sid, promptToSend);
      applyChatResponse(res);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'AI 调用失败');
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = async () => {
    if (!sessionId || loading) return;
    setLoading(true);
    setStatusMsg('');
    try {
      const res = await api.retryAI(sessionId);
      applyChatResponse(res);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : '重试失败');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelect = (idx: number) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIndices.size === candidates.length) {
      setSelectedIndices(new Set());
    } else {
      setSelectedIndices(new Set(candidates.map((_, idx) => idx)));
    }
  };

  const handleImport = async () => {
    if (!effectiveDeckId) {
      setStatusMsg('请先创建一个卡组后再导入');
      return;
    }
    const chosen = candidates.filter((_, idx) => selectedIndices.has(idx));
    if (chosen.length === 0) {
      setStatusMsg('请至少勾选一张卡片');
      return;
    }
    setImporting(true);
    setStatusMsg('');
    try {
      const res = await api.batchCreateCards(effectiveDeckId, chosen);
      setStatusMsg(`成功导入 ${res.imported_count} 张卡片！`);
      onImported();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : '导入失败');
    } finally {
      setImporting(false);
    }
  };

  const displayMessages = messages.filter((m) => showTrace || m.role === 'user' || m.role === 'ai');

  return (
    <>
      {/* Floating Trigger Button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-40 flex items-center gap-2 px-5 py-3.5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-semibold shadow-lg hover:shadow-xl hover:scale-105 transition"
        >
          <Sparkles className="w-5 h-5 text-amber-300" />
          <span>AI 制卡助手</span>
        </button>
      )}

      {/* Floating Interactive Drawer/Modal */}
      {open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 md:p-6">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-6xl h-[88vh] flex flex-col overflow-hidden border border-slate-200">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-indigo-50/80 to-violet-50/80">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-indigo-600 text-white">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">MemFlow AI 智能制卡工作台</h3>
                  <p className="text-xs text-slate-500">
                    由 ZPure Agent 驱动 · 粘贴文本或描述需求，多轮微调后勾选导入卡组
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowTrace((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition ${
                    showTrace
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Terminal className="w-3.5 h-3.5" />
                  <span>Agent 调用轨迹</span>
                  {showTrace ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={handleNewSession}
                  disabled={loading}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                >
                  <PlusCircle className="w-3.5 h-3.5" /> 新对话
                </button>
                <button
                  onClick={() => setOpen(false)}
                  className="p-1.5 rounded-xl hover:bg-slate-200/70 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Main Split Body */}
            <div className="flex-1 grid md:grid-cols-2 min-h-0 divide-y md:divide-y-0 md:divide-x divide-slate-100">
              {/* Left: Conversation */}
              <div className="flex flex-col min-h-0 bg-slate-50/40">
                <div className="px-4 py-2.5 border-b border-slate-100 flex items-center gap-2 overflow-x-auto bg-white">
                  <span className="text-xs text-slate-400 shrink-0">卡片类型：</span>
                  {[
                    { id: 'vocab', label: '单词卡' },
                    { id: 'concept', label: '知识点卡' },
                    { id: 'qa', label: '问答题' },
                    { id: 'general', label: '自由格式' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setCardTypeHint(t.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 transition ${
                        cardTypeHint === t.id
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {displayMessages.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center text-center px-6 text-slate-400">
                      <Sparkles className="w-10 h-10 text-indigo-300 mb-3" />
                      <p className="text-sm font-medium text-slate-600 mb-1">粘贴学习材料，或直接用自然语言下达制卡任务</p>
                      <p className="text-xs leading-relaxed">
                        例如：“把下面这段英文里的生词提取成 6 张单词卡，包含音标和例句”
                        <br />
                        或者：“帮我总结 HTTP 状态码的 5 张核心问答题”
                      </p>
                    </div>
                  )}

                  {displayMessages.map((msg, i) => (
                    <div
                      key={i}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm ${
                          msg.role === 'user'
                            ? 'bg-indigo-600 text-white'
                            : msg.role === 'agent'
                            ? 'bg-slate-900 text-emerald-300 font-mono text-xs w-full overflow-x-auto'
                            : 'bg-white border border-slate-200 text-slate-800 shadow-sm'
                        }`}
                      >
                        {msg.role === 'agent' ? (
                          <pre className="whitespace-pre-wrap">{msg.content}</pre>
                        ) : (
                          <div className={msg.role === 'user' ? 'whitespace-pre-wrap' : 'card-markdown'}>
                            {msg.role === 'user' ? (
                              msg.content
                            ) : (
                              <ReactMarkdown>{msg.content}</ReactMarkdown>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {loading && (
                    <div className="flex justify-start">
                      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-2.5 text-sm text-slate-500 animate-pulse">
                        ZPure Agent 正在思考并调用工具生成卡片...
                      </div>
                    </div>
                  )}
                </div>

                {/* Input bar */}
                <form onSubmit={handleSend} className="p-3 border-t border-slate-100 bg-white space-y-2">
                  {statusMsg && (
                    <div className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs flex items-center justify-between">
                      <span>{statusMsg}</span>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <textarea
                      rows={3}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSend();
                        }
                      }}
                      placeholder="粘贴文章/笔记，或输入调整要求（Enter 发送，Shift+Enter 换行）..."
                      className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-none"
                    />
                    <div className="flex flex-col gap-1.5">
                      <button
                        type="submit"
                        disabled={loading || !input.trim()}
                        className="flex-1 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white flex items-center justify-center"
                        title="发送"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                      {messages.length > 0 && (
                        <button
                          type="button"
                          onClick={handleRetry}
                          disabled={loading}
                          title="重试上一轮"
                          className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center justify-center"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </form>
              </div>

              {/* Right: Interactive Generated Cards */}
              <div className="flex flex-col min-h-0 bg-white">
                <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 text-sm">
                      候选卡片 ({candidates.length})
                    </span>
                    {candidates.length > 0 && (
                      <button
                        type="button"
                        onClick={toggleAll}
                        className="text-xs text-indigo-600 hover:text-indigo-700 font-medium"
                      >
                        {selectedIndices.size === candidates.length ? '取消全选' : '全选'}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={effectiveDeckId}
                      onChange={(e) => setTargetDeckId(Number(e.target.value))}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 max-w-[180px]"
                    >
                      {flatDecks.length === 0 ? (
                        <option value="">暂无卡组</option>
                      ) : (
                        flatDecks.map((d) => (
                          <option key={d.id} value={d.id}>
                            导入至: {d.label}
                          </option>
                        ))
                      )}
                    </select>
                    <button
                      type="button"
                      disabled={importing || selectedIndices.size === 0 || !effectiveDeckId}
                      onClick={handleImport}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <Import className="w-3.5 h-3.5" />
                      <span>{importing ? '导入中...' : `导入选中 (${selectedIndices.size})`}</span>
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/30">
                  {candidates.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400 text-sm px-6 text-center">
                      <p>AI 生成的卡片将在这里以可勾选列表展示。</p>
                      <p className="text-xs mt-1">如果不满意，无需勾选，直接在左侧继续对话让 AI 修改即可。</p>
                    </div>
                  ) : (
                    candidates.map((card, idx) => {
                      const checked = selectedIndices.has(idx);
                      return (
                        <div
                          key={idx}
                          onClick={() => toggleSelect(idx)}
                          className={`p-4 rounded-2xl border cursor-pointer transition ${
                            checked
                              ? 'bg-white border-indigo-400 ring-2 ring-indigo-100 shadow-sm'
                              : 'bg-slate-50/70 border-slate-200 opacity-70 hover:opacity-100'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className="mt-0.5 text-indigo-600 shrink-0">
                              {checked ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 text-slate-400" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className="font-semibold text-slate-900 text-sm">{card.front}</span>
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[10px] shrink-0">
                                  {card.card_type}
                                </span>
                              </div>
                              <div className="card-markdown text-xs text-slate-600 border-t border-slate-100 pt-2 mt-1.5">
                                <ReactMarkdown>{card.back}</ReactMarkdown>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
