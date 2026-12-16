import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { normalizarLimiares, type Limiares } from "./saude";

export const CHAVE_LIMIARES = "limiares_saude";

export async function lerLimiares(): Promise<Limiares> {
  const [c] = await db.select().from(schema.configuracoes).where(eq(schema.configuracoes.chave, CHAVE_LIMIARES));
  return normalizarLimiares(c?.valor);
}
