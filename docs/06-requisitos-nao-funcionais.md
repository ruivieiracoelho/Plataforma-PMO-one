# 06 · Requisitos não funcionais

> Estado: **v0.1** · 2026-12-15
> Sem números inventados: onde falta um valor, está `[a definir]` ou `[Pressuposto]`.

## 1. Segurança
- RNF-S1 · Login com utilizador e palavra-passe. Hash com algoritmo adequado (Argon2id ou bcrypt), nunca texto simples.
- RNF-S2 · Palavra-passe com comprimento mínimo de 12 caracteres `[Pressuposto]`; bloqueio temporário após várias tentativas falhadas.
- RNF-S3 · Sessão em cookie `HttpOnly`, `Secure`, `SameSite=Lax`, com expiração por inatividade `[Pressuposto: 8 h]`.
- RNF-S4 · Autorização verificada no servidor em cada pedido (papel global + papel no projeto). A interface esconder botões não conta como segurança.
- RNF-S5 · Orçamento, custos e rates só devolvidos pela API a quem tem permissão (não apenas ocultados no ecrã).
- RNF-S6 · HTTPS obrigatório em qualquer ambiente acessível por rede.
- RNF-S7 · Segredos (ligação à base de dados, chave de sessão) só em variáveis de ambiente, nunca no repositório.
- RNF-S8 · Proteção CSRF nos formulários; validação de todos os inputs no servidor.

## 2. RGPD
- RNF-G1 · Dados pessoais tratados: nome e login dos utilizadores, stakeholders (nome, organização), recursos (rate, férias, ausências, horas). Envolver o DPO antes de carregar dados reais de capacidade e timesheets (resposta 9).
- RNF-G2 · Minimização: o motivo da ausência não é guardado, só o tipo genérico (férias, ausência, BAU).
- RNF-G3 · Base de dados alojada na UE.
- RNF-G4 · Exportação dos dados de uma pessoa e anonimização de recursos/stakeholders inativos, a pedido.
- RNF-G5 · Prazo de conservação de timesheets `[a definir com o DPO]`.

## 3. Desempenho
- RNF-P1 · Até 30 utilizadores (facto). `[Pressuposto]` Até algumas centenas de projetos no total.
- RNF-P2 · Páginas de lista, dashboard e roadmap respondem em menos de 2 s em condições normais `[Pressuposto]`.

## 4. Disponibilidade e continuidade
- RNF-D1 · Sem SLA formal `[Pressuposto]`; horário de uso laboral.
- RNF-D2 · Cópia de segurança diária da base de dados, com restauro testado pelo menos uma vez.
- RNF-D3 · Ponto único de falha humano (uma pessoa mantém): código no Git, `CLAUDE.md` e documentação atualizados para que outra pessoa ou sessão possa continuar.

## 5. Auditoria
- RNF-A1 · Toda a criação, alteração e eliminação de entidades de negócio regista autor, data, valores antes e depois.
- RNF-A2 · Decisões de gate e sign-offs são imutáveis.
- RNF-A3 · Eliminação de projetos é lógica (arquivo), não física.

## 6. Acessibilidade e usabilidade
- RNF-U1 · Alvo WCAG 2.2 AA: contraste, navegação por teclado, etiquetas nos campos.
- RNF-U2 · As cores das fases no roadmap têm também etiqueta de texto ou padrão (não depender só da cor).
- RNF-U3 · Funciona nas versões atuais de Edge e Chrome em desktop; ecrãs de consulta legíveis em tablet.

## 7. Idioma
- RNF-I1 · Interface em português de Portugal.
- RNF-I2 · Todos os textos da interface num ficheiro de traduções desde o início, para que EN seja só tradução (C, V5).
- RNF-I3 · Datas `dd/mm/aaaa`, moeda EUR, separador decimal vírgula.

## 8. Manutenção
- RNF-M1 · Uma única linguagem (TypeScript) em frontend e backend.
- RNF-M2 · Migrações de base de dados versionadas.
- RNF-M3 · Testes automáticos das regras de domínio críticas: código PRJ, RACI, gates, permissões, cálculos (ROI, desvios, capacidade).
