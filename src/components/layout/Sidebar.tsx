"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { createBoard, deleteBoard } from "@/app/actions";
import { FolderKanban, Plus, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";

type BoardType = {
  id: number;
  name: string;
};

export function Sidebar({ boards }: { boards: BoardType[] }) {
  const params = useParams();
  const activeBoardId = params.boardId ? parseInt(params.boardId as string) : null;
  const [collapsed, setCollapsed] = useState(false);
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [newBoardName, setNewBoardName] = useState("");
  const [saving, setSaving] = useState(false);

  // Delete state
  const [boardToDelete, setBoardToDelete] = useState<BoardType | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleCreateBoard = async () => {
    if (!newBoardName.trim()) return;
    setSaving(true);
    const res = await createBoard(newBoardName.trim());
    setSaving(false);
    setIsNewOpen(false);
    setNewBoardName("");
    if (res.success && res.board) {
      window.location.href = `/b/${res.board.id}`;
    }
  };

  const handleDeleteBoard = async () => {
    if (!boardToDelete) return;
    setDeleting(true);
    await deleteBoard(boardToDelete.id);
    setDeleting(false);
    setBoardToDelete(null);

    // If we deleted the active board, navigate to another one or root
    if (boardToDelete.id === activeBoardId) {
      const remaining = boards.filter((b) => b.id !== boardToDelete.id);
      if (remaining.length > 0) {
        window.location.href = `/b/${remaining[0].id}`;
      } else {
        window.location.href = "/";
      }
    } else {
      window.location.reload();
    }
  };

  return (
    <>
      <aside className={`flex flex-col bg-card border-r transition-all duration-300 ${collapsed ? "w-16" : "w-64"}`}>
        <div className="h-16 flex items-center justify-between px-4 border-b shrink-0">
          {!collapsed && <span className="font-bold tracking-tight text-lg overflow-hidden whitespace-nowrap">Meus Projetos</span>}
          <Button variant="ghost" size="icon" onClick={() => setCollapsed(!collapsed)} className="shrink-0 h-8 w-8 ml-auto text-muted-foreground hover:text-foreground">
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
          {boards.map((b) => {
            const isActive = b.id === activeBoardId;
            return (
              <div key={b.id} className="relative group/item flex items-center">
                <Link href={`/b/${b.id}`} className="flex-1 block min-w-0">
                  <Button
                    variant={isActive ? "secondary" : "ghost"}
                    className={`w-full ${collapsed ? "justify-center px-0" : "justify-start px-3"} gap-3 ${isActive ? "font-semibold text-primary bg-primary/10 hover:bg-primary/20" : "text-muted-foreground"}`}
                    title={b.name}
                  >
                    <FolderKanban className="h-4 w-4 shrink-0" />
                    {!collapsed && <span className="truncate">{b.name}</span>}
                  </Button>
                </Link>

                {!collapsed && (
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      setBoardToDelete(b);
                    }}
                    title="Excluir projeto"
                    className="absolute right-1 opacity-0 group-hover/item:opacity-100 transition-opacity p-1.5 rounded-md text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="p-4 border-t shrink-0">
          <Button className={`w-full ${collapsed ? "px-0" : ""}`} variant="default" onClick={() => setIsNewOpen(true)} title="Novo Projeto">
            <Plus className="h-4 w-4" />
            {!collapsed && <span className="ml-2">Novo Projeto</span>}
          </Button>
        </div>
      </aside>

      {/* Create board dialog */}
      <Dialog open={isNewOpen} onOpenChange={setIsNewOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Criar Novo Projeto</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <label className="text-sm font-medium mb-2 block">Nome do Projeto</label>
            <Input
              value={newBoardName}
              onChange={(e) => setNewBoardName(e.target.value)}
              placeholder="Ex: Jogo RPG 16-bit..."
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleCreateBoard()}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsNewOpen(false)} disabled={saving}>Cancelar</Button>
            <Button onClick={handleCreateBoard} disabled={saving}>{saving ? "Criando..." : "Criar Projeto"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog */}
      <AlertDialog open={!!boardToDelete} onOpenChange={(open) => !open && setBoardToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir projeto?</AlertDialogTitle>
            <AlertDialogDescription>
              O projeto <span className="font-semibold text-foreground">&quot;{boardToDelete?.name}&quot;</span> e todos os seus cards serão excluídos permanentemente. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteBoard}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700 text-white focus:ring-red-600"
            >
              {deleting ? "Excluindo..." : "Excluir projeto"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
