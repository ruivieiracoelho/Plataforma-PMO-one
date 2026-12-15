import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL não está definida. Configure-a nas variáveis de ambiente (Vercel > Settings > Environment Variables).");
  process.exit(1);
}
const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });
await sql.end();
console.log("Migrações aplicadas.");
