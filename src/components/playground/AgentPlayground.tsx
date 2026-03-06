"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  ChevronRight,
  ChevronLeft,
  Bot,
  Loader2,
  CheckCircle2,
  Cpu,
  Wrench,
  Flame,
  Clock,
  CheckCheck,
  X,
} from "lucide-react";
import { createCardsBulk } from "@/app/actions";

type Phase = "idle" | "thinking" | "executing" | "done";

type CardPreview = {
  title: string;
  description?: string;
  difficulty?: number;
  estimatedHours?: number;
  estimated_hours?: number;
};

const PHASE_LABELS: Record<Phase, { label: string; icon: React.ReactNode }> = {
  idle: { label: "", icon: null },
  thinking: { label: "PM está pensando...", icon: <Cpu className="h-3 w-3 animate-pulse" /> },
  executing: { label: "Criando cards...", icon: <Wrench className="h-3 w-3 animate-spin" /> },
  done: { label: "Concluído!", icon: <CheckCircle2 className="h-3 w-3 text-green-500" /> },
};

const DIFF_LABELS: Record<number, { label: string; color: string }> = {
  1: { label: "L1", color: "bg-emerald-500/20 text-emerald-400" },
  2: { label: "L2", color: "bg-green-500/20 text-green-400" },
  3: { label: "L3", color: "bg-amber-500/20 text-amber-400" },
  4: { label: "L4", color: "bg-orange-500/20 text-orange-400" },
  5: { label: "L5", color: "bg-red-500/20 text-red-400" },
};

