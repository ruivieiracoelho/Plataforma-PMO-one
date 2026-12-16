# 11 · Versão 3: estrutura, automação e novas funcionalidades

> Estado: **v0.1** · 2026-12-16 · proposta para validação do Rui
> Base: análise do código em produção (V0 a V5, commit `abf23ef`) e dos documentos 01 a 10.
> Convenção: `[Facto]` verificado no código, `[Pressuposto]` limiar ou regra a validar, `[Opinião]` recomendação.

## 1. Diagnóstico da versão atual

O que está bem e se mantém:
- `[Facto]` O ciclo de 5 fases com gates, decisões imutáveis e checklist já tem verificação automática para 17 itens (Charter, RACI, WBS, baseline, orçamento, sign-off, etc.). É a base certa para automatizar mais.
- `[Facto]` O modelo de dados cobre quase todo o ciclo PPM: intake, scoring, benefícios, WBS com baselines, custos CAPEX/OPEX, capacidade, timesheets, procurement e cenários.

O que custa intervenção a mais ou confunde:
1. `[Facto]` **Navegação plana.** 18 entradas na barra lateral sem agrupamento e 20 a 21 separadores lado a lado dentro do projeto, por ordem de construção e não por ordem de trabalho. Um gestor não sabe por onde começar nem o que falta.
2. `[Facto]` **O RAG é 100% manual.** O RAG do projeto é o do último PDS. A plataforma já tem os dados para calcular prazo (WBS vs baseline), custo (previsão vs orçamento), riscos e ações vencidas, mas não os usa. Resultado típico em PMOs: projetos "melancia", verdes por fora e vermelhos por dentro.
3. `[Facto]` **O PDS pede tudo de raiz.** Só "O que já fizemos" vem pré-preenchido. Próximos passos e RAG são escritos à mão de 14 em 14 dias.
4. `[Facto]` **O trabalho não vem ter com a pessoa.** "As minhas ações" só mostra ações. Gates para aprovar, change requests para decidir, PDS em atraso e timesheet estão espalhados por páginas diferentes.
5. `[Facto]` **Notificações só por evento.** Nada avisa de prazos que passam (PDS em atraso, ação vencida, fim de projeto ultrapassado) a não ser que alguém abra o dashboard.
6. `[Facto]` **Mesmo processo para todos os projetos.** Um projeto de duas semanas passa pelos mesmos artefactos que uma migração ERP. Isto empurra as equipas para preencher por obrigação.
7. `[Facto]` **Procura de capacidade introduzida duas vezes.** O esforço já existe na WBS (horas por tarefa e responsável), mas as alocações são criadas à parte.
8. `[Facto]` **Dados importados incompletos.** Os 11 projetos PRIO vieram por CSV sem WBS, baseline, orçamento ou PDS. Sem isso nenhum cálculo automático funciona, e hoje nada o torna visível.

## 2. Princípios da versão 3

1. **O sistema calcula, a pessoa confirma.** Tudo o que pode ser derivado dos dados vem pré-preenchido e editável.
2. **Gestão por exceção.** Ecrãs mostram primeiro o que está fora do normal, não listas completas.
3. **O trabalho vem ter com a pessoa.** Uma caixa única por utilizador.
4. **Proporcionalidade.** O processo ajusta-se à dimensão do projeto.
5. **Um dado, uma entrada.** Nada se introduz duas vezes.

## 3. Nova estrutura

### 3.1 Barra lateral (feito na V3.1)
| Grupo | Entradas |
|---|---|
| O meu dia | O meu trabalho, Notificações, Timesheet |
| Portfolio | Dashboard, Roadmap, Projetos, Portfolios e programas, Pedidos de projeto, Priorização, Cenários what-if (PMO) |
| Recursos | Capacidade |
| Relatórios e conhecimento | Relatório Steering, Lições aprendidas |
| Administração (PMO/Admin) | Utilizadores, Modelos, Checklists, Importar, Auditoria |

