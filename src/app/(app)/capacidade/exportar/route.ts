import { NextResponse, type NextRequest } from "next/server";
import { obterUtilizador } from "@/lib/auth";
import { calcularHeatmap, lerFiltros } from "@/lib/capacidade";

const csv = (v: string | number) => { const s = String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export async function GET(req: NextRequest) {
  const u = await obterUtilizador();
  if (!u || u.papelGlobal === "leitor") return new NextResponse("Sem permissão", { status: 403 });
  const f = lerFiltros(Object.fromEntries(req.nextUrl.searchParams));
  const r = await calcularHeatmap(f, u);
  const linhas = [["Nome", "Detalhe", "Período início", "Período fim", "Capacidade (h)", "Procura (h)", "Carga (%)"].join(";")];
  for (const l of [...r.linhas, ...(r.semPessoa ? [r.semPessoa] : [])])
    l.celulas.forEach((c, i) => linhas.push([l.nome, l.detalhe, r.periodos[i].inicio, r.periodos[i].fim,
      c.capacidade.toFixed(1).replace(".", ","), c.procura.toFixed(1).replace(".", ","), c.capacidade ? Math.round((c.procura / c.capacidade) * 100) : ""].map(csv).join(";")));
  // BOM para o Excel abrir em UTF-8; separador ";" (regional PT).
  return new NextResponse("﻿" + linhas.join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="capacidade-${f.vista}-${f.de}.csv"` },
  });
}
