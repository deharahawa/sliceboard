"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { updateBoardContext, updateBoardName } from "@/app/actions";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";

export function ProjectHeader({ board }: { board: any }) {
  const router = useRouter();
  const [isContextOpen, setIsContextOpen] = useState(false);
  const [contextText, setContextText] = useState(board.context || "");
  const [saving, setSaving] = useState(false);
  
  const [isEditingName, setIsEditingName] = useState(false);
  const [boardName, setBoardName] = useState(board.name);

  const handleSaveName = async () => {
    if (!boardName.trim() || boardName.trim() === board.name) {
      setBoardName(board.name);
      setIsEditingName(false);
      return;
    }
    await updateBoardName(board.id, boardName.trim());
    setIsEditingName(false);
    router.refresh();
  };

  const handleSaveContext = async () => {
    setSaving(true);
    await updateBoardContext(board.id, contextText);
    setSaving(false);
    setIsContextOpen(false);
    router.refresh();
  };

  return (
    <>
      <header className="border-b px-6 py-4 bg-card shadow-sm z-10 flex items-center justify-between">
        <div className="flex-1" />
        
        <div className="flex-1 flex justify-center items-center group">
          {isEditingName ? (
            <Input 
              value={boardName}
              onChange={(e) => setBoardName(e.target.value)}
              className="text-xl font-bold tracking-tight text-center h-8 py-1 max-w-[200px]"
              autoFocus
              onBlur={handleSaveName}
              onKeyDown={(e) => e.key === "Enter" && handleSaveName()}
            />
          ) : (
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => setIsEditingName(true)}>
              <h1 className="text-xl font-bold tracking-tight text-center">{board.name}</h1>
              <Pencil className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          )}
        </div>

        <div className="flex-1 flex justify-end">
          <Button variant="outline" size="sm" onClick={() => setIsContextOpen(true)} className="gap-2">
            <span>📚</span> Contexto do Projeto
          </Button>
        </div>
      </header>

      <Dialog open={isContextOpen} onOpenChange={setIsContextOpen}>
        <DialogContent className="max-w-2xl bg-card border-border/50 shadow-2xl">
          <DialogHeader>
            <DialogTitle>Contexto do Projeto: {board.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <p className="text-sm text-muted-foreground">
              Descreva aqui as regras de negócio, ambientação ou detalhes técnicos globais deste projeto. 
              Isso será usado pelos Agentes PM e Workers para entenderem do que se trata o projeto antes de gerarem ou refinarem cards.
            </p>
            <Textarea
              value={contextText}
              onChange={(e) => setContextText(e.target.value)}
              className="min-h-[200px] font-mono text-sm bg-background/50"
              placeholder="Ex: Este projeto é um jogo RPG de fantasia medieval 16-bit feito na Godot Engine 4.3..."
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setIsContextOpen(false)} disabled={saving}>Cancelar</Button>
              <Button onClick={handleSaveContext} disabled={saving}>{saving ? "Salvando..." : "Salvar Contexto"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
