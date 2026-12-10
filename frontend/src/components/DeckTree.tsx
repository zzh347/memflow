import { useState } from 'react';
import { ChevronDown, ChevronRight, Folder, FolderOpen, Plus } from 'lucide-react';
import type { DeckNode } from '../types';

interface DeckTreeProps {
  nodes: DeckNode[];
  selectedDeckId: number | null;
  onSelect: (deck: DeckNode) => void;
  onCreateSubDeck: (parentId: number) => void;
  depth?: number;
}

export function DeckTree({
  nodes,
  selectedDeckId,
  onSelect,
  onCreateSubDeck,
  depth = 0,
}: DeckTreeProps) {
  return (
    <div className="space-y-0.5">
      {nodes.map((node) => (
        <DeckTreeItem
          key={node.id}
          node={node}
          selectedDeckId={selectedDeckId}
          onSelect={onSelect}
          onCreateSubDeck={onCreateSubDeck}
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
  depth,
}: {
  node: DeckNode;
  selectedDeckId: number | null;
  onSelect: (deck: DeckNode) => void;
  onCreateSubDeck: (parentId: number) => void;
  depth: number;
}) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = node.children && node.children.length > 0;
  const isSelected = selectedDeckId === node.id;

  return (
    <div>
      <div
        onClick={() => onSelect(node)}
        style={{ paddingLeft: `${depth * 18 + 8}px` }}
        className={`group flex items-center justify-between pr-2.5 py-2 rounded-full cursor-pointer transition-colors text-sm ${
          isSelected
            ? 'bg-[#E8F0FE] text-[#1967D2] font-medium'
            : 'hover:bg-slate-100 text-slate-700'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
            className={`p-0.5 rounded-full hover:bg-black/5 ${
              hasChildren ? 'visible' : 'invisible'
            }`}
          >
            {expanded ? (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {isSelected ? (
            <FolderOpen className="w-4 h-4 text-[#1A73E8] shrink-0" />
          ) : (
            <Folder className="w-4 h-4 text-slate-400 shrink-0" />
          )}

          <span className="truncate">{node.name}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 ml-2">
          <button
            type="button"
            title="新建子卡组"
            onClick={(e) => {
              e.stopPropagation();
              onCreateSubDeck(node.id);
            }}
            className="opacity-0 group-hover:opacity-100 p-1 rounded-full hover:bg-black/10 text-slate-500 transition-opacity"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          {node.new_count > 0 && (
            <span
              title="未学新卡"
              className="px-2 py-0.5 text-xs rounded-full bg-emerald-50 text-emerald-700 font-medium"
            >
              {node.new_count}
            </span>
          )}
          {node.review_due_count > 0 && (
            <span
              title="到期复习"
              className="px-2 py-0.5 text-xs rounded-full bg-amber-50 text-amber-700 font-medium"
            >
              {node.review_due_count}
            </span>
          )}
        </div>
      </div>

      {hasChildren && expanded && (
        <DeckTree
          nodes={node.children}
          selectedDeckId={selectedDeckId}
          onSelect={onSelect}
          onCreateSubDeck={onCreateSubDeck}
          depth={depth + 1}
        />
      )}
    </div>
  );
}
