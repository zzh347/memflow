import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BookOpen,
  Edit3,
  FolderPlus,
  Layers,
  LayoutGrid,
  List,
  LogOut,
  Plus,
  RotateCw,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import { api } from './api/client';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './components/AuthPage';
import { StatsBanner } from './components/StatsBanner';
import { DeckTree } from './components/DeckTree';
import { DeckSettingsModal } from './components/DeckSettingsModal';
import { CardModal } from './components/CardModal';
import { CardDetailModal } from './components/CardDetailModal';
import { StudySessionModal } from './components/StudySessionModal';
import { AIFloatingWidget } from './components/AIFloatingWidget';
import type { Card, DeckNode, OverviewStats, SortOrder } from './types';

function findDeckById(nodes: DeckNode[], id: number | null): DeckNode | null {
  if (!id) return null;
  for (const n of nodes) {
    if (n.id === id) return n;
    if (n.children?.length) {
      const found = findDeckById(n.children, id);
      if (found) return found;
    }
  }
  return null;
}

function Workspace() {
  const { user, logout } = useAuth();
  const [decks, setDecks] = useState<DeckNode[]>([]);
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [selectedDeckId, setSelectedDeckId] = useState<number | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'review'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [cardSort, setCardSort] = useState<SortOrder>('created_desc');

  // Modals
  const [deckModal, setDeckModal] = useState<{
    open: boolean;
    deck?: DeckNode | null;
    parentId?: number | null;
  }>({ open: false });
  const [cardModal, setCardModal] = useState<{ open: boolean; card?: Card | null }>({ open: false });
  const [detailCard, setDetailCard] = useState<Card | null>(null);
  const [studyModal, setStudyModal] = useState<{
    open: boolean;
    deck: DeckNode;
    mode: 'study' | 'review';
  } | null>(null);

  const selectedDeck = findDeckById(decks, selectedDeckId);

  const refreshAll = useCallback(async () => {
    const [tree, overview] = await Promise.all([api.getDeckTree(), api.overview()]);
    setDecks(tree);
    setStats(overview);
    setSelectedDeckId((prev) => {
      if (prev && findDeckById(tree, prev)) return prev;
      return tree[0]?.id ?? null;
    });
  }, []);

  const refreshCards = useCallback(async () => {
    if (!selectedDeckId) {
      setCards([]);
      return;
    }
    const list = await api.listCards(selectedDeckId, {
      search,
      status: statusFilter,
    });
    setCards(list);
  }, [selectedDeckId, search, statusFilter]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    refreshCards();
  }, [refreshCards]);

  const sortedCards = useMemo(() => {
    const arr = [...cards];
    switch (cardSort) {
      case 'created_asc':
        return arr.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      case 'study_count_asc':
        return arr.sort((a, b) => a.study_count - b.study_count);
      case 'study_count_desc':
        return arr.sort((a, b) => b.study_count - a.study_count);
      case 'random':
        return arr.sort(() => Math.random() - 0.5);
      case 'created_desc':
      default:
        return arr.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
  }, [cards, cardSort]);

  const handleDeleteDeck = async (deck: DeckNode) => {
    if (!window.confirm(`确定删除卡组「${deck.name}」及其所有子卡组和卡片吗？此操作不可恢复。`)) {
      return;
    }
    await api.deleteDeck(deck.id);
    if (selectedDeckId === deck.id) setSelectedDeckId(null);
    await refreshAll();
  };

  const handleDeleteCard = async (card: Card) => {
    if (!window.confirm(`确定删除卡片「${card.front.slice(0, 30)}」吗？`)) return;
    await api.deleteCard(card.id);
    await Promise.all([refreshCards(), refreshAll()]);
  };

  return (
    <div className="min-h-screen bg-[#F0F4F9] flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white/95 backdrop-blur border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-2xl bg-[#1A73E8] text-white">
              <Layers className="w-5 h-5" />
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="font-semibold text-slate-900 text-lg tracking-tight">MemFlow 忆流</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#E8F0FE] text-[#1967D2] font-medium">
                知识记忆卡片
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-600 hidden sm:inline">
              <span className="font-medium text-slate-900">{user?.username}</span>
            </span>
            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>退出</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex-1">
        <StatsBanner stats={stats} />

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left Sidebar: VS Code-like Deck Explorer */}
          <aside className="lg:col-span-4 xl:col-span-3 bg-white rounded-[24px] border border-slate-200/80 p-4">
            <div className="flex items-center justify-between mb-3 px-1">
              <h2 className="font-semibold text-slate-800 text-sm">卡组目录</h2>
              <button
                onClick={() => setDeckModal({ open: true, deck: null, parentId: null })}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#E8F0FE] hover:bg-blue-100 text-[#1967D2] text-xs font-medium transition"
              >
                <Plus className="w-3.5 h-3.5" /> 新建卡组
              </button>
            </div>

            {decks.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                暂无卡组，点击右上角「新建卡组」
              </div>
            ) : (
              <DeckTree
                nodes={decks}
                selectedDeckId={selectedDeckId}
                onSelect={(d) => setSelectedDeckId(d.id)}
                onCreateSubDeck={(parentId) => setDeckModal({ open: true, deck: null, parentId })}
              />
            )}
          </aside>

          {/* Right Panel: Selected Deck & Cards */}
          <section className="lg:col-span-8 xl:col-span-9 bg-white rounded-[24px] border border-slate-200/80 p-6 min-h-[560px]">
            {!selectedDeck ? (
              <div className="h-[440px] flex flex-col items-center justify-center text-center text-slate-500">
                <Layers className="w-14 h-14 text-slate-200 mb-4" />
                <p className="text-base font-medium text-slate-700">请在左侧选择一个卡组，或新建你的第一个卡组</p>
                <p className="text-sm text-slate-400 mt-1.5">也可点击右下角「AI 制卡助手」，粘贴学习资料一键生成卡片</p>
              </div>
            ) : (
              <>
                {/* Deck Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-2xl font-semibold text-slate-900">{selectedDeck.name}</h2>
                      <button
                        onClick={() => setDeckModal({ open: true, deck: null, parentId: selectedDeck.id })}
                        className="p-2 rounded-full text-slate-500 hover:text-[#1A73E8] hover:bg-[#E8F0FE] transition"
                        title="在此卡组下新建子卡组"
                      >
                        <FolderPlus className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeckModal({ open: true, deck: selectedDeck })}
                        className="p-2 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
                        title="卡组设置"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteDeck(selectedDeck)}
                        className="p-2 rounded-full text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="删除卡组"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    {selectedDeck.description && (
                      <p className="text-sm text-slate-500 mt-1">{selectedDeck.description}</p>
                    )}
                    <div className="flex flex-wrap gap-3 mt-2.5 text-xs text-slate-500">
                      <span>今日新学：{selectedDeck.today_new_done} / {selectedDeck.daily_new_limit}</span>
                      <span>·</span>
                      <span>今日复习：{selectedDeck.today_review_done} / {selectedDeck.daily_review_limit}</span>
                      <span>·</span>
                      <span>本卡组卡片：{cards.length}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      onClick={() => setStudyModal({ open: true, deck: selectedDeck, mode: 'study' })}
                      className="px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium flex items-center gap-1.5 transition"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>学习新卡 ({selectedDeck.new_count})</span>
                    </button>
                    <button
                      onClick={() => setStudyModal({ open: true, deck: selectedDeck, mode: 'review' })}
                      className="px-4 py-2.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium flex items-center gap-1.5 transition"
                    >
                      <RotateCw className="w-4 h-4" />
                      <span>复习 ({selectedDeck.review_due_count})</span>
                    </button>
                    <button
                      onClick={() => setCardModal({ open: true, card: null })}
                      className="px-4 py-2.5 rounded-full bg-[#1A73E8] hover:bg-[#1765CC] text-white text-sm font-medium flex items-center gap-1.5 transition"
                    >
                      <Plus className="w-4 h-4" /> 新建卡片
                    </button>
                  </div>
                </div>

                {/* Filter, Sort & View Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 my-5">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="搜索卡头或卡面内容..."
                      className="w-full pl-10 pr-4 py-2 rounded-full border border-slate-200 bg-[#F8FAFD] text-sm focus:bg-white focus:ring-2 focus:ring-[#1A73E8] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* Status filter */}
                    <div className="flex gap-1 bg-[#F0F4F9] p-1 rounded-full text-xs">
                      {[
                        { id: 'all', label: '全部' },
                        { id: 'new', label: '未学新卡' },
                        { id: 'review', label: '复习卡片' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          onClick={() => setStatusFilter(tab.id as 'all' | 'new' | 'review')}
                          className={`px-3 py-1.5 rounded-full font-medium transition ${
                            statusFilter === tab.id
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {/* Sort selector */}
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-white text-xs text-slate-700">
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                      <select
                        value={cardSort}
                        onChange={(e) => setCardSort(e.target.value as SortOrder)}
                        className="bg-transparent focus:outline-none cursor-pointer"
                      >
                        <option value="created_desc">导入时间：从新到旧</option>
                        <option value="created_asc">导入时间：从旧到新</option>
                        <option value="study_count_asc">学习次数：从少到多</option>
                        <option value="study_count_desc">学习次数：从多到少</option>
                        <option value="random">随机顺序</option>
                      </select>
                    </div>

                    {/* View mode switcher */}
                    <div className="flex gap-1 bg-[#F0F4F9] p-1 rounded-full">
                      <button
                        type="button"
                        title="网格视图"
                        onClick={() => setViewMode('grid')}
                        className={`p-1.5 rounded-full transition ${
                          viewMode === 'grid' ? 'bg-white text-[#1A73E8] shadow-sm' : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        <LayoutGrid className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        title="列表视图"
                        onClick={() => setViewMode('list')}
                        className={`p-1.5 rounded-full transition ${
                          viewMode === 'list' ? 'bg-white text-[#1A73E8] shadow-sm' : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        <List className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Card List / Grid */}
                {sortedCards.length === 0 ? (
                  <div className="py-16 text-center text-slate-400 text-sm">
                    当前筛选下暂无卡片，点击「新建卡片」或使用右下角「AI 制卡助手」添加。
                  </div>
                ) : (
                  <div
                    className={
                      viewMode === 'grid'
                        ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4'
                        : 'space-y-2.5'
                    }
                  >
                    {sortedCards.map((card) => (
                      <div
                        key={card.id}
                        onClick={() => setDetailCard(card)}
                        className={`group rounded-2xl border border-slate-200/90 hover:border-[#1A73E8]/50 hover:shadow-sm bg-[#F8FAFD]/60 hover:bg-white cursor-pointer transition p-4 flex flex-col justify-between ${
                          viewMode === 'list' ? 'sm:flex-row sm:items-center sm:gap-4' : 'h-44'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                card.study_count === 0
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {card.study_count === 0 ? '新卡' : `已学 ${card.study_count} 次`}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs">
                              {card.card_type}
                            </span>
                          </div>

                          <div className="font-semibold text-slate-900 text-sm line-clamp-1 mb-1.5">
                            {card.front}
                          </div>
                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                            {card.back}
                          </p>
                        </div>

                        <div
                          onClick={(e) => e.stopPropagation()}
                          className={`flex items-center justify-between pt-2.5 mt-2 border-t border-slate-100 ${
                            viewMode === 'list' ? 'sm:border-t-0 sm:pt-0 sm:mt-0 shrink-0 gap-2' : ''
                          }`}
                        >
                          <span className="text-xs text-slate-400">
                            {viewMode === 'grid' && '点击查看详情'}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => setCardModal({ open: true, card })}
                              className="p-1.5 rounded-full text-slate-400 hover:text-[#1A73E8] hover:bg-[#E8F0FE] transition"
                              title="编辑卡片"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteCard(card)}
                              className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                              title="删除卡片"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>

      {/* Deck Settings / Create Modal */}
      {deckModal.open && (
        <DeckSettingsModal
          deck={deckModal.deck}
          parentId={deckModal.parentId}
          onClose={() => setDeckModal({ open: false })}
          onSave={async (data) => {
            if (deckModal.deck) {
              await api.updateDeck(deckModal.deck.id, data);
            } else {
              const created = await api.createDeck(data);
              setSelectedDeckId(created.id);
            }
            await refreshAll();
          }}
        />
      )}

      {/* Card Create / Edit Modal */}
      {cardModal.open && selectedDeckId && (
        <CardModal
          deckId={cardModal.card?.deck_id ?? selectedDeckId}
          card={cardModal.card}
          onClose={() => setCardModal({ open: false })}
          onSave={async (data) => {
            if (cardModal.card) {
              await api.updateCard(cardModal.card.id, data);
            } else {
              await api.createCard(data);
            }
            await Promise.all([refreshCards(), refreshAll()]);
          }}
        />
      )}

      {/* Card Detail Preview Modal */}
      {detailCard && (
        <CardDetailModal
          card={detailCard}
          onClose={() => setDetailCard(null)}
          onEdit={(card) => setCardModal({ open: true, card })}
          onDelete={handleDeleteCard}
        />
      )}

      {/* Study / Review Session Modal */}
      {studyModal?.open && (
        <StudySessionModal
          deck={studyModal.deck}
          mode={studyModal.mode}
          onClose={() => setStudyModal(null)}
          onFinished={() => {
            refreshAll();
            refreshCards();
          }}
        />
      )}

      {/* AI Floating Card Generator */}
      <AIFloatingWidget
        decks={decks}
        activeDeckId={selectedDeckId}
        onImported={() => {
          refreshAll();
          refreshCards();
        }}
      />
    </div>
  );
}

function RootRouter() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 text-sm bg-[#F0F4F9]">
        MemFlow 正在加载...
      </div>
    );
  }
  return user ? <Workspace /> : <AuthPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <RootRouter />
    </AuthProvider>
  );
}
