# 09 · Backlog

> Estado: **v0.1** · 2026-12-15
> Substitui o `09-backlog-mvp.md` previsto, porque não há MVP separado. V0 e V1 estão detalhadas com critérios de aceitação; V2 a V5 ficam ao nível de história e são detalhadas quando a vaga começar.
> Estimativa relativa em pontos (1, 2, 3, 5, 8, 13). Não são horas.

## V0 · Fundações

**US-001 · Login** (3)
Como utilizador, quero entrar com utilizador e palavra-passe, para aceder à plataforma.
- Given uma conta ativa, When introduzo credenciais corretas, Then entro e vejo o dashboard.
- Given credenciais erradas, When submeto, Then vejo "Credenciais inválidas" sem indicar qual dos campos está errado.
- Given 5 tentativas falhadas seguidas `[Pressuposto]`, When tento outra vez, Then a conta fica bloqueada temporariamente.

**US-002 · Gestão de utilizadores** (3)
Como Administrador, quero criar, editar e desativar utilizadores e repor palavras-passe.
- Given sou Admin, When crio um utilizador com palavra-passe temporária, Then ele tem de a mudar no primeiro login.
- Given um utilizador desativado, When tenta entrar, Then o acesso é recusado e o histórico dele mantém-se.

**US-003 · Auditoria** (3)
Como PMO, quero ver quem alterou o quê e quando.
- Given altero um campo de um projeto, When abro o histórico, Then vejo autor, data, valor anterior e novo.

## V1 · Núcleo

**US-010 · Portfolios e programas** (2)
Como PMO, quero criar portfolios e programas, para organizar os projetos.
- Given sou PMO, When crio um programa, Then tenho de escolher o portfolio a que pertence.

**US-011 · Criar projeto com código** (3)
Como PMO, quero criar um projeto e receber o código PRJ automaticamente.
- Given o último código é PRJ.0131, When crio um projeto, Then recebe PRJ.0132.
- Given um projeto criado, When tento alterar o código, Then não é possível.
- Given um projeto criado, Then tem 5 fases (START a FINISH) com checklist copiada da configuração.

**US-012 · Project Charter** (2)
Como Owner de negócio, quero preencher AS IS, TO BE e BIG PICTURE.
- Given tenho papel Owner no projeto, When guardo o Charter, Then fica registado e o item de checklist "Charter" fica completo se as três secções tiverem conteúdo.

**US-013 · Stakeholders e matriz poder/interesse** (3)
- Given registo um stakeholder com poder 5 e interesse 2, Then aparece no quadrante "Manter satisfeito".

**US-014 · Equipa do projeto** (2)
- Given atribuo Gestor, Owner e Sponsor, Then essas pessoas ganham as permissões do papel no projeto.

**US-015 · Matriz RACI** (5)
Como Gestor, quero uma matriz RACI com a regra de um único Accountable.
- Given uma atividade sem A, Then a linha aparece como inválida.
- Given uma atividade com A, When tento marcar outro A, Then a plataforma impede e explica a regra.
- Given todas as atividades válidas, Then o item de checklist "RACI válida" fica completo.

**US-016 · Pedir aprovação de gate** (5)
- Given há obrigatórios incompletos, When peço aprovação, Then vejo a lista do que falta e o pedido não é criado.
- Given a checklist completa, When peço, Then o gate passa a Pendente e os aprovadores recebem notificação.

**US-017 · Decidir gate** (5)
- Given sou aprovador de um gate Pendente, When aprovo, Then quando todos aprovarem a fase seguinte começa com data real de hoje.
- Given rejeito, Then o comentário é obrigatório e o gate passa a Rejeitado.
- Given aprovo com condições, Then são criadas ações com as condições.
- Given uma decisão registada, Then não pode ser editada nem apagada.

**US-018 · PDS** (5)
- Given submeto um PDS com RAG Âmbar, Then o projeto aparece Âmbar no dashboard e no roadmap.
- Given abro um novo PDS, Then "O que já fizemos" vem pré-preenchido com ações fechadas desde o último PDS.

**US-019 · Riscos, issues, decisões e ações** (5)
- Given um risco com probabilidade 4 e impacto 5, Then a severidade é 20 e aparece no top de riscos do portfolio.
- Given uma ação passou a data limite e está aberta, Then aparece como vencida.

**US-020 · Roadmap do portfolio por fases** (8)
Como Head of PMO, quero ver uma barra por projeto com cores por fase.
- Given projetos com datas de fases, When abro o roadmap, Then vejo uma linha por projeto, agrupada por portfolio e programa, e cada barra com 5 segmentos nas cores das fases.
- Given uma fase concluída, Then o segmento usa datas reais; fases futuras aparecem tracejadas.
- Given filtro por portfolio, Then só vejo os projetos desse portfolio.
- Given um projeto confidencial sem eu ter papel nele, Then não aparece.
- Given passo o rato num segmento, Then vejo fase, datas e RAG; clicar abre o projeto.

**US-021 · Dashboard executivo** (5)
- Given o portfolio, Then vejo contagem por fase e por RAG, gates pendentes, top 5 riscos por severidade e projetos com PDS em atraso.

**US-022 · Confidencialidade** (3)
- Given um projeto confidencial, When um utilizador sem papel no projeto pede a página, Then recebe "sem acesso", mesmo com o link direto.

## V2 a V5 (a detalhar)
- US-030 Intake e triagem (5) · US-031 DRN e requisitos (5) · US-032 WBS (8) · US-033 Baselines e desvios (5) · US-034 Change requests (3) · US-035 Benefícios e ROI (5) · US-036 Objetivos estratégicos (2) · US-037 Scoring e ranking (5)
- US-040 Linhas de custo e CAPEX/OPEX (8) · US-041 Deliverables e sign-off (3) · US-042 Retrospetiva (5) · US-043 Lições aprendidas pesquisáveis (3) · US-044 Documentos (5) · US-045 Dependências no roadmap (5) · US-046 Relatório de Steering (5) · US-047 Notificações (3)
- US-050 Recursos e competências (3) · US-051 Disponibilidade (3) · US-052 Alocações (5) · US-053 Heatmap (8) · US-054 Kick-off (3) · US-055 Formação, hypercare, handover (5) · US-056 Exportação Excel (3)
- US-060 Cenários what-if (13) · US-061 Janelas críticas (3) · US-062 Timesheets (5) · US-063 Procurement (13) · US-064 Templates (8) · US-065 EN (3)
