# 07 · Arquitetura

> Estado: **v0.1** · 2026-12-15

## 1. Restrições que pesam na escolha (factos)
- Construída e mantida só pelo Rui com o Claude Code.
- Até 30 utilizadores, sem integrações, login com utilizador e palavra-passe.
- Artefactos preenchidos na aplicação (sem geração de Word/PowerPoint).
- Prazo: construir tudo de seguida.

## 2. Alternativas

### Alternativa A · Next.js + PostgreSQL gerido (recomendada)
- **Aplicação:** Next.js (App Router) com TypeScript; Server Components e Server Actions; UI com Tailwind CSS e componentes shadcn/ui.
- **Dados:** PostgreSQL gerido na UE (ex.: Supabase ou Neon), acesso com Drizzle ORM e migrações versionadas.
- **Autenticação:** própria, com utilizador e palavra-passe (hash Argon2id/bcrypt) e sessão em cookie; tabela de utilizadores na mesma base de dados. Não usa o Auth do Supabase para não acoplar o login a um fornecedor e permitir logins que não são e-mails.
- **Alojamento:** Vercel (região UE) para a aplicação.
- **Gráficos:** roadmap e heatmap desenhados em SVG/HTML próprio (o roadmap por fases é uma visualização específica; uma biblioteca de Gantt genérica dificulta os segmentos por fase).
- **Prós:** uma só linguagem; sem servidores para gerir; cópias de segurança do Postgres geridas; ecossistema que o Claude Code conhece bem; URL pronto para partilhar.
- **Contras:** dados num fornecedor cloud (validar com o DPO); custos mensais `[a confirmar]` se sair dos planos gratuitos; dependência de dois fornecedores.

### Alternativa B · Aplicação única em servidor próprio com SQLite
- Node.js (Next.js ou Remix) com SQLite num único servidor (VM ou PC interno), com Caddy para HTTPS.
- **Prós:** tudo num sítio; custo previsível; dados ficam onde decidires.
- **Contras:** tens de gerir o servidor, as atualizações, o HTTPS e as cópias de segurança; acesso fora da rede interna exige configuração extra.

### Porque não outras opções
- **Power Apps / SharePoint:** rápido para formulários, mas o roadmap por fases, o heatmap e os cenários ficam muito limitados, e prende a solução ao licenciamento M365.
- **Backend separado (ex.: .NET ou Java):** duas bases de código para uma pessoa manter; sem ganho com 30 utilizadores.

## 3. Recomendação
**Alternativa A.** É a que permite construir mais depressa com menos operação, e é a que melhor serve "tudo hoje". Se o DPO não aceitar cloud fora da organização, o mesmo código corre na Alternativa B trocando a ligação a Postgres por um Postgres interno.

## 4. Visão lógica

```mermaid
flowchart TB
    U[Browser] -->|HTTPS| N[Next.js na Vercel<br/>UI + Server Actions + API]
    N -->|Drizzle| DB[(PostgreSQL UE)]
    N --> F[(Armazenamento de ficheiros<br/>Blob/Storage UE)]
```

Módulos no código (pastas por domínio): `auth`, `portfolio`, `projeto`, `ciclo-vida`, `artefactos`, `execucao`, `financas`, `beneficios`, `capacidade`, `relatorios`, `admin`, `auditoria`.

## 5. Autenticação e autorização
- Login → verificação do hash → sessão assinada em cookie.
- Middleware exige sessão em todas as rotas exceto `/login`.
- Função única `podeFazer(utilizador, ação, projeto?)` usada em todas as Server Actions; implementa a matriz do `02`.
- Primeiro utilizador Administrador criado por script de seed.

## 6. Relatórios e exportação
- Dashboards e roadmap calculados por consultas SQL agregadas (volume pequeno, sem data warehouse).
- Relatório de Steering e kick-off como páginas com CSS de impressão (PDF via "Imprimir").
- Exportação de listas para CSV/XLSX no servidor.

## 7. Integrações
Nenhuma nesta fase (decisão do Rui). O desenho deixa preparado: e-mail (para recuperação de palavra-passe e notificações) e SSO Entra ID como fornecedor adicional de login.

## 8. Ambientes
- **Local:** desenvolvimento com Postgres local ou base de dados de teste.
- **Produção:** Vercel + Postgres UE. `[Decisão em aberto]` contas e plano a usar.