export function AgentPlayground({ boardId }: { boardId: number }) {
  const router = useRouter();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [prompt, setPrompt] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [phaseMessage, setPhaseMessage] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [messages, setMessages] = useState<
    { role: string; content: string; thoughtProcess?: string | null }[]
  >([]);
  const [liveResponse, setLiveResponse] = useState("");

  // Preview modal state
  const [previewCards, setPreviewCards] = useState<CardPreview[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const loading = phase === "thinking" || phase === "executing";

  const handleSend = async () => {
    if (!prompt.trim() || loading) return;

    const userMessage = { role: "user", content: prompt };
    setMessages((prev) => [...prev, userMessage]);
    setPrompt("");
    setPhase("thinking");
    setPhaseMessage("PM está pensando...");
    setLiveResponse("");

    try {
      const response = await fetch("/api/agents/pm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: userMessage.content, history: messages, boardId }),
      });

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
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

          const data = JSON.parse(dataStr);

          if (eventName === "status") {
            setPhase(data.phase as Phase);
            setPhaseMessage(data.message);
          } else if (eventName === "chunk") {
            setLiveResponse((prev) => prev + data.content);
          } else if (eventName === "preview") {
            // Show card preview modal instead of auto-creating
            setPreviewCards(data.cards ?? []);
            setPreviewOpen(true);
          } else if (eventName === "done") {
            setPhase("done");
            if (data.success) {
              setMessages((prev) => [
                ...prev,
                {
                  role: "assistant",
                  content: data.finalResponse,
                  thoughtProcess: data.thoughtProcess,
                },
              ]);
            } else {
              setMessages((prev) => [
                ...prev,
                { role: "assistant", content: `Erro: ${data.error}` },
              ]);
            }
            setLiveResponse("");
            setTimeout(() => setPhase("idle"), 2000);
          }
        }
      }
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: "Falha na conexão." }]);
      setPhase("idle");
      setLiveResponse("");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
    // Shift+Enter naturally inserts a newline (default textarea behaviour)
  };

  const handleConfirmCards = async () => {
    // Capture cards locally before any state mutations
    const cardsToCreate = [...previewCards];
    if (!cardsToCreate.length) return;
    setConfirming(true);
    try {
      await createCardsBulk(cardsToCreate, boardId);
      router.refresh();
    } catch (err) {
      console.error("Failed to create cards:", err);
    } finally {
      setConfirming(false);
      setPreviewOpen(false);
      setPreviewCards([]);
    }
  };

  const handleRejectCards = () => {
    setPreviewOpen(false);
    setPreviewCards([]);
  };

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-2 self-start pt-1">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setCollapsed(false)}
          title="Abrir PM Playground"
          className="h-9 w-9"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div
          className="text-xs text-muted-foreground flex items-center gap-1 cursor-pointer select-none"
          style={{ writingMode: "vertical-rl" }}
          onClick={() => setCollapsed(false)}
        >
          <Bot className="h-3 w-3" />
          PM Playground
        </div>
      </div>
    );
  }

  const phaseInfo = PHASE_LABELS[phase];

  return (
    <>
      <Card className="w-[380px] flex flex-col h-full max-h-full overflow-hidden">
        <CardHeader className="py-3 border-b flex-row items-center justify-between shrink-0">
          <CardTitle className="text-lg">PM Agent Playground</CardTitle>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed(true)}
            title="Ocultar chat"
            className="h-7 w-7 ml-2"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </CardHeader>

        <ScrollArea className="flex-1 w-full min-h-0">
          <div className="p-4 flex flex-col gap-4">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
              >
                {m.thoughtProcess && (
                  <div className="text-[10px] text-muted-foreground bg-muted p-2 rounded-md mb-1 max-w-[90%] whitespace-pre-wrap font-mono overflow-auto max-h-40 border">
                    <span className="font-bold text-primary mr-1">DeepThink:</span>
                    {m.thoughtProcess}
                  </div>
                )}
                <div
                  className={`px-3 py-2 rounded-xl max-w-[90%] max-h-60 overflow-y-auto text-sm break-words whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card border"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}

            {/* Live response block */}
            {phase !== "idle" && liveResponse && (
              <div className="flex flex-col items-start fade-in-0 animate-in">
                {(() => {
                  const parts = liveResponse.split("</think>");
                  let thought = "";
                  let content = "";
                  if (parts.length > 1) {
                    thought = parts[0].replace("<think>", "").trim();
                    content = parts[1].trim();
                  } else if (liveResponse.includes("<think>")) {
                    thought = liveResponse.replace("<think>", "").trim();
                  } else {
                    content = liveResponse;
                  }

                  return (
                    <>
                      {thought && (
                        <div className="text-[10px] text-muted-foreground bg-muted p-2 rounded-md mb-1 max-w-[90%] whitespace-pre-wrap font-mono overflow-auto max-h-40 border">
                          <span className="font-bold text-primary mr-1">DeepThink:</span>
                          {thought}
                        </div>
                      )}
                      {content && (
                        <div className="px-3 py-2 rounded-xl max-w-[90%] text-sm break-words whitespace-pre-wrap bg-card border">
                          {content}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            )}

            {/* Live phase indicator */}
            {phase !== "idle" && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground py-1">
                {loading ? (
                  <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                ) : (
                  phaseInfo.icon
                )}
                <span className={phase === "done" ? "text-green-600 font-medium" : ""}>
                  {phaseMessage || phaseInfo.label}
                </span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        <div className="p-3 border-t flex flex-col gap-2 shrink-0">
          <Textarea
            disabled={loading}
            placeholder="Descreva sua ideia para o PM... (Enter para enviar, Shift+Enter para nova linha)"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            className="min-h-[72px] max-h-[160px] resize-none text-sm"
            rows={3}
          />
          <div className="flex justify-end">
            <Button disabled={loading || !prompt.trim()} onClick={handleSend} size="sm" className="gap-2">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enviar"}
            </Button>
          </div>
        </div>
      </Card>

      {/* Card Preview / Confirmation Modal */}
      <Dialog open={previewOpen} onOpenChange={(open) => !open && handleRejectCards()}>
        <DialogContent className="max-w-2xl h-[80vh] flex flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCheck className="h-5 w-5 text-primary" />
              Confirmar criação de cards
            </DialogTitle>
            <p className="text-sm text-muted-foreground pt-1">
              O PM sugeriu <span className="font-semibold text-foreground">{previewCards.length}</span> card{previewCards.length !== 1 ? "s" : ""}. Revise antes de confirmar.
            </p>
          </DialogHeader>

          <ScrollArea className="flex-1 mt-2 min-h-0 overflow-hidden">
            <div className="flex flex-col gap-3">
              {previewCards.map((card, i) => {
                const diff = card.difficulty;
                const hours = card.estimatedHours ?? card.estimated_hours;
                const diffInfo = diff ? DIFF_LABELS[diff] : null;
                return (
                  <div
                    key={i}
                    className="rounded-lg border bg-card p-3 flex flex-col gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold leading-tight">{card.title}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {diffInfo && (
                          <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 h-4 ${diffInfo.color}`}>
                            <Flame className="h-2.5 w-2.5 mr-0.5" />
                            {diffInfo.label}
                          </Badge>
                        )}
                        {hours != null && hours > 0 && (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 bg-blue-500/20 text-blue-400">
                            <Clock className="h-2.5 w-2.5 mr-0.5" />
                            {hours}h
                          </Badge>
                        )}
                      </div>
                    </div>
                    {card.description && (
                      <p className="text-xs text-muted-foreground leading-relaxed">{card.description}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </ScrollArea>

          <DialogFooter className="mt-4 gap-2">
            <Button
              variant="outline"
              onClick={handleRejectCards}
              disabled={confirming}
              className="gap-2"
            >
              <X className="h-4 w-4" />
              Descartar
            </Button>
            <Button
              onClick={handleConfirmCards}
              disabled={confirming}
              className="gap-2"
            >
              {confirming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCheck className="h-4 w-4" />
              )}
              {confirming ? "Criando..." : `Criar ${previewCards.length} card${previewCards.length !== 1 ? "s" : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
