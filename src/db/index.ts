import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sql as q } from "drizzle-orm";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { sql?: ReturnType<typeof postgres> };

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL em falta");

const sql = globalForDb.sql ?? postgres(url, {
  max: 5,
  prepare: false, // pooler de transações do Supabase
  // Sem pipelining: o pooler de transações (Supavisor) pendura com várias consultas em voo
  // na mesma ligação (backend fica "active / ClientRead" e o pedido morre aos 300 s).
  max_pipeline: 1,
  connect_timeout: 10, // falhar depressa em vez de pendurar o pedido
  idle_timeout: 20, // fechar ligações paradas: o pooler pode cortá-las sem aviso
  max_lifetime: 60 * 30,
  // Limites de tempo na própria sessão (funcionam em ligação direta; no pooler de transações
  // são reforçados abaixo com SET LOCAL em cada transação).
  connection: { statement_timeout: 20000, lock_timeout: 8000, idle_in_transaction_session_timeout: 15000 },
});
if (process.env.NODE_ENV !== "production") globalForDb.sql = sql;

const base = drizzle(sql, { schema });

// Cada transação desiste ao fim de 8 s à espera de um bloqueio e de 20 s por instrução,
// em vez de ficar presa e prender tabelas para os outros pedidos.
const transacaoOriginal = base.transaction.bind(base);
base.transaction = ((fn, config) =>
  transacaoOriginal(async (tx) => {
    await tx.execute(q`set local lock_timeout = '8s'`);
    await tx.execute(q`set local statement_timeout = '20s'`);
    await tx.execute(q`set local idle_in_transaction_session_timeout = '15s'`);
    return fn(tx);
  }, config)) as typeof base.transaction;

export const db = base;
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export { schema };
