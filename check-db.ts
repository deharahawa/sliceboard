import "dotenv/config";
import { db } from "./src/db";
import { cards, slices, boards } from "./src/db/schema";

async function checkDb() {
  try {
    const allBoards = await db.select().from(boards);
    console.log("Boards:", allBoards);
    const allSlices = await db.select().from(slices);
    console.log("Slices:", allSlices);
    const allCards = await db.select().from(cards);
    console.log("Cards count:", allCards.length);
    console.log("Cards titles:", allCards.map(c => c.title));
  } catch (error) {
    console.error("Error checking DB:", error);
  } finally {
    process.exit(0);
  }
}

checkDb();
