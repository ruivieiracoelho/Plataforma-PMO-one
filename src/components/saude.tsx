import { Cartao, Etiqueta, NOME_RAG, Rag } from "@/components/ui";
import { divergeDoDeclarado, type Cor, type Saude } from "@/lib/saude";

export function RagCalculado({ valor }: { valor: Cor | null }) {
  return valor ? <Rag valor={valor} /> : <Etiqueta>Sem dados</Etiqueta>;
}

/** Cartão de saúde calculada: RAG por dimensão, motivos e lacunas de dados. */
export function CartaoSaude({ saude, lacunas, declarado }: { saude: Saude; lacunas: string[]; declarado: Cor | null }) {
  const s = saude;
  return (
    <Cartao titulo="Saúde calculada" acoes={<span className="text-xs text-slate-500">Atualizada a cada visita, a partir dos dados do projeto</span>}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {([["Global", s.global], ["Prazo", s.prazo], ["Custo", s.custo], ["Âmbito", s.ambito]] as const).map(([n, d]) => (
          <div key={n}><p className="text-xs uppercase text-slate-500">{n}</p><div className="mt-1"><RagCalculado valor={d.cor} /></div></div>
        ))}
        <div>
          <p className="text-xs uppercase text-slate-500">Progresso</p>
          <p className="mt-1 text-sm">{s.progressoReal == null ? "—" : `${s.progressoReal}%`}{s.progressoPlaneado != null && <span className="text-slate-500"> de {s.progressoPlaneado}% planeado</span>}</p>
        </div>
      </div>
      {declarado && s.global.cor && declarado !== s.global.cor && (
        <p className="mt-3 text-sm">
          <Etiqueta cor={divergeDoDeclarado(declarado, s.global.cor) ? "vermelho" : "azul"}>
            RAG declarado no último PDS: {NOME_RAG[declarado]}{divergeDoDeclarado(declarado, s.global.cor) ? " (mais otimista do que os dados)" : ""}
          </Etiqueta>
        </p>
      )}
      {s.global.motivos.length > 0 && <ul className="mt-3 list-disc space-y-0.5 pl-5 text-sm text-slate-700">{s.global.motivos.map((m) => <li key={m}>{m}</li>)}</ul>}
      {lacunas.length > 0 && (
        <p className="mt-3 text-xs text-slate-500">Para um cálculo completo faltam dados: {lacunas.join(", ")}.</p>
      )}
    </Cartao>
  );
}
