import { Board } from "@/components/kanban/Board";
import { AgentPlayground } from "@/components/playground/AgentPlayground";
import { getCardsByBoard, getBoardById } from "@/app/actions-get";
import { notFound } from "next/navigation";
import { ProjectHeader } from "@/components/layout/ProjectHeader";

export default async function BoardPage(props: { params: Promise<{ boardId: string }> }) {
  const params = await props.params;
  const boardId = parseInt(params.boardId);
  
  if (isNaN(boardId)) notFound();

  const board = await getBoardById(boardId);
  if (!board) notFound();

  const initialCards = await getCardsByBoard(boardId);

  return (
    <main className="flex flex-col h-full bg-background overflow-hidden">
      <ProjectHeader board={board} />
      
      <div className="flex-1 overflow-hidden p-2 sm:p-6 bg-muted/20 flex gap-6">
        <div className="flex-1 h-full"><Board initialCards={initialCards} /></div>
        <div className="shrink-0 flex flex-col h-full"><AgentPlayground boardId={boardId} /></div>
      </div>
    </main>
  );
}
