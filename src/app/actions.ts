"use server";

import { db } from "@/db";
import { cards } from "@/db/schema";
import { eq } from "drizzle-orm";
import { Status } from "@/types";

export async function updateCardStatus(cardId: number, newStatus: Status) {
  try {
    const updateData: Partial<typeof cards.$inferInsert> = { 
        status: newStatus,
        updatedAt: new Date()
    };
    
    if (newStatus === "in_progress") {
      updateData.startedAt = new Date();
    } else if (newStatus === "done") {
      updateData.completedAt = new Date();
    }

    await db.update(cards)
      .set(updateData)
      .where(eq(cards.id, cardId));
      
    return { success: true };
  } catch (error) {
    console.error("Failed to update card status automatically:", error);
    return { success: false, error: String(error) };
  }
}

export async function createCardFromAI(cardData: Partial<typeof cards.$inferInsert>) {
  try {
    // 1. Check if we have at least one slice
    let targetSliceId = cardData.sliceId;

    if (!targetSliceId) {
      const { slices: slicesTable, boards: boardsTable } = await import("@/db/schema");
            let existingQuery = db.select().from(slicesTable);
        if (cardData.sliceId) existingQuery = existingQuery.where(eq(slicesTable.id, cardData.sliceId)) as any;  
        const existingSlice = await existingQuery.limit(1);
        
        if (existingSlice.length === 0) {
          // No slice found, let's create a default board and slice
          let defaultBoard;
          const [b] = await db.select().from(boardsTable).limit(1);
          if (b) defaultBoard = b;
          else {
            const [newB] = await db.insert(boardsTable).values({ name: "Meu Primeiro Board" }).returning();
            defaultBoard = newB;
          }
        
        const [defaultSlice] = await db.insert(slicesTable).values({
          boardId: defaultBoard.id,
          name: "Geral"
        }).returning();
        
        targetSliceId = defaultSlice.id;
      } else {
        targetSliceId = existingSlice[0].id;
      }
    }

    const [newCard] = await db.insert(cards).values({
      title: cardData.title!,
      description: cardData.description,
      sliceId: targetSliceId!,
      difficulty: cardData.difficulty,
      estimatedHours: cardData.estimatedHours,
      status: "todo",
    }).returning();

    return { success: true, card: newCard };
  } catch (error) {
    console.error("Failed to create card from AI:", error);
    return { success: false, error: String(error) };
  }
}

export async function updateCardDetails(
  cardId: number,
  data: { title?: string; description?: string; difficulty?: number; estimatedHours?: number }
) {
  try {
    await db.update(cards)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(cards.id, cardId));
    return { success: true };
  } catch (error) {
    console.error("Failed to update card details:", error);
    return { success: false, error: String(error) };
  }
}

export async function logRealHours(cardId: number, realHours: number) {
  try {
    await db.update(cards)
      .set({ realHours, updatedAt: new Date() })
      .where(eq(cards.id, cardId));
    return { success: true };
  } catch (error) {
    console.error("Failed to log real hours:", error);
    return { success: false, error: String(error) };
  }
}

export async function createCardsBulk(
  cardsData: Array<{ title: string; description?: string; difficulty?: number; estimatedHours?: number; estimated_hours?: number }>,
  boardId?: number
) {
  try {
    if (!cardsData.length) return { success: true, count: 0 };

    const { slices: slicesTable, boards: boardsTable } = await import("@/db/schema");
    let targetSliceId: number;

    let existingQuery = db.select().from(slicesTable);
    if (boardId) {
       existingQuery = existingQuery.where(eq(slicesTable.boardId, boardId)) as any;
    }
    const existingSlice = await existingQuery.limit(1);
    
    if (existingSlice.length === 0) {
      let defaultBoard;
      if (boardId) {
        const [b] = await db.select().from(boardsTable).where(eq(boardsTable.id, boardId)).limit(1);
        defaultBoard = b;
      }
      
      if (!defaultBoard) {
        let [b] = await db.select().from(boardsTable).limit(1);
        if (!b) b = (await db.insert(boardsTable).values({ name: "Meu Primeiro Board" }).returning())[0];
        defaultBoard = b;
      }
      
      const [defaultSlice] = await db.insert(slicesTable).values({
        boardId: defaultBoard.id,
        name: "Geral"
      }).returning();
      
      targetSliceId = defaultSlice.id;
    } else {
      targetSliceId = existingSlice[0].id;
    }

    const inserted = await db.insert(cards).values(
      cardsData.map(c => ({
        title: c.title,
        description: c.description || '',
        sliceId: targetSliceId,
        difficulty: c.difficulty || 1,
        estimatedHours: c.estimatedHours ?? c.estimated_hours ?? 0,
        status: "todo" as const,
      }))
    ).returning();

    return { success: true, count: inserted.length };
  } catch (error) {
    console.error("Failed to create cards bulk:", error);
    return { success: false, error: String(error) };
  }
}

export async function deleteCard(cardId: number) {
  try {
    await db.delete(cards).where(eq(cards.id, cardId));
    return { success: true };
  } catch (error) {
    console.error("Failed to delete card:", error);
    return { success: false, error: String(error) };
  }
}

export async function createBoard(name: string) {
  try {
    const { boards, slices } = await import("@/db/schema");
    const [newBoard] = await db.insert(boards).values({ name }).returning();
    await db.insert(slices).values({ boardId: newBoard.id, name: "Geral" });
    return { success: true, board: newBoard };
  } catch (error) {
    console.error("Failed to create board:", error);
    return { success: false, error: String(error) };
  }
}

export async function updateBoardContext(boardId: number, context: string) {
  try {
    const { boards } = await import("@/db/schema");
    await db.update(boards).set({ context }).where(eq(boards.id, boardId));
    return { success: true };
  } catch (error) {
    console.error("Failed to update board context:", error);
    return { success: false, error: String(error) };
  }
}

export async function updateBoardName(boardId: number, name: string) {
  try {
    const { boards } = await import("@/db/schema");
    await db.update(boards).set({ name }).where(eq(boards.id, boardId));
    return { success: true };
  } catch (error) {
    console.error("Failed to update board name:", error);
    return { success: false, error: String(error) };
  }
}

export async function deleteBoard(boardId: number) {
  try {
    const { boards, slices, cards } = await import("@/db/schema");
    const { inArray } = await import("drizzle-orm");

    // 1. Get all slices for this board
    const boardSlices = await db
      .select({ id: slices.id })
      .from(slices)
      .where(eq(slices.boardId, boardId));
    const sliceIds = boardSlices.map((s) => s.id);

    // 2. Delete cards belonging to those slices
    if (sliceIds.length > 0) {
      await db.delete(cards).where(inArray(cards.sliceId, sliceIds));
    }

    // 3. Delete slices
    await db.delete(slices).where(eq(slices.boardId, boardId));

    // 4. Delete the board itself
    await db.delete(boards).where(eq(boards.id, boardId));

    return { success: true };
  } catch (error) {
    console.error("Failed to delete board:", error);
    return { success: false, error: String(error) };
  }
}

