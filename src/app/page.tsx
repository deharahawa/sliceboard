import { redirect } from "next/navigation";
import { db } from "@/db";
import { boards, slices } from "@/db/schema";
import { desc } from "drizzle-orm";

export default async function Home() {
  // Find the most recently created board or the first one
  const [latestBoard] = await db.select().from(boards).orderBy(desc(boards.createdAt)).limit(1);

  if (latestBoard) {
    redirect(`/b/${latestBoard.id}`);
  }

  // If there are no boards, create a default one to redirect to
  const [newBoard] = await db.insert(boards).values({ name: "Meu Primeiro Projeto" }).returning();
  await db.insert(slices).values({ boardId: newBoard.id, name: "Geral" });

  redirect(`/b/${newBoard.id}`);
}