### 3.2 Projeto: 6 grupos alinhados com o ciclo (feito na V3.1)
| Grupo | Separadores | Fase |
|---|---|---|
| Resumo | Visão geral, Ciclo de vida e gates, Kick-off | todas |
| Definir | Charter, Stakeholders, Equipa, RACI, DRN e requisitos, Benefícios | START |
| Planear | WBS e plano, Recursos, Finanças, Procurement | PLAN |
| Controlar | PDS, Riscos, Issues/decisões/ações, Change requests | EXECUTE |
| Entregar e fechar | Testes/formação/hypercare, Entrega e fecho | DELIVER, FINISH |
| Documentos e histórico | Documentos e dependências, Histórico | todas |

O grupo da fase atual tem um ponto azul. Os URLs não mudam, por isso ligações antigas continuam a funcionar.

### 3.3 Layout visual (feito na V3.1, a partir de referências do Rui)
- **Dashboard executivo**: KPIs grandes, gauge do RAG declarado, resumo de estado por dimensão (global declarado e calculado, prazo, custo, âmbito, riscos, ações), projetos por objetivo estratégico, projetos por fase, orçamento vs real vs previsão por portfolio e tabela com colunas financeiras.
- **Gantt do projeto** (separador WBS e plano): fases do ciclo de vida no topo, pacotes da WBS como grupos coloridos, barras com progresso, estado (Concluída, Em curso, Por iniciar, Atrasada), marcos em losango, baseline sob a barra e linha de hoje. As setas de dependência entre tarefas ficam para depois: o modelo atual só tem dependências entre projetos.
- **RACI colorida**: A escuro, R azul, C azul claro, I cinzento, com legenda e regras. Agrupar atividades por fase exige um campo novo (V3.2).
- **Planeador de capacidade** (`/capacidade/planeador`): pessoa × dia, horas livres por dia (negativas a vermelho), barras das alocações por projeto, dia de hoje destacado, fins de semana a cinzento.

## 4. Funcionalidades novas

Legenda: **Menos intervenção** reduz trabalho manual; **Mais valor** acrescenta capacidade de gestão.

| ID | Funcionalidade | Tipo | MoSCoW | Vaga |
|---|---|---|:-:|:-:|
| F1 | **Saúde calculada do projeto**: RAG por dimensão (prazo, custo, âmbito) e global, com motivos, a partir da WBS, baseline, custos, riscos, ações, CRs e PDS | Menos intervenção | M | V3.1 ✓ |
| F2 | **PDS pré-preenchido**: RAG sugerido pelos dados e "Próximos passos" com tarefas e ações dos próximos 14 dias | Menos intervenção | M | V3.1 ✓ |
| F3 | **Próximos passos guiados** na visão geral: itens da checklist da fase em falta, com ligação direta ao separador onde se resolvem | Menos intervenção | M | V3.1 ✓ |
| F4 | **O meu trabalho**: gates e CRs para decidir, projetos que gere com saúde, ações, timesheet da semana | Menos intervenção | M | V3.1 ✓ |
| F5 | **Deteção de "melancias"** no dashboard: RAG declarado mais otimista do que o calculado | Mais valor | M | V3.1 ✓ |
| F6 | **Qualidade dos dados** do portfolio: projetos sem gestor, datas, WBS, baseline, orçamento ou PDS para a fase em que estão | Mais valor | M | V3.1 ✓ |
| F7 | **Alertas automáticos diários** (Vercel Cron) com deduplicação: PDS em atraso, gate pendente há mais de 5 dias, ação vencida, tarefa atrasada, fim ultrapassado, sobrealocação acima de 110%, risco crítico sem revisão há 30 dias | Menos intervenção | M | V3.2 |
| F8 | **Tailoring por dimensão** (Pequeno, Médio, Grande), sugerida no intake a partir de orçamento, duração e nº de equipas; a checklist de cada fase passa a depender da dimensão | Menos intervenção | S | V3.2 |
| F9 | **Limiares de saúde configuráveis** pelo PMO (hoje fixos em código) | Mais valor | S | V3.2 |
| F10 | **Procura de capacidade derivada da WBS**: esforço e responsável das tarefas geram a procura; alocações manuais ficam só para reservas e perfis genéricos | Menos intervenção | S | V3.3 |
| F11 | **Timesheet pré-preenchida** com os projetos e horas alocadas da semana; a pessoa só corrige | Menos intervenção | S | V3.3 |
| F12 | **Datas das fases derivadas da WBS** através de marcos de fim de fase | Menos intervenção | S | V3.3 |
| F13 | **Snapshots mensais do portfolio** (RAG, custos, fases) para tendências e relatório Steering gerado automaticamente | Menos intervenção | S | V3.3 |
| F14 | **EVM simplificado**: SPI e CPI por projeto e no portfolio (o SPI já é calculado na V3.1) | Mais valor | S | V3.3 |
| F15 | **Milestone trend analysis**: evolução das datas previstas dos marcos entre baselines | Mais valor | C | V3.4 |
| F16 | **Matriz valor vs risco** do portfolio (bolhas por orçamento) e funil intake → FINISH | Mais valor | C | V3.4 |
| F17 | **Pesquisa global** (Ctrl+K) por código PRJ, nome, risco, documento | Mais valor | C | V3.4 |
| F18 | **Lembretes de medição de benefícios** a 3, 6 e 12 meses após o encerramento | Menos intervenção | C | V3.4 |
| F19 | **Ficha de uma página** por projeto, imprimível, para Steering | Mais valor | C | V3.4 |

