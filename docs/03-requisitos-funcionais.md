# 03 · Requisitos funcionais

> Estado: **v0.1** · 2026-12-15
> Decisão do Rui: **sem MVP, tudo em âmbito e construído de seguida.** A coluna "Vaga" indica a ordem de construção (V1 primeiro). MoSCoW indica o que se corta primeiro se o tempo não chegar.
> Legenda MoSCoW: **M** Must · **S** Should · **C** Could · **W** Won't (agora)

## A. Ciclo de vida do projeto

### A1 · Projeto e nomenclatura
| ID | Funcionalidade | MoSCoW | Vaga |
|----|----------------|:------:|:----:|
| A1.1 | Criar projeto com nome, descrição, portfolio, programa (opcional), gestor, owner, sponsor, metodologia de execução (Waterfall, Scrum, Kanban), datas previstas | M | V1 |
| A1.2 | Código `PRJ.NNNN` gerado automaticamente, sequencial, único e imutável | M | V1 |
| A1.3 | Assunto de e-mail sugerido `[PRJ.0132 - Nome] Assunto` com botão copiar | S | V2 |
| A1.4 | Nome de documento sugerido `PRJ.0132.Nome.TIPO.ext` | M | V3 |
| A1.5 | Marcar projeto como confidencial | M | V1 |

### A2 · Fases e gates
| ID | Funcionalidade | MoSCoW | Vaga |
|----|----------------|:------:|:----:|
| A2.1 | 5 fases fixas: START, PLAN, EXECUTE, DELIVER, FINISH, com datas previstas e reais por fase | M | V1 |
| A2.2 | Gate no fim de cada fase: pedido de aprovação, aprovadores, decisão (aprovado, rejeitado, aprovado com condições), comentário | M | V1 |
| A2.3 | Checklist de artefactos obrigatórios por fase, configurável pelo PMO; o pedido de gate fica bloqueado enquanto faltar um obrigatório | M | V1 |
| A2.4 | Histórico de decisões de gate | M | V1 |
| A2.5 | Estados do projeto: Rascunho, Ativo, Suspenso, Cancelado, Encerrado | M | V1 |

### A3 · START
| ID | Funcionalidade | MoSCoW | Vaga |
|----|----------------|:------:|:----:|
| A3.1 | Project Charter: AS IS, TO BE, BIG PICTURE (obstáculos, riscos potenciais, macro benefícios) | M | V1 |
| A3.2 | Registo de stakeholders com tipo, poder e interesse (1 a 5) | M | V1 |
| A3.3 | Matriz poder/interesse gerada automaticamente | S | V2 |
| A3.4 | Equipa do projeto e Steering Committee (papéis) | M | V1 |
| A3.5 | Matriz RACI por atividade/entregável com validação "um e um só Accountable" | M | V1 |
| A3.6 | Registo de sessões de levantamento (tipo: workshop, entrevista, inquérito, etc.) | C | V4 |
| A3.7 | DRN/BRD: visão global, âmbito (inclusões, pressupostos, pré-requisitos, condicionantes, exclusões) e lista de requisitos com prioridade | M | V2 |
| A3.8 | Análise de benefícios (ver C5) e viabilidade com ROI calculado | M | V2 |
| A3.9 | Impactos positivos e negativos | S | V2 |

### A4 · PLAN
| ID | Funcionalidade | MoSCoW | Vaga |
|----|----------------|:------:|:----:|
| A4.1 | WBS hierárquica (pacotes de trabalho e tarefas) com responsável, datas e esforço | M | V2 |
| A4.2 | Guardar baseline do calendário e do custo; várias baselines com data | M | V2 |
| A4.3 | Estimativa de equipas internas em horas por colaborador ou perfil × rate | M | V3 |
| A4.4 | Estimativas de fornecedores (custo, CAPEX/OPEX) | M | V3 |
| A4.5 | Estimativa total e aprovação de orçamento | M | V3 |
| A4.6 | Plano de comunicação (destinatário, conteúdo, frequência, canal, responsável) | S | V3 |
| A4.7 | Meeting plan | C | V4 |
| A4.8 | Kick-off: página-resumo gerada (visão, equipa, âmbito, orçamento se não confidencial, calendário, comunicação), imprimível | S | V4 |
| A4.9 | Procurement: fornecedores candidatos, RFP com requisitos (Mandatório/Nice-to-have, tipo de resposta OOTB/Configuração/Customização/3rd party), propostas, comparativo simples e % de resposta, decisão | C | V5 |

