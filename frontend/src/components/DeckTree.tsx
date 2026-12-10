import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  Plus,
  Settings,
  Trash2,
  BookOpen,
  RotateCw,
} from 'lucide-react';
import type { DeckNode } from '../types';

interface DeckTreeProps {
  nodes: DeckNode[];
  selectedDeckId: number | null;
  onSelect: (deck: DeckNode) => void;
  onCreateSubDeck: (parentId: number) => void;
  onEditDeck: (deck: DeckNode) => void;
  onDeleteDeck: (deck: DeckNode) => void;
  onStartStudy: (deck: DeckNode, mode: 'study' | 'review') => void;
  depth?: number;
}

export function DeckTree({
  nodes,
  selectedDeckId,
  onSelect,
  onCreateSubDeck,
  onEditDeck,
  onDeleteDeck,
  onStartStudy,
  depth = 0,
}: DeckTreeProps) {
  return (
    <div className="space-y-1">
      {nodes.map((node) => (
        <DeckTreeItem
          key={node.id}
          node={node}
          selectedDeckId={selectedDeckId}
          onSelect={onSelect}
          onCreateSubDeck={onCreateSubDeck}
          onEditDeck={onEditDeck}
          onDeleteDeck={onDeleteDeck}
          onStartStudy={onStartStudy}
          depth={depth}
        />
      ))}
    </div>
  );
}

function DeckTreeItem({
  node,
  selectedDeckId,
  onSelect,
  onCreateSubDeck,
  onEditDeck,
  onDeleteDeck,
  onStartStudy,
  depth,
}: {
  node: DeckNode;
  selectedDeckId: number | null;
  onSelect: (deck: DeckNode) => void;
  onCreateSubDeck: (parentId: number) => void;
  onEditDeck: (deck: DeckNode) => void;
  onDeleteDeck: (deck: DeckNode) => void;
  onStartStudy: (deck: DeckNode, mode: 'study' | 'review') => void;
  depth: number;
}) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = node.children && node.children.length > 0;
  const isSelected = selectedDeckId === node.id;

  return (
    <div>
      <div
        onClick={() => onSelect(node)}
        style={{ paddingLeft: `${depth * 16 + 10}px` }}
        className={`group flex items-center justify-between pr-2 py-2 rounded-xl cursor-pointer transition text-sm ${
          isSelected
            ? 'bg-indigo-50 text-indigo-900 border border-indigo-200/80 font-medium'
            : 'hover:bg-slate-100 text-slate-700 border border-transparent'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
            className={`p-0.5 rounded hover:bg-slate-200/70 ${hasChildren ? 'visible' : 'invisible'}`}
          >
            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>

          {isSelected ? (
            <FolderOpen className="w-4 h-4 text-indigo-600 shrink-0" />
          ) : (
            <Folder className="w-4 h-4 text-slate-400 shrink-0" />
          )}

          <span className="truncate">{node.name}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0 ml-2">
          {/* Counts */}
          <span
            title="未学新卡"
            className="px-1.5 py-0.5 text-[11px] rounded-md bg-emerald-50 text-emerald-700 font-medium"
          >
            {node.new_count}
          </span>
          <span
            title="到期复习"
            className="px-1.5 py-0.5 text-[11px] rounded-md bg-amber-50 text-amber-700 font-medium"
          >
            {node.review_due_count}
          </span>

          {/* Quick Actions on Hover */}
          <div className="hidden group-hover:flex items-center gap-0.5 ml-1">
            <button
              type="button"
              title="学习新卡"
              onClick={(e) => {
                e.stopPropagation();
                onStartStudy(node, 'study');
              }}
              className="p-1 rounded-lg hover:bg-emerald-100 text-emerald-600"
            >
              <BookOpen className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="复习卡片"
              onClick={(e) => {
                e.stopPropagation();
                onStartStudy(node, 'review');
              }}
              className="p-1 rounded-lg hover:bg-amber-100 text-amber-600"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="新建子卡组"
              onClick={(e) => {
                e.stopPropagation();
                onCreateSubDeck(node.id);
              }}
              className="p-1 rounded-lg hover:bg-indigo-100 text-indigo-600"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="卡组设置"
              onClick={(e) => {
                e.stopPropagation();
                onEditDeck(node);
              }}
              className="p-1 rounded-lg hover:bg-slate-200 text-slate-600"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="删除卡组"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteDeck(node);
              }}
              className="p-1 rounded-lg hover:bg-rose-100 text-rose-600"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {hasChildren && expanded && (
        <DeckTree
          nodes={node.children}
          selectedDeckId={selectedDeckId}
          onSelect={onSelect}
          onCreateSubDeck={onCreateSubDeck}
          onEditDeck={onEditDeck}
          onDeleteDeck={onDeleteDeck}
          onStartStudy={onStartStudy}
          depth={depth + 1}
        />
      )}
    </div>
  );
}