## 5. Regras de cálculo da saúde (V3.1)

Todas `[Pressuposto]`, em `src/lib/saude.ts` (`LIMIARES`), a validar pelo PMO:
- **Prazo**: vermelho se o fim da WBS passa mais de 10 dias a baseline, se SPI < 0,80 ou se a data de fim do projeto já passou com o projeto ativo. Âmbar se o desvio é de 1 a 10 dias, se SPI < 0,90 ou se há tarefas com fim ultrapassado e por concluir. Sem WBS nem fim ultrapassado: "Sem dados".
- **SPI** = progresso real / progresso planeado, ponderado pelo esforço das tarefas-folha; o planeado assume progresso linear entre início e fim de cada tarefa. Só conta a partir de 5% planeado.
- **Custo**: previsão vs orçamento aprovado (ou soma do orçado, se ainda não aprovado). Acima de 5% âmbar, acima de 10% vermelho.
- **Âmbito**: 1 a 3 change requests por decidir âmbar, 4 ou mais vermelho.
- **Global**: a pior das três dimensões; um risco crítico aberto (severidade ≥ 20) ou 3 ou mais ações vencidas sobem-no para âmbar no mínimo.
- O RAG oficial continua a ser o do último PDS submetido (regra de domínio mantida). A saúde calculada é uma sugestão e um alarme, não substitui a decisão do gestor.

## 6. Plano de vagas

| Vaga | Conteúdo | Mudanças na base de dados | Critério de saída |
|---|---|---|---|
| **V3.1** ✓ | Estrutura (3.1, 3.2), F1 a F6 | Nenhuma | Gestor vê saúde, próximos passos e PDS sugerido; PMO vê melancias e qualidade dos dados |
| V3.2 | F7, F8, F9 | Tabela de regras de alerta, chave de deduplicação nas notificações, dimensão no projeto, dimensão nos itens de checklist | Alertas diários gerados sem ninguém abrir a aplicação; projeto pequeno tem checklist reduzida |
| V3.3 | F10 a F14 | Responsável da tarefa ligado a recurso, snapshots | Procura de capacidade sem alocações manuais; relatório mensal sem preparação |
| V3.4 | F15 a F19 | Mínimas | Conforme cada funcionalidade |

## 7. Riscos e decisões a tomar

- `[Opinião]` **Os cálculos só valem o que valem os dados.** Nos projetos importados, a saúde vai aparecer quase toda como "Sem dados" até haver WBS, baseline e orçamento. O cartão de qualidade dos dados existe para isso. Recomendo completar primeiro os projetos em EXECUTE.
- `[Opinião]` **Limiares por validar.** Os valores do §5 são pontos de partida comuns em PMOs, não números da vossa organização. F9 torna-os configuráveis.
- **Decisão pedida ao Rui (D-V3-1):** a saúde calculada deve só sugerir (proposta atual) ou deve passar a ser o RAG oficial quando o PDS está em atraso?
- **Decisão pedida ao Rui (D-V3-2):** critérios de dimensão para o tailoring (F8), por exemplo orçamento acima de X € ou duração acima de Y meses é "Grande". Não há base para propor os valores.
- `[Facto]` A V3.1 não cria migrações, por isso pode ser publicada sem tocar no esquema da base de dados de produção.
