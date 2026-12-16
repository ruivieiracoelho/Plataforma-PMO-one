import { FASES, type Fase } from "./dominio";

/** Linha válida de um ficheiro de importação de projetos (CSV do inventário). */
export interface LinhaImportacao {
  linha: number;
  codigoOrigem: string;
  nome: string;
  estado: "ativo" | "suspenso" | "encerrado" | "cancelado";
  fase: Fase;
  chave: string; // identifica o projeto de origem para não importar duas vezes
}

const ESTADOS = ["ativo", "suspenso", "encerrado", "cancelado"] as const;

/** Divide uma linha CSV (vírgula ou ponto e vírgula), respeitando aspas. */
export function dividirLinhaCsv(l: string, sep: string): string[] {
  const out: string[] = [];
  let atual = "";
  let aspas = false;
  for (let i = 0; i < l.length; i++) {
    const c = l[i];
    if (aspas) {
      if (c === '"' && l[i + 1] === '"') { atual += '"'; i++; }
      else if (c === '"') aspas = false;
      else atual += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { out.push(atual); atual = ""; }
    else atual += c;
  }
  out.push(atual);
  return out.map((s) => s.trim());
}

/**
 * Lê o CSV de importação. Colunas obrigatórias: nome, estado. Opcionais: codigo_origem,
 * fase_plataforma (ou fase), pasta. Devolve linhas válidas e erros por linha.
 */
export function lerCsvProjetos(texto: string): { linhas: LinhaImportacao[]; erros: string[] } {
  const brutas = texto.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
  if (brutas.length < 2) return { linhas: [], erros: ["O ficheiro não tem linhas de dados."] };
  const sep = brutas[0].split(";").length > brutas[0].split(",").length ? ";" : ",";
  const cab = dividirLinhaCsv(brutas[0], sep).map((c) => c.toLowerCase());
  const col = (n: string) => cab.indexOf(n);
  const iNome = col("nome"), iEstado = col("estado"), iCodigo = col("codigo_origem"), iPasta = col("pasta");
  const iFase = col("fase_plataforma") >= 0 ? col("fase_plataforma") : col("fase");
  if (iNome < 0 || iEstado < 0) return { linhas: [], erros: ["Faltam as colunas obrigatórias \"nome\" e \"estado\"."] };

  const linhas: LinhaImportacao[] = [];
  const erros: string[] = [];
  const vistas = new Set<string>();
  brutas.slice(1).forEach((l, i) => {
    const n = i + 2;
    const v = dividirLinhaCsv(l, sep);
    const nome = v[iNome] ?? "";
    const estado = (v[iEstado] ?? "").toLowerCase();
    const fase = ((iFase >= 0 ? v[iFase] : "") || "START").toUpperCase();
    const codigoOrigem = iCodigo >= 0 ? v[iCodigo] ?? "" : "";
    if (!nome) { erros.push(`Linha ${n}: sem nome.`); return; }
    if (!ESTADOS.includes(estado as (typeof ESTADOS)[number])) { erros.push(`Linha ${n}: estado "${estado}" inválido.`); return; }
    if (!FASES.includes(fase as Fase)) { erros.push(`Linha ${n}: fase "${fase}" inválida.`); return; }
    const chave = (iPasta >= 0 && v[iPasta]) || `${codigoOrigem}|${nome}`;
    if (vistas.has(chave)) { erros.push(`Linha ${n}: repetida no ficheiro.`); return; }
    vistas.add(chave);
    linhas.push({ linha: n, codigoOrigem, nome, estado: estado as LinhaImportacao["estado"], fase: fase as Fase, chave });
  });
  return { linhas, erros };
}

export const PREFIXO_ORIGEM = "Importado de: ";
