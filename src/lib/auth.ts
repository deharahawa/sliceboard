import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db";

export const auth = betterAuth({
    database: drizzleAdapter(db, {
        provider: "pg",
        schema: {
            user: "slice_board.user",
            session: "slice_board.session",
            account: "slice_board.account",
            verification: "slice_board.verification"
        }
    }),
    emailAndPassword: {  
        enabled: true
    }
});
