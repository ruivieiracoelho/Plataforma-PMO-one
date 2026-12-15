# 05 · Modelo de domínio

> Estado: **v0.1** · 2026-12-15
> Convenções: todas as entidades têm `id` (UUID), `criado_em`, `criado_por`, `atualizado_em`, `atualizado_por`. Não repetidos abaixo.

## 1. Diagrama ER (núcleo)

```mermaid
erDiagram
    PORTFOLIO ||--o{ PROGRAMA : contem
    PORTFOLIO ||--o{ PROJETO : contem
    PROGRAMA ||--o{ PROJETO : agrupa
    OBJETIVO_ESTRATEGICO }o--o{ PROJETO : alinha
    PEDIDO_INTAKE |o--o| PROJETO : origina
    PROJETO ||--|{ FASE : tem
    FASE ||--|| GATE : termina_em
    GATE ||--o{ DECISAO_GATE : regista
    FASE ||--o{ ITEM_CHECKLIST : exige
    PROJETO ||--o| CHARTER : tem
    PROJETO ||--o{ STAKEHOLDER : tem
    PROJETO ||--o{ MEMBRO_PROJETO : tem
    UTILIZADOR ||--o{ MEMBRO_PROJETO : participa
    PROJETO ||--o{ ATIVIDADE_RACI : tem
    ATIVIDADE_RACI ||--o{ ATRIBUICAO_RACI : tem
    STAKEHOLDER ||--o{ ATRIBUICAO_RACI : recebe
    PROJETO ||--o| DRN : tem
    DRN ||--o{ REQUISITO : lista
    PROJETO ||--o{ BENEFICIO : preve
    BENEFICIO ||--o{ MEDICAO_BENEFICIO : mede
    PROJETO ||--o{ TAREFA : decompoe
    TAREFA ||--o{ TAREFA : subtarefa
    PROJETO ||--o{ BASELINE : guarda
    PROJETO ||--o{ PDS : reporta
    PROJETO ||--o{ RISCO : tem
    PROJETO ||--o{ ISSUE : tem
    PROJETO ||--o{ DECISAO : tem
    PROJETO ||--o{ ACAO : tem
    PROJETO ||--o{ CHANGE_REQUEST : tem
    PROJETO ||--o{ LINHA_CUSTO : tem
    PROJETO ||--o{ DOCUMENTO : tem
    PROJETO ||--o{ LICAO_APRENDIDA : gera
    PROJETO ||--o{ DEPENDENCIA : origem
    PROJETO ||--o{ PONTUACAO : pontuado
    CRITERIO_SCORING ||--o{ PONTUACAO : define
    RECURSO }o--o{ COMPETENCIA : tem
    RECURSO ||--o{ DISPONIBILIDADE : tem
    RECURSO ||--o{ ALOCACAO : alocado
    PROJETO ||--o{ ALOCACAO : procura
    RECURSO ||--o{ TIMESHEET : regista
    PROJETO ||--o{ TIMESHEET : recebe
    EQUIPA ||--o{ RECURSO : agrupa
    CENARIO ||--o{ CENARIO_ITEM : altera
```

## 2. Entidades e atributos principais

### Estrutura de portfolio
- **Portfolio**: nome, descrição, responsável.
- **Programa**: portfolio_id, nome, descrição, gestor.
- **ObjetivoEstratégico**: nome, descrição, período, peso.
- **PedidoIntake**: título, problema, objetivo, área, urgência, requerente, estado (Submetido, Em triagem, Aceite, Rejeitado), projeto_id.

### Projeto e ciclo de vida
- **Projeto**: código (`PRJ.NNNN`, único), nome, descrição, portfolio_id, programa_id, metodologia (Waterfall, Scrum, Kanban), estado (Rascunho, Ativo, Suspenso, Cancelado, Encerrado), fase_atual, confidencial (bool), data_inicio_prevista, data_fim_prevista, rag_atual.
- **Fase**: projeto_id, tipo (START…FINISH), ordem, inicio_previsto, fim_previsto, inicio_real, fim_real.
- **Gate**: fase_id, estado (Não iniciado, Pendente, Aprovado, Aprovado com condições, Rejeitado), pedido_em, pedido_por.
- **DecisãoGate**: gate_id, aprovador, decisão, comentário, data. Imutável.
- **ItemChecklist**: fase_id, descrição, obrigatório, verificação (automática/manual), completo, completado_por.
- **ModeloChecklist**: configuração do PMO por tipo de fase (copiado para o projeto na criação).