### A5 · EXECUTE
| ID | Funcionalidade | MoSCoW | Vaga |
|----|----------------|:------:|:----:|
| A5.1 | Progresso de tarefas (% e estado) e desvio face à baseline (prazo e custo) | M | V2 |
| A5.2 | PDS com estrutura fixa (Porquê, Quem, Como, O que já fizemos, Próximos passos), RAG global e por dimensão (âmbito, prazo, custo) | M | V1 |
| A5.3 | Registo de riscos (probabilidade, impacto, severidade, mitigação, responsável) | M | V1 |
| A5.4 | Registo de issues, decisões e ações (responsável, data, estado) | M | V1 |
| A5.5 | Change requests com impacto em âmbito, tempo e custo e aprovação | M | V2 |
| A5.6 | Testes de aceitação: casos de teste, key users, resultado | C | V4 |

### A6 · DELIVER
| ID | Funcionalidade | MoSCoW | Vaga |
|----|----------------|:------:|:----:|
| A6.1 | Registo de deliverables e aceitação formal | M | V3 |
| A6.2 | Plano de formação (público, data, estado) | S | V4 |
| A6.3 | Hypercare: período e registo de incidências | S | V4 |

### A7 · FINISH
| ID | Funcionalidade | MoSCoW | Vaga |
|----|----------------|:------:|:----:|
| A7.1 | Sign-off do Owner | M | V3 |
| A7.2 | Retrospetiva: planeado vs real (âmbito, prazo, custo, benefícios) calculado automaticamente | M | V3 |
| A7.3 | Lições aprendidas com categorias e pesquisa transversal | M | V3 |
| A7.4 | Handover (equipa recetora, itens, estado) | S | V4 |
| A7.5 | Comunicação de fecho (texto gerado para copiar) | C | V4 |

## B. Documentos
| ID | Funcionalidade | MoSCoW | Vaga |
|----|----------------|:------:|:----:|
| B1 | Anexar ficheiros ao projeto e à fase, com nome sugerido pela nomenclatura | S | V3 |
| B2 | Templates configuráveis por tipo de projeto (campos e secções dos artefactos) | C | V5 |

## C. PPM
| ID | Funcionalidade | MoSCoW | Vaga |
|----|----------------|:------:|:----:|
| C1 | Hierarquia Portfolio > Programa > Projeto, vários portfolios | M | V1 |
| C2 | **Roadmap do portfolio: uma barra por projeto, segmentos coloridos por fase, linha de "hoje", filtros por portfolio, programa, estado e gestor** | M | V1 |
| C3 | Dashboard executivo: contagens por fase e RAG, desvios, riscos top, gates pendentes | M | V1 |
| C4 | Intake: submissão de pedidos (pré-charter), triagem pelo PMO, conversão em projeto | M | V2 |
| C5 | Benefícios: tipo, qualitativo/quantitativo, lógica de cálculo, valor previsto, responsável, calendário, valor real medido | M | V2 |
| C6 | Objetivos estratégicos e ligação projeto ↔ objetivo | M | V2 |
| C7 | Scoring: critérios configuráveis e ponderados, pontuação por projeto, ranking | M | V2 |
| C8 | Finanças: orçamento vs real vs previsão, CAPEX/OPEX, por projeto e agregado | M | V3 |
| C9 | Dependências entre projetos e programas, visíveis no roadmap | S | V3 |
| C10 | Cenários what-if: incluir, adiar ou cancelar projetos e ver impacto em orçamento, capacidade e benefícios | S | V5 |
| C11 | Relatório para Steering Committee (página imprimível) | S | V3 |
| C12 | Exportação Excel (CSV/XLSX) das listas | S | V4 |
| C13 | Exportação PDF via impressão do browser; PowerPoint | C / W | V5 / — |

## D. Capacidade
| ID | Funcionalidade | MoSCoW | Vaga |
|----|----------------|:------:|:----:|
| D1 | Recursos internos e externos: equipa, competências, rate, horas/semana, % para projetos | M | V4 |
| D2 | Disponibilidade: férias, ausências, feriados, BAU | M | V4 |
| D3 | Alocação por projeto/fase, primeiro por perfil genérico e depois por pessoa | M | V4 |
| D4 | Heatmap capacidade vs procura por equipa, pessoa e competência, por semana/mês, com alertas de sobre e subalocação | M | V4 |
| D5 | Reserva de janelas críticas com confirmação do Responsável de equipa | S | V5 |
| D6 | Timesheet opcional e estimado vs real | S | V5 |
| D7 | What-if com restrição de capacidade | S | V5 |

## E. Transversal
| ID | Funcionalidade | MoSCoW | Vaga |
|----|----------------|:------:|:----:|
| E1 | Login por utilizador e palavra-passe; papéis globais e por projeto (ver `02`) | M | V1 |
| E2 | Confidencialidade de orçamento e de projetos | M | V1 |
| E3 | Auditoria: quem alterou o quê e quando | M | V1 |
| E4 | Notificações na aplicação (PDS em atraso, gates pendentes, ações vencidas) | S | V3 |
| E5 | Notificações por e-mail | W | — (sem integrações) |
| E6 | Integrações M365, Entra ID, Jira, ERP | W | — |
| E7 | Interface em PT; EN | M / C | V1 / V5 |
