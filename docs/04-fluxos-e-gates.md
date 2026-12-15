# 04 · Fluxos e gates

> Estado: **v0.1** · 2026-12-15

## 1. Fluxo global

```mermaid
flowchart LR
    I[Pedido / Intake] -->|Triagem PMO: aceite| S[START]
    I -->|Rejeitado| X1((Arquivado))
    S --> G1{Gate 1<br/>Aprovação para planeamento}
    G1 -->|Aprovado| P[PLAN]
    G1 -->|Rejeitado| S
    P --> G2{Gate 2<br/>Aprovação do plano e baseline}
    G2 -->|Aprovado| E[EXECUTE]
    G2 -->|Rejeitado| P
    E --> G3{Gate 3<br/>Pronto para entrega}
    G3 -->|Aprovado| D[DELIVER]
    G3 -->|Rejeitado| E
    D --> G4{Gate 4<br/>Aceitação e fim da estabilização}
    G4 -->|Aprovado| F[FINISH]
    G4 -->|Rejeitado| D
    F --> G5{Gate 5<br/>Encerramento}
    G5 -->|Aprovado| C((Encerrado))
```

`[Pressuposto]` A metodologia descreve explicitamente os gates de START e PLAN. Para EXECUTE, DELIVER e FINISH assumi um gate com os nomes acima. Confirmar.

## 2. Estados do projeto

```mermaid
stateDiagram-v2
    [*] --> Rascunho
    Rascunho --> Ativo: Gate 1 pedido
    Ativo --> Suspenso: PMO suspende
    Suspenso --> Ativo: PMO retoma
    Ativo --> Cancelado: PMO ou Sponsor cancela
    Suspenso --> Cancelado
    Ativo --> Encerrado: Gate 5 aprovado
    Cancelado --> [*]
    Encerrado --> [*]
```

A fase atual é independente do estado: um projeto Suspenso mantém a fase em que estava.

## 3. Estados de um gate

```mermaid
stateDiagram-v2
    [*] --> NaoIniciado
    NaoIniciado --> Pendente: Gestor pede aprovação (checklist completa)
    Pendente --> Aprovado: todos os aprovadores aprovam
    Pendente --> AprovadoComCondicoes: aprovado com condições
    Pendente --> Rejeitado: um aprovador rejeita
    Rejeitado --> Pendente: novo pedido
    Aprovado --> [*]
    AprovadoComCondicoes --> [*]
```

Regras:
- O pedido só é possível com todos os artefactos obrigatórios da checklist marcados como completos (a plataforma verifica o que consegue: ex. Charter preenchido, RACI válida; o resto é marcado manualmente).
- Aprovadores por defeito: PMO em todos; Sponsor em Gate 1 e Gate 2 (D9). Configurável por fase.
- Aprovar avança a fase, regista data real de fim da fase e de início da seguinte.
- "Aprovado com condições" avança e cria ações com as condições.
- Cada decisão fica no histórico com autor, data e comentário. Não é editável.

## 4. Artefactos obrigatórios por fase (configuração inicial)

| Fase | Obrigatório (bloqueia gate) | Opcional |
|------|-----------------------------|----------|
| START | Project Charter completo; ≥1 stakeholder; equipa com Gestor, Owner e Sponsor; RACI válida; DRN com âmbito e ≥1 requisito; ≥1 benefício; viabilidade (ROI) | Sessões de levantamento; impactos |
| PLAN | WBS com ≥1 tarefa; baseline guardada; orçamento aprovado; plano de comunicação | Procurement; kick-off; meeting plan |
| EXECUTE | ≥1 PDS; sem change requests pendentes; riscos revistos | Testes de aceitação |
| DELIVER | Deliverables aceites; plano de formação | Hypercare |
| FINISH | Sign-off do Owner; retrospetiva; ≥1 lição aprendida; handover | Comunicação de fecho |

## 5. Fluxo de intake

```mermaid
sequenceDiagram
    actor R as Requerente
    actor PMO
    participant App
    R->>App: Submete pedido (problema, objetivo, área, urgência)
    App->>PMO: Notificação "pedido novo"
    PMO->>App: Triagem (aceitar, rejeitar, pedir info)
    alt aceite
      App->>App: Cria projeto em Rascunho com código PRJ.NNNN
      App->>App: Copia problema e objetivo para AS IS / TO BE
    end
```

## 6. Fluxo do PDS

1. O Gestor cria o PDS (data, período).
2. A plataforma pré-preenche "O que já fizemos" com tarefas concluídas e ações fechadas no período.
3. O Gestor define RAG global e por dimensão e submete.
4. O RAG do último PDS submetido é o RAG do projeto no dashboard e no roadmap.
5. `[Pressuposto]` Periodicidade por defeito quinzenal; o PDS conta como "em atraso" quando passa a periodicidade sem novo PDS.

## 7. Change request

```mermaid
flowchart LR
    A[Registado] --> B[Em análise: impacto âmbito/tempo/custo]
    B --> C{Decisão}
    C -->|Aprovado| D[Aprovado: atualizar plano; nova baseline opcional]
    C -->|Rejeitado| E[Rejeitado]
```

## 8. Roadmap do portfolio (vista do Head of PMO)

- Eixo horizontal: tempo (mês/trimestre), com linha vertical "hoje".
- Uma linha por projeto, agrupada por portfolio e programa.
- Cada barra divide-se em 5 segmentos, um por fase, com a cor da fase. Segmentos de fases concluídas usam datas reais; a fase atual e as seguintes usam datas previstas (tracejado).
- Cores por defeito: START azul, PLAN roxo, EXECUTE laranja, DELIVER verde-azulado, FINISH cinzento. O RAG aparece como um ponto ao lado do nome, para não competir com a cor das fases.
- Passar o rato mostra fase, datas e RAG; clicar abre o projeto.
- Dependências (C9) como setas entre barras.
