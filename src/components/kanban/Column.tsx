import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CardType, Status } from '@/types';
import { KanbanCard } from './KanbanCard';

interface ColumnProps {
  column: { id: Status; title: string };
  cards: CardType[];
  onCardClick: (card: CardType) => void;
}

export function Column({ column, cards, onCardClick }: ColumnProps) {
  const { setNodeRef } = useDroppable({
    id: column.id,
    data: {
      type: 'Column',
      column,
    },
  });

  const statusColors: Record<Status, string> = {
    todo: "bg-pink-950/40 border border-pink-600/30 shadow-[0_0_20px_-5px_rgba(236,72,153,0.4)]",
    in_progress: "bg-purple-950/40 border border-purple-500/30 shadow-[0_0_20px_-5px_rgba(168,85,247,0.4)]",
    done: "bg-cyan-950/40 border border-cyan-500/30 shadow-[0_0_20px_-5px_rgba(6,182,212,0.4)]",
  };

  return (
    <div 
      ref={setNodeRef} 
      className={`flex flex-col w-80 max-h-full rounded-xl p-4 flex-shrink-0 ${statusColors[column.id]}`}
    >
      <div className="flex items-center justify-between mb-4 shrink-0">
        <h2 className="font-semibold">{column.title}</h2>
        <span className="bg-background/60 px-2 py-1 rounded-full text-xs font-medium">
          {cards.length}
        </span>
      </div>
      <div className="flex flex-col gap-2 flex-1 min-h-[150px] overflow-y-auto pr-1">
        <SortableContext items={cards.map(c => c.id)} strategy={verticalListSortingStrategy}>
          {cards.map(card => (
            <KanbanCard key={card.id} card={card} onCardClick={onCardClick} />
          ))}
        </SortableContext>
      </div>
    </div>
  );
}
