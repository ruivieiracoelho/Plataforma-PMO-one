# 01 · Visão e âmbito

> Estado: **rascunho para validação** · Versão 0.2 · 2026-12-15
> Convenções: `[Pressuposto]` marca algo que não foi dito explicitamente. `[Decisão em aberto]` marca algo que precisa de resposta antes de fechar o plano.

## 1. Resumo

Plataforma web própria para o PMO gerir projetos segundo a metodologia interna (5 fases com gates), ver o portfolio de forma consolidada e, numa fase posterior, planear capacidade. É construída e mantida pelo Rui com o Claude Code, para até 30 utilizadores, sem integrações externas na primeira versão. Os artefactos (Project Charter, DRN, PDS, etc.) são preenchidos diretamente na aplicação.

## 2. Problema

Factos (das respostas iniciais):

- Hoje não existe ferramenta de suporte à metodologia do PMO.
- Já foram avaliadas ferramentas de mercado e a opção é ter uma plataforma própria.

Consequências prováveis `[Pressuposto]`:

- A informação de cada projeto (charter, stakeholders, riscos, pontos de situação) está dispersa em documentos e e-mails, sem estrutura comum.
- Não há uma visão única do portfolio (fase, estado RAG, desvios, riscos principais) para o PMO e para o Steering Committee.
- A aplicação da metodologia (artefactos obrigatórios por fase, aprovação em gates, nomenclatura `PRJ.NNNN`) depende da disciplina de cada gestor de projeto.
- Não há dados históricos (planeado vs real, lições aprendidas) para melhorar estimativas.

## 3. Objetivos

| # | Objetivo | Release alvo |
|---|----------|--------------|
| O1 | Ter um registo único de todos os projetos, com código `PRJ.NNNN` gerado pela plataforma | MVP |
| O2 | Guiar cada projeto pelas 5 fases (START, PLAN, EXECUTE, DELIVER, FINISH) com gate de aprovação e checklist de artefactos | MVP |
| O3 | Preencher os artefactos principais na aplicação, em vez de documentos soltos | MVP (núcleo), R2+ (restantes) |
| O4 | Dar ao PMO e ao Steering Committee uma visão de portfolio com estado RAG, fase, riscos principais e roadmap com barras coloridas por fase | MVP |
| O5 | Priorizar o portfolio com critérios ponderados e alinhamento estratégico | R2 |
| O6 | Planear capacidade (procura vs disponibilidade) e refletir essa restrição na priorização | R3 |
| O7 | Medir benefícios previstos vs reais e reutilizar lições aprendidas | R2 / R3 |

As releases são indicativas e são fechadas no `08-roadmap.md`.

## 4. Utilizadores-alvo

Até 30 utilizadores no primeiro ano (facto). Perfis previstos, detalhados no `02-personas-e-perfis.md`:

- **PMO**: configura a metodologia, faz triagem de pedidos, aprova gates, consolida o portfolio.
- **Gestor de Projeto**: cria e atualiza o projeto, artefactos, PDS, riscos e ações.
- **Sponsor / Steering Committee**: consulta o estado e decide nos gates.
- **Owner de negócio**: preenche o Project Charter e faz o sign-off final.
- **Membro de equipa / Responsável de equipa**: consulta e atualiza as ações atribuídas (capacidade só em R3).

## 5. Métricas de sucesso

Os valores-alvo ficam por definir pelo Rui. Não proponho números porque não há base atual para os medir.

| Métrica | Como se mede | Alvo |
|---------|--------------|------|
| Cobertura do portfolio | % de projetos ativos registados na plataforma | `[a definir]` |
| Cumprimento da metodologia | % de gates aprovados com checklist completa | `[a definir]` |
| Regularidade dos PDS | % de PDS submetidos dentro do prazo | `[a definir]` |
| Uso | Utilizadores ativos por semana | `[a definir]` |
| Tempo de preparação do Steering | Tempo para montar o relatório de portfolio, antes vs depois | `[a definir]` |

## 6. Âmbito do MVP (proposta)

