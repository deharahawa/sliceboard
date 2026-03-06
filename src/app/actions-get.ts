"use server";

import { db } from "@/db";
import { cards, boards, slices } from "@/db/schema";
import { CardType } from "@/types";
import { eq, inArray, desc } from "drizzle-orm";

export async function getBoards() {
  try {
    return await db.select().from(boards).orderBy(desc(boards.createdAt));
  } catch (error) {
    console.error("Failed to fetch boards:", error);
    return [];
  }
}

export async function getBoardById(boardId: number) {
  try {
    const [board] = await db.select().from(boards).where(eq(boards.id, boardId)).limit(1);
    return board || null;
  } catch (error) {
    console.error("Failed to fetch board:", error);
    return null;
  }
}

export async function getCardsByBoard(boardId: number): Promise<CardType[]> {
  try {
    // 1. Get all slices for this board
    const boardSlices = await db.select({ id: slices.id }).from(slices).where(eq(slices.boardId, boardId));
    const sliceIds = boardSlices.map(s => s.id);

    if (sliceIds.length === 0) return [];

    // 2. Get all cards that belong to those slices
    const boardCards = await db.select().from(cards).where(inArray(cards.sliceId, sliceIds));
    return boardCards as CardType[];
  } catch (error) {
    console.error("Failed to fetch cards for board:", error);
    return [];
  }
}
