import React, { useRef } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CardType } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface KanbanCardProps {
  card: CardType;
  onCardClick?: (card: CardType) => void;
}

export function KanbanCard({ card, onCardClick }: KanbanCardProps) {
  const {
    setNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: {
      type: 'Card',
      card,
    },
  });

  const style = {
    transition,
    transform: CSS.Transform.toString(transform),
  };

  // Track pointer movement to distinguish click from drag
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);

  if (isDragging) {
    return (
      <div 
        ref={setNodeRef} 
        style={style} 
        className="opacity-50 ring-2 ring-primary rounded-xl h-[120px] bg-background" 
      />
    );
  }

  const diffColors: Record<number, string> = {
    1: "bg-emerald-500/20 text-emerald-400",
    2: "bg-green-500/20 text-green-400",
    3: "bg-amber-500/20 text-amber-400",
    4: "bg-orange-500/20 text-orange-400",
    5: "bg-red-500/20 text-red-400",
  };

  return (
    <Card 
      ref={setNodeRef} 
      style={style} 
      {...attributes} 
      {...listeners}
      onPointerDown={(e) => {
        pointerDownPos.current = { x: e.clientX, y: e.clientY };
        listeners?.onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        if (!pointerDownPos.current) return;
        const dx = Math.abs(e.clientX - pointerDownPos.current.x);
        const dy = Math.abs(e.clientY - pointerDownPos.current.y);
        if (dx < 5 && dy < 5 && onCardClick) {
          onCardClick(card);
        }
        pointerDownPos.current = null;
      }}
      className="cursor-grab active:cursor-grabbing hover:ring-2 hover:ring-primary/50 hover:shadow-lg transition-all bg-card group"
    >
      <CardHeader className="p-4 pb-2">
        <div className="flex justify-between items-start gap-2">
          <CardTitle className="text-sm font-semibold leading-tight">{card.title}</CardTitle>
          {card.difficulty && (
            <Badge
              variant="secondary"
              className={`text-[10px] px-1.5 py-0 h-4 shrink-0 ${diffColors[card.difficulty] ?? ""}`}
            >
              L{card.difficulty}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
          {card.description || "Sem descrição. Clique para adicionar."}
        </p>
        <div className="flex justify-between items-center mt-3 pt-3 border-t border-border/50 text-xs text-muted-foreground font-mono">
          <div className="flex gap-3">
            {card.estimatedHours && <span>⏳ {card.estimatedHours}h est.</span>}
            {card.realHours && (
              <span className={card.realHours > (card.estimatedHours ?? 999) ? "text-red-400" : "text-emerald-400"}>
                ✓ {card.realHours}h real
              </span>
            )}
          </div>
          {card.status === "in_progress" && (
            <span className="flex items-center gap-1 text-amber-400">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
              ativo
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

