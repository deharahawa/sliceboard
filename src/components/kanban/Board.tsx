"use client";

import React, { useState, useMemo } from 'react';
import { 
  DndContext, 
  DragOverlay, 
  closestCorners, 
  KeyboardSensor, 
  PointerSensor, 
  useSensor, 
  useSensors, 
  DragStartEvent, 
  DragOverEvent, 
  DragEndEvent 
} from '@dnd-kit/core';
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { Column } from './Column';
import { KanbanCard } from './KanbanCard';
import { CardModal } from './CardModal';
import { CardType, Status } from '@/types';
import { updateCardStatus } from '@/app/actions';
import { Button } from '@/components/ui/button';
import { ArrowUpDown, Clock, Flame } from 'lucide-react';

const COLUMNS: { id: Status; title: string }[] = [
  { id: 'todo', title: 'To Do' },
  { id: 'in_progress', title: 'In Progress' },
  { id: 'done', title: 'Done' }
];

type SortKey = 'none' | 'difficulty' | 'hours';

export function Board({ initialCards }: { initialCards: CardType[] }) {
  const [cards, setCards] = useState<CardType[]>(initialCards);
  const [activeCard, setActiveCard] = useState<CardType | null>(null);
  const [selectedCard, setSelectedCard] = useState<CardType | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('none');

  // Sync state with props when data is refreshed from the server
  React.useEffect(() => {
    setCards(initialCards);
  }, [initialCards]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Sorted cards (only applied when a sort key is selected; drag resets sort)
  const sortedCards = useMemo(() => {
    if (sortKey === 'none') return cards;
    return [...cards].sort((a, b) => {
      if (sortKey === 'difficulty') {
        return (a.difficulty ?? 0) - (b.difficulty ?? 0);
      }
      if (sortKey === 'hours') {
        return (a.estimatedHours ?? 0) - (b.estimatedHours ?? 0);
      }
      return 0;
    });
  }, [cards, sortKey]);

  function handleDragStart(event: DragStartEvent) {
    const { active } = event;
    const card = cards.find(c => c.id === active.id);
    if (card) setActiveCard(card);
    // Reset sort while dragging for predictable reordering
    setSortKey('none');
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;

    if (activeId === overId) return;

    const isActiveCard = active.data.current?.type === 'Card';
    const isOverCard = over.data.current?.type === 'Card';
    const isOverColumn = over.data.current?.type === 'Column';

    if (!isActiveCard) return;

    if (isActiveCard && isOverCard) {
      setCards(prev => {
        const activeIndex = prev.findIndex(c => c.id === activeId);
        const overIndex = prev.findIndex(c => c.id === overId);
        if (activeIndex === -1 || overIndex === -1) return prev;

        const newCards = [...prev];
        if (newCards[activeIndex].status !== newCards[overIndex].status) {
          newCards[activeIndex] = { ...newCards[activeIndex], status: newCards[overIndex].status };
          return arrayMove(newCards, activeIndex, overIndex - 1);
        }
        return arrayMove(newCards, activeIndex, overIndex);
      });
    }

    if (isActiveCard && isOverColumn) {
      setCards(prev => {
        const activeIndex = prev.findIndex(c => c.id === activeId);
        if (activeIndex === -1) return prev;
        const newCards = [...prev];
        newCards[activeIndex] = { ...newCards[activeIndex], status: overId as Status };
        return arrayMove(newCards, activeIndex, activeIndex);
      });
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveCard(null);
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as number;
    const overId = over.id;

    if (activeId === overId) return;

    const movedCard = cards.find(c => c.id === activeId);
    if (movedCard) {
      await updateCardStatus(movedCard.id, movedCard.status);
    }
  }

  function handleCardUpdated(updated: CardType) {
    setCards(prev => prev.map(c => c.id === updated.id ? updated : c));
    setSelectedCard(updated);
  }

  function handleCardDeleted(cardId: number) {
    setCards(prev => prev.filter(c => c.id !== cardId));
    setSelectedCard(null);
  }

  const sortOptions: { key: SortKey; label: string; icon: React.ReactNode }[] = [
    { key: 'difficulty', label: 'Dificuldade', icon: <Flame className="h-3.5 w-3.5" /> },
    { key: 'hours',      label: 'Tempo est.',  icon: <Clock className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Sort toolbar */}
      <div className="flex items-center gap-2 px-4 pt-3 pb-1 shrink-0">
        <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-xs text-muted-foreground mr-1">Ordenar:</span>
        {sortOptions.map(opt => (
          <Button
            key={opt.key}
            size="sm"
            variant={sortKey === opt.key ? 'secondary' : 'ghost'}
            className={`h-7 px-2.5 text-xs gap-1.5 ${sortKey === opt.key ? 'text-primary font-semibold' : 'text-muted-foreground'}`}
            onClick={() => setSortKey(prev => prev === opt.key ? 'none' : opt.key)}
          >
            {opt.icon}
            {opt.label}
          </Button>
        ))}
        {sortKey !== 'none' && (
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs text-muted-foreground/60 hover:text-muted-foreground"
            onClick={() => setSortKey('none')}
          >
            ✕ Limpar
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-hidden">
        <DndContext 
        sensors={sensors} 
        collisionDetection={closestCorners} 
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 p-4 h-full overflow-x-auto">
          {COLUMNS.map(col => (
            <Column 
              key={col.id} 
              column={col} 
              cards={sortedCards.filter(c => c.status === col.id)}
              onCardClick={setSelectedCard}
            />
          ))}
        </div>
        <DragOverlay>
          {activeCard ? <KanbanCard card={activeCard} /> : null}
        </DragOverlay>
        </DndContext>
      </div>

      <CardModal
        card={selectedCard}
        onClose={() => setSelectedCard(null)}
        onUpdate={handleCardUpdated}
        onDelete={handleCardDeleted}
      />
    </div>
  );
}
