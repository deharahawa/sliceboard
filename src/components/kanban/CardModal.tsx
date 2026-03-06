"use client";

import { useState, useEffect, useCallback } from "react";
import { CardType } from "@/types";
import { updateCardDetails, logRealHours, deleteCard } from "@/app/actions";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface CardModalProps {
  card: CardType | null;
  onClose: () => void;
  onUpdate: (updated: CardType) => void;
  onDelete: (cardId: number) => void;
}

function LiveTimer({ startedAt }: { startedAt: Date | null }) {
  const [elapsed, setElapsed] = useState("");

  useEffect(() => {
    if (!startedAt) return;

    const update = () => {
      const diffMs = Date.now() - new Date(startedAt).getTime();
      const totalSeconds = Math.floor(diffMs / 1000);
      const h = Math.floor(totalSeconds / 3600);
      const m = Math.floor((totalSeconds % 3600) / 60);
      const s = totalSeconds % 60;
      setElapsed(`${h}h ${m}m ${s}s`);
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [startedAt]);

  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
      <span className="text-muted-foreground">Em andamento há</span>
      <span className="font-mono font-semibold text-amber-400">{elapsed}</span>
    </div>
  );
}

const DIFFICULTY_LABELS: Record<number, { label: string; color: string }> = {
  1: { label: "Trivial", color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
  2: { label: "Fácil", color: "bg-green-500/20 text-green-400 border-green-500/30" },
  3: { label: "Médio", color: "bg-amber-500/20 text-amber-400 border-amber-500/30" },
  4: { label: "Difícil", color: "bg-orange-500/20 text-orange-400 border-orange-500/30" },
  5: { label: "Épico", color: "bg-red-500/20 text-red-400 border-red-500/30" },
};

export function CardModal({ card, onClose, onUpdate, onDelete }: CardModalProps) {
  const [title, setTitle] = useState(card?.title ?? "");
  const [description, setDescription] = useState(card?.description ?? "");
  const [difficulty, setDifficulty] = useState(card?.difficulty ?? 1);
  const [estimatedHours, setEstimatedHours] = useState(card?.estimatedHours ?? 0);
  const [realHoursInput, setRealHoursInput] = useState(String(card?.realHours ?? ""));
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [refining, setRefining] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleDelete = useCallback(async () => {
    if (!card) return;
    if (!confirm("Tem certeza que deseja excluir este card? Esta ação não pode ser desfeita.")) return;
    setDeleting(true);
    await deleteCard(card.id);
    onDelete(card.id);
    onClose();
    setDeleting(false);
  }, [card, onDelete, onClose]);

  useEffect(() => {
    if (card) {
      setTitle(card.title ?? "");
      setDescription(card.description ?? "");
      setDifficulty(card.difficulty ?? 1);
      setEstimatedHours(card.estimatedHours ?? 0);
      setRealHoursInput(String(card.realHours ?? ""));
    }
  }, [card]);

  const handleSave = useCallback(async () => {
    if (!card) return;
    setSaving(true);
    await updateCardDetails(card.id, { title, description, difficulty, estimatedHours });
    onUpdate({ ...card, title, description, difficulty, estimatedHours });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }, [card, title, description, difficulty, estimatedHours, onUpdate]);

  const handleLogHours = useCallback(async () => {
    if (!card || !realHoursInput) return;
    const hours = parseFloat(realHoursInput);
    if (isNaN(hours)) return;
    setSaving(true);
    await logRealHours(card.id, hours);
    onUpdate({ ...card, realHours: hours });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }, [card, realHoursInput, onUpdate]);

  const handleRefineWithAI = useCallback(async () => {
    if (!card) return;
    setRefining(true);
    // Visual feedback that something is happening (since we won't show the think tags in real-time here)
    setDescription("O Agente PM está analisando e refinando seu card...\nIsso pode levar alguns segundos.");
    try {
      const res = await fetch("/api/agents/pm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `Gere uma descrição (Technical Brief) para este card do meu projeto. Mantenha direto ao ponto, técnico e prático (2-3 frases no máximo). Card title: "${title}". Current description: "${description || "Sem descrição ainda."}"`,
          history: [],
          mode: "refine",
        }),
      });

      if (!res.body) throw new Error("No response body");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          const lines = part.trim().split("\n");
          let eventName = "";
          let dataStr = "";
          for (const line of lines) {
            if (line.startsWith("event: ")) eventName = line.slice(7);
            if (line.startsWith("data: ")) dataStr = line.slice(6);
          }
          if (!eventName || !dataStr) continue;

          let data;
          try {
             data = JSON.parse(dataStr);
          } catch { continue; }

          if (eventName === "done" && data.success) {
             const final = data.finalResponse 
               ? data.finalResponse.trim() 
               : "A IA não conseguiu refinar a descrição.";
             setDescription(final);
          } else if (eventName === "done" && !data.success) {
             setDescription(`Erro na geração: ${data.error}`);
          }
        }
      }
    } catch {
      setDescription(description); // Rollback on critical error
    }
    setRefining(false);
  }, [card, title, description]);

  if (!card) return null;

  const diffInfo = DIFFICULTY_LABELS[difficulty] ?? DIFFICULTY_LABELS[1];
  const isInProgress = card.status === "in_progress";
  const isDone = card.status === "done";

  return (
    <Dialog open={!!card} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-2xl bg-card border-border/50 shadow-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <Badge variant="outline" className={`text-xs font-medium ${diffInfo.color}`}>
              ⚡ {diffInfo.label}
            </Badge>
            {isInProgress && <LiveTimer startedAt={card.startedAt} />}
            {isDone && card.completedAt && (
              <span className="text-xs text-muted-foreground">
                ✅ Concluído em {new Date(card.completedAt).toLocaleDateString("pt-BR")}
              </span>
            )}
          </div>
          <DialogTitle className="sr-only">Detalhes do Card</DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          {/* Title */}
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Título</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="text-lg font-semibold bg-background/50 border-border/50 focus:border-primary/50"
              placeholder="Título do card..."
            />
          </div>

          {/* Description */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Descrição</label>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleRefineWithAI}
                disabled={refining}
                className="h-7 text-xs text-primary hover:text-primary/80 gap-1.5"
              >
                {refining ? (
                  <span className="animate-spin">⟳</span>
                ) : (
                  <span>✨</span>
                )}
                {refining ? "Refinando..." : "Refinar com IA"}
              </Button>
            </div>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[100px] bg-background/50 border-border/50 focus:border-primary/50 resize-none"
              placeholder="Descreva o que precisa ser implementado..."
            />
          </div>

          <Separator className="bg-border/30" />

          {/* Metrics Row */}
          <div className="grid grid-cols-3 gap-4">
            {/* Difficulty */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Dificuldade</label>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((d) => (
                  <button
                    key={d}
                    onClick={() => setDifficulty(d)}
                    className={`w-7 h-7 rounded text-sm font-bold transition-all ${
                      d <= difficulty
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            {/* Estimated Hours */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Horas Estimadas</label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  value={estimatedHours || ""}
                  onChange={(e) => setEstimatedHours(Number(e.target.value))}
                  className="h-9 bg-background/50 border-border/50 w-20"
                  placeholder="0"
                  min={0}
                />
                <span className="text-sm text-muted-foreground">h</span>
              </div>
            </div>

            {/* Real Hours (only when in_progress or done) */}
            {(isInProgress || isDone) && (
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Horas Reais</label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    value={realHoursInput}
                    onChange={(e) => setRealHoursInput(e.target.value)}
                    className="h-9 bg-background/50 border-border/50 w-20"
                    placeholder="0"
                    min={0}
                    step={0.5}
                  />
                  <Button size="sm" variant="outline" className="h-9 text-xs" onClick={handleLogHours} disabled={saving}>
                    Log
                  </Button>
                </div>
                {card.estimatedHours && card.realHours && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {card.realHours > card.estimatedHours ? "⚠️" : "✅"}{" "}
                    {card.realHours}h / {card.estimatedHours}h est.
                  </p>
                )}
              </div>
            )}
          </div>

          <Separator className="bg-border/30" />

          {/* Actions */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              Card #{card.id} · Slice #{card.sliceId}
            </span>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={handleDelete} disabled={deleting} className="text-red-500 hover:text-red-600 hover:bg-red-500/10">
                {deleting ? "Excluindo..." : "Excluir"}
              </Button>
              <Button variant="ghost" size="sm" onClick={onClose} disabled={saving || deleting}>
                Fechar
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saving || deleting}>
                {saving ? "Salvando..." : saved ? "✓ Salvo!" : "Salvar"}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
