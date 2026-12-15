# 10 · Riscos e decisões

> Estado: **v0.1** · 2026-12-15

## 1. Riscos do projeto de construção

| # | Risco | Prob. | Impacto | Mitigação |
|---|-------|:-----:|:-------:|-----------|
| R1 | Âmbito "tudo hoje" leva a muitos módulos a meio e nenhum fiável | Alta | Alto | Construir por vagas (`08`); cada vaga fechada e testada antes da seguinte |
| R2 | Uma só pessoa constrói e mantém (ponto único de falha) | Alta | Alto | Código em Git, `CLAUDE.md` atualizado, stack mainstream, testes das regras críticas |
| R3 | Dados pessoais (rates, férias, horas) sem validação do DPO | Média | Alto | Não carregar dados reais de capacidade antes do parecer do DPO; alojamento UE |
| R4 | Login próprio com falhas de segurança | Média | Alto | Bibliotecas de hash e sessão testadas; autorização no servidor; revisão de segurança antes de abrir a mais pessoas |
| R5 | Baixa adesão: gestores continuam em documentos | Média | Alto | Começar por um piloto com o PMO; PDS rápido e pré-preenchido; dashboard como fonte única do Steering |
| R6 | Metodologia muda e a configuração não acompanha | Média | Médio | Checklists e aprovadores configuráveis; fases fixas por agora |
| R7 | Custos de cloud não previstos | Baixa | Médio | Confirmar planos antes de produção; tudo portável para servidor próprio (Alternativa B) |
| R8 | Sem integrações, dados de custo real e férias são introduzidos à mão e ficam desatualizados | Alta | Médio | Importação por CSV na V3/V4; integrações numa fase posterior |

## 2. Registo de decisões (ADR curtas)

**ADR-001 · Construir plataforma própria** · Aceite
Contexto: ferramentas de mercado avaliadas. Decisão: construir. Consequência: o Rui assume manutenção e evolução (R2).

**ADR-002 · Sem MVP, tudo em âmbito por vagas** · Aceite
Decisão do Rui. Consequência: ordem de construção V0 a V5; corte pelo fim se faltar tempo.

**ADR-003 · Login com utilizador e palavra-passe** · Aceite
SSO Entra ID adiado. Autenticação própria, hash forte, sessão em cookie.

**ADR-004 · Sem integrações nesta fase** · Aceite
Sem M365, Jira, ERP nem e-mail. Notificações apenas dentro da aplicação.

**ADR-005 · Artefactos preenchidos na aplicação** · Aceite
Sem geração de Word/PowerPoint; páginas imprimíveis para PDF.

**ADR-006 · Stack Next.js + TypeScript + PostgreSQL (Drizzle)** · Proposta
Ver `07`. Alternativa: servidor próprio com SQLite/Postgres.

**ADR-007 · Alojamento Vercel + Postgres gerido na UE** · Proposta, a confirmar com o DPO

**ADR-008 · Roadmap e heatmap com visualização própria** · Proposta
As bibliotecas de Gantt genéricas não fazem bem segmentos por fase.

**ADR-009 · Papéis em dois níveis (global + projeto)** · Proposta (D6)

## 3. Decisões em aberto

| # | Decisão | Recomendação | Origem |
|---|---------|--------------|--------|
| D1 | Uso interno de uma organização | Interno | 01 |
| D3 | Orçamento visível a quem | Admin, PMO, Gestor, Sponsor | 01/02 |
| D5 | EN: quando | V5 | 01 |
| D6–D10 | Modelo de papéis, visibilidade, quem cria projetos, aprovadores, reset de palavra-passe | Ver `02` | 02 |
| D11 | Nomes dos gates de EXECUTE, DELIVER e FINISH | Ver `04` | 04 |
| D12 | Periodicidade do PDS | Quinzenal | 04 |
| D13 | Alojamento e contas (Vercel e Supabase/Neon, ou servidor próprio) | Vercel + Postgres UE | 07 |
| D14 | Parecer do DPO sobre dados de capacidade e timesheets | Pedir antes de V4 | 06 |