### START
- **Charter**: as_is, to_be, big_picture_obstaculos, big_picture_riscos, big_picture_beneficios.
- **Stakeholder**: nome, organização, tipo (sponsor, cliente, utilizador final, fornecedor, regulador, área interna…), poder (1–5), interesse (1–5), utilizador_id opcional.
- **MembroProjeto**: projeto_id, utilizador_id, papel (Gestor, Owner, Sponsor, Membro, Steering).
- **AtividadeRACI**: projeto_id, descrição (atividade ou entregável).
- **AtribuiçãoRACI**: atividade_id, stakeholder_id, letra (R, A, C, I). Regra: exatamente um A por atividade.
- **DRN**: visão_global, inclusões, pressupostos, pré-requisitos, condicionantes, exclusões.
- **Requisito**: código, descrição, tipo, prioridade (Mandatório/Nice-to-have), origem, estado.
- **Benefício**: tipo (financeiro, eficiência, risco, satisfação, regulatório…), natureza (qualitativo/quantitativo), descrição, lógica_cálculo, valor_previsto, unidade, responsável, data_prevista_realização.
- **MediçãoBenefício**: beneficio_id, data, valor_real, nota.

### PLAN e EXECUTE
- **Tarefa (WBS)**: projeto_id, pai_id, código WBS, nome, responsável, início, fim, esforço_h, progresso_%, estado, é_marco.
- **Baseline**: projeto_id, nome, data, snapshot (JSON das tarefas, datas de fase e custos).
- **LinhaCusto**: projeto_id, categoria (interno, fornecedor, outro), natureza (CAPEX/OPEX), descrição, fornecedor, horas, rate, valor_orçado, valor_real, valor_previsão, período.
- **PlanoComunicação**: destinatário, conteúdo, frequência, canal, responsável, nível_detalhe.
- **PDS**: projeto_id, data, porquê, quem, como, feito, próximos_passos, rag_global, rag_âmbito, rag_prazo, rag_custo, submetido.
- **Risco**: descrição, probabilidade (1–5), impacto (1–5), severidade (calculada), mitigação, responsável, estado.
- **Issue**, **Decisão**, **Ação**: descrição, responsável, data_limite, estado.
- **ChangeRequest**: descrição, impacto_âmbito, impacto_dias, impacto_custo, estado, decidido_por.
- **Procurement** (Fornecedor, RFP, RequisitoRFP, Proposta, RespostaRequisito): ver `03` A4.9.

### DELIVER e FINISH
- **Deliverable**: nome, aceite, aceite_por, data.
- **SessãoFormação**, **Incidência (hypercare)**, **ItemHandover**.
- **LiçãoAprendida**: projeto_id, categoria, o_que_correu, recomendação, etiquetas. Pesquisável em texto.

### PPM
- **CritérioScoring**: nome, peso, escala, ativo.
- **Pontuação**: projeto_id, critério_id, valor. Score = Σ(valor × peso).
- **Dependência**: projeto_origem, projeto_destino, tipo (fim-início…), descrição.
- **Cenário**: nome, descrição. **CenárioItem**: projeto_id, ação (incluir, adiar N meses, cancelar).

### Capacidade
- **Equipa**: nome, responsável.
- **Recurso**: nome, interno/externo, equipa_id, utilizador_id opcional, rate, horas_semana, pct_projetos, ativo.
- **Competência**: nome. **RecursoCompetência**: nível.
- **Disponibilidade**: recurso_id, tipo (férias, ausência, feriado, BAU), início, fim, horas.
- **Alocação**: projeto_id, fase, perfil_genérico OU recurso_id, competência_id, período (mês/semana), horas, estado (planeada, confirmada), janela_crítica (bool).
- **Timesheet**: recurso_id, projeto_id, data, horas.

### Transversal
- **Utilizador**: nome, utilizador (login), hash_palavra_passe, papel_global, ativo, deve_mudar_palavra_passe.
- **Documento**: projeto_id, fase, tipo (DRN, CHR, RFP…), nome_sugerido, ficheiro, versão.
- **Notificação**: utilizador_id, tipo, mensagem, ligação, lida.
- **RegistoAuditoria**: entidade, entidade_id, ação, antes, depois, utilizador, data.

## 3. Regras de domínio
1. `PRJ.NNNN`: sequência global de 4 dígitos com zeros à esquerda, atribuída na criação, nunca reutilizada.
2. RACI: cada atividade tem exatamente um A; pelo menos um R `[Pressuposto]`.
3. A fase atual só muda através de decisão de gate.
4. Severidade de risco = probabilidade × impacto; RAG do projeto = RAG do último PDS submetido.
5. ROI = (benefícios quantitativos previstos − custo total) / custo total, no horizonte definido no projeto.
6. Desvio de prazo = fim previsto atual − fim da baseline ativa (dias). Desvio de custo = previsão − orçamento da baseline.
7. Capacidade líquida por recurso e período = horas_semana × pct_projetos − ausências − BAU.
