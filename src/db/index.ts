import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { sql?: ReturnType<typeof postgres> };

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL em falta");

const sql = globalForDb.sql ?? postgres(url, {
  max: 5,
  prepare: false, // pooler de transações do Supabase
  connect_timeout: 10, // falhar depressa em vez de pendurar o pedido
  idle_timeout: 20, // fechar ligações paradas: o pooler pode cortá-las sem aviso
  max_lifetime: 60 * 30,
});
if (process.env.NODE_ENV !== "production") globalForDb.sql = sql;

export const db = drizzle(sql, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export { schema };
