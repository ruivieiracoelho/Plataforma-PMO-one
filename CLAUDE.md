# Plataforma PMO, PPM e Capacidade

Plataforma web própria para o PMO gerir projetos segundo a metodologia interna (5 fases com gates), o portfolio e a capacidade. Construída e mantida pelo Rui com o Claude Code. Até 30 utilizadores, uso interno.

## Idioma e escrita
- Responder e escrever sempre em português de Portugal ("utilizador", "ficheiro", "equipa").
- Interface em PT-PT; todos os textos num ficheiro de traduções (EN mais tarde).
- Marcar suposições com `[Pressuposto]`. Não inventar números.

## Decisões fechadas
- Sem MVP: tudo em âmbito, construído por vagas V0 a V5 (`docs/08-roadmap.md`). Fechar e testar uma vaga antes da seguinte.
- Login com utilizador e palavra-passe (sem SSO). Autorização sempre no servidor.
- Sem integrações (M365, Jira, ERP, e-mail).
- Artefactos preenchidos na aplicação; PDF via páginas imprimíveis.

## Stack (proposta, `docs/07-arquitetura.md`)
Next.js (App Router) + TypeScript, Tailwind + shadcn/ui, PostgreSQL com Drizzle ORM e migrações, alojamento Vercel + Postgres na UE.

## Regras de domínio críticas
- Código de projeto `PRJ.NNNN` sequencial, único, imutável.
- E-mail: `[PRJ.0132 - Nome] Assunto`; documentos: `PRJ.0132.Nome.TIPO.ext`.
- Fases START, PLAN, EXECUTE, DELIVER, FINISH; a fase só muda por decisão de gate; decisões imutáveis.
- RACI: exatamente um Accountable por atividade.
- RAG do projeto = RAG do último PDS submetido.
- Roadmap do portfolio: uma barra por projeto com segmentos coloridos por fase.
- Ver regras completas em `docs/05-modelo-de-dominio.md` §3.

## Documentos
1. [Visão e âmbito](docs/01-visao-e-ambito.md)
2. [Personas e perfis](docs/02-personas-e-perfis.md)
3. [Requisitos funcionais](docs/03-requisitos-funcionais.md)
4. [Fluxos e gates](docs/04-fluxos-e-gates.md)
5. [Modelo de domínio](docs/05-modelo-de-dominio.md)
6. [Requisitos não funcionais](docs/06-requisitos-nao-funcionais.md)
7. [Arquitetura](docs/07-arquitetura.md)
8. [Roadmap](docs/08-roadmap.md)
9. [Backlog](docs/09-backlog.md)
10. [Riscos e decisões](docs/10-riscos-e-decisoes.md)
11. [Versão 3: estrutura e automação](docs/11-versao-3.md)

## Convenções de código
- Pastas por domínio: `auth`, `portfolio`, `projeto`, `ciclo-vida`, `artefactos`, `execucao`, `financas`, `beneficios`, `capacidade`, `relatorios`, `admin`, `auditoria`.
- Toda a escrita passa por uma Server Action que chama `podeFazer(...)` e regista auditoria.
- Segredos só em variáveis de ambiente.
- Testes automáticos para regras de domínio e permissões.

## Como correr
- `npm install`
- `.env.local` com `DATABASE_URL` (ver `.env.example`)
- `npm run db:migrate` e `npm run db:seed -- --exemplo`
- `npm run dev` · testes: `npm test`
- Em produção (Vercel), `npm run build` aplica migrações e cria o Administrador se não existir (`SEED_ADMIN_PASSWORD`).

@AGENTS.md

## Estado da construção (2026-12-15)
- Feito: V0 a V5 (`docs/08-roadmap.md`), com qualidade de protótipo funcional. Testes unitários em `src/lib/*.test.ts`; testes ponta a ponta foram feitos manualmente com Playwright e não estão no repositório.
- Fora: interface em inglês (E7, Could), PowerPoint (W), e-mail e integrações (W, decisão do Rui).
- Limiares assumidos `[Pressuposto]`: carga <50% sub, 50-100% ok, 100-110% alerta, >110% sobre; perfil genérico = 40 h/semana; score de RFP OOTB 3 / Configuração 2 / Customização 1 / 3rd party 1, mandatórios a dobrar.
- Produção: Vercel `plataforma-pmo-one` (fra1), Supabase. O build corre migrações e seed (só o admin; sem dados de exemplo).
- V3.1 (2026-12-16): navegação agrupada, "O meu trabalho", saúde calculada (`src/lib/saude.ts`, limiares `[Pressuposto]`), PDS e próximos passos pré-preenchidos, melancias e qualidade dos dados no dashboard. Sem migrações. Próximas vagas em `docs/11-versao-3.md` §6.
- V3.2 (2026-12-16): alertas diários automáticos (`src/lib/alertas.ts`, corridos com `after()` no layout, sem cron), limiares da saúde configuráveis (tabela `configuracoes`), RACI por fase, dependências entre tarefas no Gantt. Migração 0009. Tailoring (F8) à espera dos critérios de dimensão (D-V3-2).
- Modelos de projeto: as alocações por perfil só são criadas se o projeto novo tiver datas de início e fim (as fases herdam-nas).
