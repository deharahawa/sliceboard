import { 
  pgSchema, serial, text, integer, timestamp, jsonb, boolean 
} from "drizzle-orm/pg-core";

export const sliceBoardSchema = pgSchema("slice_board");

export const statusEnum = sliceBoardSchema.enum("status", ["todo", "in_progress", "done"]);

// --- Better Auth Tables ---
export const user = sliceBoardSchema.table("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("emailVerified").notNull(),
  image: text("image"),
  createdAt: timestamp("createdAt").notNull(),
  updatedAt: timestamp("updatedAt").notNull()
});

export const session = sliceBoardSchema.table("session", {
  id: text("id").primaryKey(),
  userId: text("userId").notNull().references(() => user.id),
  token: text("token").notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  createdAt: timestamp("createdAt").notNull(),
  updatedAt: timestamp("updatedAt").notNull()
});

export const account = sliceBoardSchema.table("account", {
  id: text("id").primaryKey(),
  userId: text("userId").notNull().references(() => user.id),
  accountId: text("accountId").notNull(),
  providerId: text("providerId").notNull(),
  accessToken: text("accessToken"),
  refreshToken: text("refreshToken"),
  accessTokenExpiresAt: timestamp("accessTokenExpiresAt"),
  refreshTokenExpiresAt: timestamp("refreshTokenExpiresAt"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("createdAt").notNull(),
  updatedAt: timestamp("updatedAt").notNull()
});

export const verification = sliceBoardSchema.table("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").notNull(),
  updatedAt: timestamp("updatedAt").notNull()
});

// --- SliceBoard Tables ---
export const boards = sliceBoardSchema.table("boards", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  context: text("context"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const slices = sliceBoardSchema.table("slices", {
  id: serial("id").primaryKey(),
  boardId: integer("board_id").references(() => boards.id).notNull(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cards = sliceBoardSchema.table("cards", {
  id: serial("id").primaryKey(),
  sliceId: integer("slice_id").references(() => slices.id).notNull(),
  
  title: text("title").notNull(),
  description: text("description"),
  status: statusEnum("status").default("todo").notNull(),
  
  difficulty: integer("difficulty").default(1),
  estimatedHours: integer("estimated_hours"), 
  
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  
  realHours: integer("real_hours"),
  aiHistory: jsonb("ai_history").default([]), 

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
