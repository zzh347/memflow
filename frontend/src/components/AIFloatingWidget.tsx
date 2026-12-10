import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  CheckSquare,
  Code2,
  Import,
  Layers,
  PlusCircle,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { api } from '../api/client';
import {
  CardTypeManagerModal,
  DEFAULT_CARD_TYPES,
  type CustomCardType,
} from './CardTypeManagerModal';
import type { AgentMessage, DeckNode, GeneratedCard } from '../types';

const CARD_TYPES_STORAGE_KEY = 'memflow_card_types_v1';

interface AIFloatingWidgetProps {
  decks: DeckNode[];
  activeDeckId: number | null;
  onImported: () => void;
}

interface FlatDeckOption {
  id: number;
  label: string;
}

interface ToolBlockPart {
  kind: 'tool';
  blockId: string;
  toolName: string;
  cardType: string;
  summary: string;
  cards: GeneratedCard[];
  rawText: string;
}

interface TextPart {
  kind: 'text';
  text: string;
}

type MessagePart = TextPart | ToolBlockPart;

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

function loadCardTypes(): CustomCardType[] {
  try {
    const raw = localStorage.getItem(CARD_TYPES_STORAGE_KEY);
    if (!raw) return DEFAULT_CARD_TYPES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_CARD_TYPES;
}

function parseAIMessageParts(content: string, msgIndex: number): MessagePart[] {
  const parts: MessagePart[] = [];
  const regex = /```(generate_cards)\s*\n([\s\S]*?)\n```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let blockSeq = 0;

  while ((match = regex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      const text = content.slice(lastIndex, match.index).trim();
      if (text) parts.push({ kind: 'text', text });
    }

    const rawJson = match[2].trim();
    let cards: GeneratedCard[] = [];
    let cardType = 'general';
    let summary = '';

    try {
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed.cards)) {
        cards = parsed.cards
          .filter((c: unknown) => c && typeof c === 'object')
          .map((c: Record<string, unknown>) => ({
            front: String(c.front ?? '').trim(),
            back: String(c.back ?? '').trim(),
            card_type: String(c.card_type ?? parsed.card_type ?? 'general').trim() || 'general',
          }))
          .filter((c: GeneratedCard) => c.front && c.back);
      }
      if (typeof parsed.card_type === 'string' && parsed.card_type.trim()) {
        cardType = parsed.card_type.trim();
      }
      if (typeof parsed.summary === 'string') {
        summary = parsed.summary.trim();
      }
    } catch {
      // keep empty cards if malformed JSON
    }

    parts.push({
      kind: 'tool',
      blockId: `${msgIndex}-${blockSeq++}`,
      toolName: match[1],
      cardType,
      summary,
      cards,
      rawText: match[0],
    });

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < content.length) {
    const tail = content.slice(lastIndex).trim();
    if (tail) parts.push({ kind: 'text', text: tail });
  }

  if (parts.length === 0 && content.trim()) {
    parts.push({ kind: 'text', text: content });
  }

  return parts;
}

