# 📈 Reserva de Salas da Biblioteca - Atualização sobre o desenvolvimento

Este documento registra as atualizações estruturais do projeto e será atualizado regularmente, conforme novos detalhes e conteúdos forem adicionados.

---
## [v0.4.2] - Definição da Stack do Back-end para Java (Spring Boot)

* **Troca de stack do back-end:** alterada a tecnologia prevista para a API de Python (FastAPI / Pytest) para **Java 21 (Spring Boot / JUnit 5)** antes do início da implementação da Fase 2, sem impacto no código já produzido.
* **Integração mantida com o Supabase:** toda a estrutura já criada no Supabase (11 tabelas, view `ocupacao_sala`, trava `23P01`, políticas de RLS, `pg_cron` e login OTP via Brevo) permanece inalterada. A API em Spring Boot validará o JWT do Supabase Auth (via OAuth2 Resource Server / JWKS) e realizará escritas diretamente no PostgreSQL via JDBC (Pooler do Supabase).
* **Documentação:** O roadmap interno do projeto (v2.7) foi atualizado e alinhado com as tecnologias previstas no `docs/README.md`.

<br>

---
## [v0.4.1] - Ajuste de Rotas e Melhoria na Proteção

* **Deploy do protótipo:** front-end estático publicado no Netlify a partir da pasta `frontend/`.
* **Login como página inicial:** `login.html` renomeado para `index.html` e *Salas agora* movida para `salas.html`, com todos os links internos e rotas em `js/comum.js` atualizados.
* **Proteção de acesso simulada:** adicionadas `exigirLogin()` e `limparSessao()` em `js/comum.js` e `js/dashboardBalcao.js`, corrigindo o redirecionamento após o login e bloqueando acesso direto sem sessão.

<br>


---
## [v0.4] - Protótipo do Front-end

* **Telas implementadas:** `login.html`, `index.html`, `fazerReservas.html`, `minhasReservas.html`, `perfil.html` e `dashboardBalcao.html` em HTML, CSS e JS puro com dados simulados.
* **Identidade visual e responsividade:** tema claro avermelhado no painel, login em vinho profundo, estilos compartilhados em `css/style.css` e adaptação mobile-first.
* **Fluxos e regras simuladas:** login OTP sem senha, mapa esquemático das 37 salas por andar, alocação automática pela menor sala livre, blocos de 1h, repescagem e bloqueio de salas no balcão.
* **Base compartilhada (`js/comum.js`):** centralização de rotas, sessão simulada, cabeçalho e persistência do estado das notificações entre páginas.

<br>


---
## [v0.3.2] - Login por Código e Ambiente Local
 
* **SMTP com Brevo:** conta criada no plano gratuito (até 300 e-mails por dia, sem domínio próprio) e conectada ao Supabase, com remetente `Reservas Biblioteca`. O servidor de e-mail padrão do Supabase impede a edição dos modelos e limita os envios.
* **Login por código (OTP):** modelos de e-mail *Magic link or OTP* e *Confirm sign up* editados em português para exibir o código de 6 dígitos (`{{ .Token }}`), com validade de 10 minutos.
* **Novo padrão de chaves do Supabase:** o projeto passou a usar `sb_publishable_` (front-end, protegida por RLS) e `sb_secret_` (somente no back-end, fora do Git), antes que as chaves antigas (`anon` e `service_role`) sejam descontinuadas.
* **Variáveis de ambiente:** `backend/.env` e `backend/.env.example` configurados com `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY`.
* **Validação das travas:** testes em *Authentication → Users* confirmaram o bloqueio de e-mails `@gmail.com` e a aceitação de `@pucpr.edu.br`, com criação automática do perfil em `public.usuario`.
* **Teste de sobreposição (`BEGIN ... ROLLBACK`):** validações no *SQL Editor* confirmaram o bloqueio de reservas sobrepostas na mesma sala (erro `23P01` em `reserva_sem_sobreposicao`) e a liberação de horários consecutivos ou cancelados, mantendo `public.reserva` vazia após o `ROLLBACK`. 
 
<br>

---
## [v0.3.1] - Ajuste do Horário de Reservas