A ideia é provar a metodologia na ferramenta com o mínimo que já dá valor ao PMO:

1. Hierarquia Portfolio > Programa > Projeto, com código `PRJ.NNNN` automático.
2. Ciclo de vida de 5 fases com gate no fim de cada uma, checklist de artefactos obrigatórios e histórico de decisões.
3. Fase START: Project Charter (AS IS, TO BE, BIG PICTURE), registo de stakeholders e matriz RACI com a regra de um único Accountable.
4. Fase EXECUTE: PDS com estrutura fixa (Porquê, Quem, Como, O que já fizemos, Próximos passos) e estado RAG; registo de riscos, issues, decisões e ações com responsável e data.
5. Dashboard de portfolio: lista de projetos com fase, RAG, gestor, próximos gates e riscos principais.
6. Roadmap do portfolio (pedido do Head of PMO): uma barra horizontal por projeto ao longo do tempo, dividida em segmentos coloridos por fase (START, PLAN, EXECUTE, DELIVER, FINISH), com filtros por portfolio e programa.
7. Login com utilizador e palavra-passe, para identificar quem cria, altera e aprova.

O detalhe, com MoSCoW, fica no `03-requisitos-funcionais.md`.

## 7. Fora de âmbito do MVP

- SSO (Entra ID) e permissões finas por campo; o MVP tem login com utilizador e palavra-passe e perfis simples.
- Qualquer integração: SSO, Microsoft 365, Teams, Outlook, SharePoint, Jira, Azure DevOps, ERP, RH.
- Gestão de capacidade, alocações e timesheets.
- Procurement (RFP, comparativo de propostas).
- Gestão financeira detalhada (CAPEX/OPEX, previsão) e cenários what-if.
- Geração de Word, PowerPoint ou PDF a partir de templates (os artefactos vivem na aplicação).
- Multi-idioma: o MVP é só em português `[Pressuposto]`.
- Uso por várias organizações (multi-tenant).

## 8. Pressupostos

- `[Pressuposto]` A plataforma é para uso interno de uma única organização. A resposta à pergunta 1 foi "Sim" a uma pergunta com duas opções, por isso assumi a leitura mais provável. Confirmar.
- `[Pressuposto]` Na pergunta 9, "Sim" significa que há DPO ou comissão de trabalhadores a envolver e que o registo de horas é aceite. Confirmar.
- `[Pressuposto]` Um único ambiente, sem requisitos formais de disponibilidade no MVP.
- `[Pressuposto]` "Prazo: hoje" refere-se a fechar o planeamento hoje, não a ter o MVP em produção hoje.

## 9. Alertas e onde discordo

### 9.1 Autenticação (resolvido)

Decidido: login com utilizador e palavra-passe desde o MVP. Palavras-passe guardadas com hash forte, nunca em texto. SSO com Entra ID fica para uma release posterior. Detalhe no `06-requisitos-nao-funcionais.md`.

### 9.2 Prazo

Fechar os 10 documentos de planeamento hoje é exequível. Ter um MVP funcional e útil hoje não é realista com este âmbito. Proponho que o roadmap defina o MVP por critério de saída e não por data.

### 9.3 Construir em vez de comprar

A decisão está tomada e respeito-a. O risco principal é a manutenção: uma pessoa a construir e a manter a plataforma é um ponto único de falha. Por isso o MVP tem de ser pequeno e a stack simples (tratado no `07-arquitetura.md`).

## 10. Decisões em aberto

| # | Decisão | Recomendação |
|---|---------|--------------|
| D1 | Uso interno de uma organização ou multi-organização? | Interno, uma organização |
| D2 | ~~Autenticação no MVP~~ | **Decidido:** utilizador e palavra-passe |
| D3 | O MVP inclui orçamento e custos, ou só a partir da R2? | R2, depois da autenticação |
| D4 | Data-alvo para um piloto do MVP e com quantos projetos? | A definir pelo Rui |
| D5 | PT apenas no MVP, EN mais tarde? | PT no MVP, preparar textos para tradução |