export function AIFloatingWidget({ decks, activeDeckId, onImported }: AIFloatingWidgetProps) {
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AgentMessage[]>([]);

  // Card types management
  const [cardTypes, setCardTypes] = useState<CustomCardType[]>(loadCardTypes);
  const [selectedTypeId, setSelectedTypeId] = useState<string>(() => {
    const initial = loadCardTypes();
    return initial[0]?.id ?? 'free';
  });
  const [typeManagerOpen, setTypeManagerOpen] = useState(false);

  // Tool block selection & raw text toggles
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [rawOpenIds, setRawOpenIds] = useState<Set<string>>(new Set());
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [targetDeckId, setTargetDeckId] = useState<number | ''>(activeDeckId ?? '');
  const [statusMsg, setStatusMsg] = useState('');

  const flatDecks = useMemo(() => flattenDecks(decks), [decks]);
  const effectiveDeckId =
    targetDeckId !== '' ? Number(targetDeckId) : activeDeckId ?? flatDecks[0]?.id ?? 0;

  // Keep selectedTypeId valid if cardTypes change
  useEffect(() => {
    if (selectedTypeId !== 'free' && !cardTypes.some((t) => t.id === selectedTypeId)) {
      setSelectedTypeId('free');
    }
  }, [cardTypes, selectedTypeId]);

  const handleSaveCardTypes = (next: CustomCardType[]) => {
    setCardTypes(next);
    localStorage.setItem(CARD_TYPES_STORAGE_KEY, JSON.stringify(next));
  };

  // Parse all visible messages (user + ai) and collect all tool blocks
  const parsedMessages = useMemo(() => {
    const visible = messages.filter((m) => m.role === 'user' || m.role === 'ai');
    return visible.map((msg, idx) => ({
      msg,
      parts: msg.role === 'ai' ? parseAIMessageParts(msg.content, idx) : [{ kind: 'text', text: msg.content } as TextPart],
    }));
  }, [messages]);

  const allToolBlocks = useMemo(() => {
    const blocks: ToolBlockPart[] = [];
    for (const item of parsedMessages) {
      for (const p of item.parts) {
        if (p.kind === 'tool' && p.cards.length > 0) {
          blocks.push(p);
        }
      }
    }
    return blocks;
  }, [parsedMessages]);

  const activeBlock = useMemo(() => {
    if (allToolBlocks.length === 0) return null;
    if (activeBlockId) {
      const found = allToolBlocks.find((b) => b.blockId === activeBlockId);
      if (found) return found;
    }
    return allToolBlocks[allToolBlocks.length - 1];
  }, [allToolBlocks, activeBlockId]);

  const candidates = activeBlock?.cards ?? [];

  // Whenever activeBlock changes, default-select all cards in that block
  useEffect(() => {
    if (activeBlock) {
      setSelectedIndices(new Set(activeBlock.cards.map((_, idx) => idx)));
    } else {
      setSelectedIndices(new Set());
    }
  }, [activeBlock?.blockId, activeBlock?.cards.length]);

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
      setActiveBlockId(null);
      setRawOpenIds(new Set());
      setSelectedIndices(new Set());
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : '创建会话失败');
    } finally {
      setLoading(false);
    }
  };

  const applyChatResponse = (res: { messages: AgentMessage[] }) => {
    setMessages(res.messages);
    // Find latest tool block in the new messages and focus it
    const visible = res.messages.filter((m) => m.role === 'user' || m.role === 'ai');
    let latestId: string | null = null;
    visible.forEach((msg, idx) => {
      if (msg.role === 'ai') {
        const parts = parseAIMessageParts(msg.content, idx);
        for (const p of parts) {
          if (p.kind === 'tool' && p.cards.length > 0) {
            latestId = p.blockId;
          }
        }
      }
    });
    if (latestId) {
      setActiveBlockId(latestId);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || loading) return;

    const userText = input.trim();
    const chosenType = cardTypes.find((t) => t.id === selectedTypeId);
    const promptToSend = chosenType
      ? `${userText}\n\n[卡片类型：${chosenType.name}]\n${chosenType.prompt}`
      : userText;

    setInput('');
    setStatusMsg('');
    setLoading(true);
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

  const toggleRaw = (blockId: string) => {
    setRawOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(blockId)) next.delete(blockId);
      else next.add(blockId);
      return next;
    });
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

  return (
    <>
      {/* Floating Trigger Button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-40 flex items-center gap-2 px-5 py-3.5 rounded-full bg-[#1A73E8] hover:bg-[#1765CC] text-white font-medium shadow-lg hover:shadow-xl transition"
        >
          <Sparkles className="w-5 h-5" />
          <span>AI 制卡助手</span>
        </button>
      )}

      {/* Floating Interactive Drawer/Modal */}
      {open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-3 md:p-6">
          <div className="bg-white rounded-[28px] shadow-2xl w-full max-w-6xl h-[88vh] flex flex-col overflow-hidden border border-slate-200">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-[#F8FAFD]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-[#E8F0FE] text-[#1A73E8]">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900">MemFlow AI 智能制卡工作台</h3>
                  <p className="text-xs text-slate-500">
                    由 ZPure Agent 驱动 · 粘贴文本或描述需求，多轮微调后勾选导入卡组
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleNewSession}
                  disabled={loading}
                  className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                >
                  <PlusCircle className="w-3.5 h-3.5" /> 新对话
                </button>
                <button
                  onClick={() => setOpen(false)}
                  className="p-2 rounded-full hover:bg-slate-200/70 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Main Split Body */}
            <div className="flex-1 grid md:grid-cols-2 min-h-0 divide-y md:divide-y-0 md:divide-x divide-slate-100">
              {/* Left: Conversation */}
              <div className="flex flex-col min-h-0 bg-[#F8FAFD]/50">
                {/* Card Type Bar */}
                <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-white">
                  <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
                    <span className="text-xs text-slate-500 shrink-0 mr-1">卡片类型：</span>
                    {cardTypes.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTypeId(t.id)}
                        className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 transition ${
                          selectedTypeId === t.id
                            ? 'bg-[#1A73E8] text-white'
                            : 'bg-[#F0F4F9] text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {t.name}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setSelectedTypeId('free')}
                      className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 transition ${
                        selectedTypeId === 'free'
                          ? 'bg-[#1A73E8] text-white'
                          : 'bg-[#F0F4F9] text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      自由格式
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setTypeManagerOpen(true)}
                    title="管理卡片类型与提示词"
                    className="p-1.5 rounded-full text-slate-500 hover:text-[#1A73E8] hover:bg-[#E8F0FE] shrink-0 transition"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                </div>

                {/* Chat Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {parsedMessages.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center text-center px-6 text-slate-400">
                      <Sparkles className="w-10 h-10 text-blue-300 mb-3" />
                      <p className="text-sm font-medium text-slate-700 mb-1">
                        粘贴学习材料，或直接用自然语言下达制卡任务
                      </p>
                      <p className="text-xs leading-relaxed">
                        选中上方卡片类型后，每次发送都会自动附带该类型的格式提示词；选「自由格式」则不附带。
                      </p>
                    </div>
                  )}

                  {parsedMessages.map(({ msg, parts }, idx) => (
                    <div
                      key={idx}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm ${
                          msg.role === 'user'
                            ? 'bg-[#1A73E8] text-white'
                            : 'bg-white border border-slate-200 text-slate-800 shadow-sm space-y-2.5'
                        }`}
                      >
                        {msg.role === 'user' ? (
                          <div className="whitespace-pre-wrap">{msg.content}</div>
                        ) : (
                          parts.map((part, pIdx) => {
                            if (part.kind === 'text') {
                              return (
                                <div key={pIdx} className="card-markdown">
                                  <ReactMarkdown>{part.text}</ReactMarkdown>
                                </div>
                              );
                            }

                            const isSelectedBlock = activeBlock?.blockId === part.blockId;
                            const isRawOpen = rawOpenIds.has(part.blockId);

                            return (
                              <div
                                key={part.blockId}
                                onClick={() => {
                                  if (part.cards.length > 0) {
                                    setActiveBlockId(part.blockId);
                                  }
                                }}
                                className={`rounded-2xl border p-3 transition ${
                                  part.cards.length > 0 ? 'cursor-pointer' : ''
                                } ${
                                  isSelectedBlock
                                    ? 'bg-[#E8F0FE]/70 border-[#1A73E8] ring-1 ring-[#1A73E8]/30'
                                    : 'bg-[#F8FAFD] border-slate-200 hover:border-slate-300'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <div className="p-1.5 rounded-xl bg-white border border-slate-200 text-[#1A73E8] shrink-0">
                                      <Layers className="w-3.5 h-3.5" />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                                        <span>制卡工具 · {part.cards.length} 张卡片</span>
                                        {isSelectedBlock && (
                                          <span className="px-2 py-0.5 rounded-full bg-[#1A73E8] text-white text-[10px]">
                                            当前查看
                                          </span>
                                        )}
                                      </div>
                                      {part.summary && (
                                        <p className="text-xs text-slate-500 truncate">{part.summary}</p>
                                      )}
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleRaw(part.blockId);
                                    }}
                                    className="px-2.5 py-1 rounded-full bg-white border border-slate-200 hover:bg-slate-100 text-[11px] text-slate-600 flex items-center gap-1 shrink-0"
                                  >
                                    <Code2 className="w-3 h-3" />
                                    <span>{isRawOpen ? '收起原文' : '原始文本'}</span>
                                  </button>
                                </div>

                                {isRawOpen && (
                                  <pre
                                    onClick={(e) => e.stopPropagation()}
                                    className="mt-2.5 p-3 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto whitespace-pre-wrap max-h-56"
                                  >
                                    {part.rawText}
                                  </pre>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  ))}

                  {loading && (
                    <div className="flex justify-start">
                      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-2.5 text-sm text-slate-500 animate-pulse">
                        ZPure Agent 正在思考并生成卡片...
                      </div>
                    </div>
                  )}
                </div>

                {/* Input bar */}
                <form onSubmit={handleSend} className="p-3 border-t border-slate-100 bg-white space-y-2">
                  {statusMsg && (
                    <div className="px-3 py-1.5 rounded-xl bg-[#E8F0FE] text-[#1967D2] text-xs flex items-center justify-between">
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
                      className="flex-1 px-3.5 py-2.5 rounded-2xl border border-slate-200 text-sm focus:ring-2 focus:ring-[#1A73E8] focus:outline-none resize-none"
                    />
                    <div className="flex flex-col gap-1.5">
                      <button
                        type="submit"
                        disabled={loading || !input.trim()}
                        className="flex-1 px-4 rounded-2xl bg-[#1A73E8] hover:bg-[#1765CC] disabled:opacity-50 text-white flex items-center justify-center"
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
                          className="p-2.5 rounded-2xl border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center justify-center"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </form>
              </div>

              {/* Right: Candidate Cards from Active Tool Block */}
              <div className="flex flex-col min-h-0 bg-white">
                <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 text-sm">
                      本批候选卡片 ({candidates.length})
                    </span>
                    {candidates.length > 0 && (
                      <button
                        type="button"
                        onClick={toggleAll}
                        className="text-xs text-[#1A73E8] hover:underline font-medium"
                      >
                        {selectedIndices.size === candidates.length ? '取消全选' : '全选'}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={effectiveDeckId}
                      onChange={(e) => setTargetDeckId(Number(e.target.value))}
                      className="px-3 py-1.5 rounded-full border border-slate-200 text-xs bg-[#F8FAFD] max-w-[180px]"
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
                      className="px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5 transition"
                    >
                      <Import className="w-3.5 h-3.5" />
                      <span>{importing ? '导入中...' : `导入选中 (${selectedIndices.size})`}</span>
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFD]/50">
                  {candidates.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400 text-sm px-6 text-center">
                      <p>当前选中的工具块暂无卡片。</p>
                      <p className="text-xs mt-1">
                        右侧默认展示最新一次制卡工具的结果，也可点击左侧任意历史工具块切换查看。
                      </p>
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
                              ? 'bg-white border-[#1A73E8] ring-2 ring-[#1A73E8]/15 shadow-sm'
                              : 'bg-slate-50/70 border-slate-200 opacity-70 hover:opacity-100'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className="mt-0.5 text-[#1A73E8] shrink-0">
                              {checked ? (
                                <CheckSquare className="w-5 h-5" />
                              ) : (
                                <Square className="w-5 h-5 text-slate-400" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className="font-semibold text-slate-900 text-sm">{card.front}</span>
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs shrink-0">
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

      {/* Card Type Management Modal */}
      {typeManagerOpen && (
        <CardTypeManagerModal
          cardTypes={cardTypes}
          onSave={handleSaveCardTypes}
          onClose={() => setTypeManagerOpen(false)}
        />
      )}
    </>
  );
}
