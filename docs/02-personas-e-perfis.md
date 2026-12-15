# 02 · Personas e perfis

> Estado: **rascunho para validação** · Versão 0.1 · 2026-12-15
> Depende de: `01-visao-e-ambito.md` (v0.2)

## 1. Princípios

- Login com utilizador e palavra-passe desde o MVP (decisão D2).
- Até 30 utilizadores. Com esta escala, um modelo de permissões simples chega e é mais fácil de manter por uma pessoa.
- **Dois níveis de papel** (recomendação):
  1. **Papel global**, atribuído ao utilizador (ex.: PMO, Leitor).
  2. **Papel no projeto**, atribuído por projeto (ex.: a Ana é Gestora de Projeto do PRJ.0132 e Membro de equipa do PRJ.0140).
  A permissão efetiva é a mais alta das duas. Isto evita criar um perfil "Gestor de Projeto" que veria todos os projetos.
- `[Pressuposto]` Todos os utilizadores autenticados podem **ver** todos os projetos não confidenciais. Com 30 pessoas na mesma organização, esconder projetos por defeito cria mais atrito do que protege. A confidencialidade aplica-se a campos (orçamento) e a projetos marcados como confidenciais.

## 2. Personas

### P1 · Head of PMO

- **Objetivo:** ver o portfolio inteiro num relance e garantir que a metodologia é cumprida.
- **Tarefas típicas:** consultar o roadmap com barras coloridas por fase; ver estados RAG e riscos principais; aprovar ou rejeitar gates; fazer triagem de pedidos; preparar o Steering Committee.
- **Dor atual `[Pressuposto]`:** montar a visão de portfolio à mão a partir de documentos e e-mails.
- **O que considera sucesso:** abrir a plataforma antes do Steering e ter o quadro atualizado sem pedir nada a ninguém.

### P2 · Gestor de Projeto

- **Objetivo:** conduzir o projeto pelas fases com o mínimo de burocracia.
- **Tarefas típicas:** criar o projeto, preencher artefactos, manter RACI e stakeholders, submeter PDS, registar riscos, issues, decisões e ações, pedir aprovação de gate.
- **Dor atual `[Pressuposto]`:** repetir a mesma informação em vários documentos e reportes.
- **Sucesso:** o PDS sai em minutos porque a informação já está na plataforma.

### P3 · Owner de negócio

- **Objetivo:** garantir que o projeto resolve o problema do negócio.
- **Tarefas típicas:** preencher o Project Charter (AS IS, TO BE, BIG PICTURE), validar requisitos, dar sign-off no fecho.
- **Uso:** pontual, nas fases START e FINISH. A interface tem de ser simples para quem entra pouco.

### P4 · Sponsor / Steering Committee

- **Objetivo:** decidir com informação fiável.
- **Tarefas típicas:** consultar o estado dos projetos que patrocina, aprovar gates, ler PDS.
- **Uso:** só leitura e aprovação. Não deve precisar de formação.

### P5 · Membro de equipa

- **Objetivo:** saber o que tem de fazer e até quando.
- **Tarefas típicas:** ver e atualizar as ações que lhe estão atribuídas.

### P6 · Responsável de equipa (R3)

- **Objetivo:** proteger a capacidade da equipa face a projetos e BAU.
- **Tarefas típicas:** confirmar alocações e reservas de janelas críticas. Só relevante quando entrar a gestão de capacidade.

## 3. Perfis de acesso

### 3.1 Papéis globais

| Papel global | Descrição | Release |
|--------------|-----------|---------|
| Administrador | Gere utilizadores, palavras-passe, configuração e templates | MVP |
| PMO | Vê e edita todos os projetos, aprova gates, gere portfolios e programas | MVP |
| Utilizador | Papel base: vê projetos não confidenciais, atua conforme o papel no projeto | MVP |
| Leitor | Só leitura, sem qualquer edição | MVP |
| Responsável de equipa | Gere recursos e confirma alocações da sua equipa | R3 |

`[Pressuposto]` O Head of PMO tem papel PMO e, se for também quem administra a plataforma, papel Administrador.

### 3.2 Papéis no projeto

| Papel no projeto | Descrição | Release |
|------------------|-----------|---------|
| Gestor de Projeto | Edita tudo no projeto e pede aprovação de gates | MVP |
| Owner de negócio | Edita o Project Charter, dá sign-off | MVP |
| Sponsor | Lê tudo, incluindo orçamento; aprova gates | MVP |
| Membro de equipa | Lê o projeto, atualiza as suas ações | MVP |

Os papéis no projeto são distintos dos stakeholders e da RACI: um stakeholder pode não ter conta na plataforma. Quando tiver, liga-se ao utilizador.

## 4. Matriz de permissões (MVP)

Legenda: **E** editar · **L** ler · **A** aprovar · **—** sem acesso

| Funcionalidade | Admin | PMO | Gestor Proj. | Owner | Sponsor | Membro | Leitor |
|----------------|:-----:|:---:|:------------:|:-----:|:-------:|:------:|:------:|
| Gerir utilizadores | E | — | — | — | — | — | — |
| Configurar fases, checklists e templates | E | E | — | — | — | — | — |
| Criar portfolio / programa | E | E | — | — | — | — | — |
| Criar projeto | E | E | E `[1]` | — | — | — | — |
| Dados gerais do projeto | E | E | E | L | L | L | L |
| Project Charter | E | E | E | E | L | L | L |
| Stakeholders e RACI | E | E | E | L | L | L | L |
| PDS | E | E | E | L | L | L | L |
| Riscos, issues, decisões | E | E | E | L | L | L | L |
| Ações | E | E | E | L | L | E `[2]` | L |
| Pedir aprovação de gate | — | E | E | — | — | — | — |
| Aprovar gate | — | A | — | — | A `[3]` | — | — |
| Orçamento (R2) | E | E | E | — | L | — | — |
| Dashboard e roadmap de portfolio | L | L | L | L | L | L | L |
| Histórico / auditoria | L | L | L (projeto) | — | — | — | — |

Notas:

- `[1]` `[Decisão em aberto]` O Gestor de Projeto pode criar projetos diretamente ou só via pedido (intake) aprovado pelo PMO? Recomendo: no MVP, só PMO cria projetos; intake entra na R2.
- `[2]` Só as ações atribuídas ao próprio.
- `[3]` `[Decisão em aberto]` Quem aprova cada gate. Recomendo começar com "PMO aprova sempre, Sponsor aprova os gates START e PLAN", configurável na R2.
- Projetos marcados como confidenciais: só PMO, Admin e quem tem papel no projeto os veem, incluindo no roadmap.

## 5. Gestão de contas

- O Administrador cria as contas. Não há registo aberto.
- O utilizador define a palavra-passe no primeiro acesso e pode alterá-la.
- Recuperação de palavra-passe: no MVP, o Administrador gera uma palavra-passe temporária `[Pressuposto]`, porque não há integração de e-mail. Envio de e-mail de recuperação entra quando houver serviço de e-mail.
- Desativar um utilizador mantém o histórico (quem aprovou, quem alterou).

## 6. Decisões em aberto

| # | Decisão | Recomendação |
|---|---------|--------------|
| D6 | Modelo de dois níveis (global + projeto) | Adotar |
| D7 | Visibilidade por defeito: todos veem projetos não confidenciais | Adotar |
| D8 | Quem cria projetos no MVP | Só PMO e Admin |
| D9 | Quem aprova cada gate | PMO sempre; Sponsor em START e PLAN |
| D10 | Recuperação de palavra-passe sem e-mail | Reset pelo Administrador |