* **Reservas encerram antes do fechamento:** as reservas passam a terminar às `22:00` (segunda a sexta) e às `12:00` (sábado), em vez do fechamento real, `22:55` e `12:55`. A equipe começa a sair por volta de `22:30`, e a faixa final fica sem agendamentos para não gerar atrasos e conflitos.
* **Grade atualizada no banco:** o campo `fechamento` de `horario_funcionamento` foi ajustado para refletir o novo encerramento.
* **Proposta descartada:** o "último bloco de 55 minutos" deixou de fazer sentido, já que os blocos de hora cheia se encaixam no novo horário.

<br>


---
## [v0.3] - Banco de Dados no Supabase

* **Esquema do banco (`01_schema.sql`):** 11 tabelas e 7 enums em PostgreSQL. A reserva usa uma trava `EXCLUDE USING gist` que impede, direto no banco, duas reservas ativas sobrepostas na mesma sala.
* **Segurança (`02_seguranca.sql`):** RLS ativado em todas as tabelas, acesso anônimo revogado e escrita removida do perfil `authenticated`. A leitura é feita pelo front-end, e toda alteração de dados passará pelo FastAPI com a chave `service_role`.
* **Login por domínio:** dois triggers em `auth.users` bloqueiam e-mails fora da tabela `dominio_permitido` (hoje, `pucpr.edu.br`) e criam o perfil em `usuario` automaticamente.
* **Privacidade:** a view `ocupacao_sala` mostra apenas sala, início, fim e estado, sem revelar quem reservou.
* **Dados iniciais (`03_dados_iniciais.sql`):** 3 tipos de sala com limite diário (`120` min na individual, `180` min em grupo e multimídia), 37 salas (18 individuais, 16 de grupo e 3 multimídia) e a grade do período letivo.

> ![Modelo lógico](modelos_bd/modelo_logico.png)

<br>


---
## [v0.2] - Modelagem de Dados

* **Modelo conceitual:** 9 entidades e 11 relacionamentos, com `check-in` e `confirmação` como atributos da participação em uma reserva.
* **Separação de conceitos:** `Advertência` (punição) e `Notificação` (aviso ao usuário) viraram entidades distintas, e `TipoSala` foi separada de `Sala` para guardar o mínimo de pessoas e o limite diário.
* **Modelo lógico:** 10 tabelas principais e 7 enums, desenhados no dbdiagram.io.
* **Auditoria opcional:** o usuário em `registro_acoes` é opcional (`0:1`), para registrar ações automáticas do sistema.

> ![Modelo conceitual](modelos_bd/modelo_conceitual.png)

<br>


---
## [v0.1.1] - Estrutura do Repositório

* **Repositório no GitHub:** criado com `README.md` em português, `.gitignore` e as pastas `backend/`, `frontend/`, `supabase/` e `docs/`.
* **Estrutura do back-end:** `backend/app/` dividido em `api/`, `core/`, `models/` e `services/`, com `tests/` à parte, além de `pyproject.toml` e `.env.example`.
* **Credenciais fora do Git:** o `.env` fica ignorado pelo `.gitignore`.

<br>


---
## [v0.1] - Planejamento e Validação

* **Problema:** sair de um bloco distante sem saber se há sala de estudo livre.
* **Conversa com a biblioteca:** foram confirmadas 18 salas individuais e 16 de grupo no 3º andar, mais 3 de grupo multimídia no 2º, com mínimo de 3 pessoas nas de grupo. O empréstimo é registrado no Pergamum, e a biblioteca está homologando uma melhoria nas cabines, com a reserva a ser analisada depois.
* **Mudança de escopo:** o projeto passou a ser um protótipo independente, para estudo e portfólio, focado na reserva, sem integração ao Pergamum e com dados fictícios.
* **Regras de negócio:** horários fixos, limite diário de `3h` (grupo) e `2h` (individual), reserva encerrada `1h30` antes do início, check-in com `15` minutos de tolerância e mínimo de 3 presentes nas salas de grupo.
* **Repescagem e fila:** sala sem reserva ou sem check-in volta a ficar disponível, com fila de espera e `10` minutos para aceitar.
* **Advertências:** a terceira no ano suspende as reservas por `2` semanas, e cada nova suspende por `4` semanas.
* **Tecnologias:** Python com FastAPI, React com TypeScript e Vite, Supabase (PostgreSQL e Auth), `pg_cron`, Pytest e GitHub Actions.
* **Roadmap:** documento com regras, governança, fases e perguntas em aberto.

**Estado de uma reserva:** agendada, confirmada, em uso, atrasada, encerrada, cancelada ou expirada.
