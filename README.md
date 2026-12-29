# Reserva de Salas da Biblioteca

## 📑 | Descrição

Protótipo de um sistema web para reservar salas de estudo de uma biblioteca universitária. A ideia surgiu de um problema tão simples que parece ter sido deixado de lado, apesar do alto impacto que ela pode gerar devido à grande demanda dos alunos, que é justamente: sair de um bloco distante sem saber se há alguma sala de estudos livre.

É um projeto pessoal, de estudo e portfólio. **Não é um sistema oficial da PUCPR**, não se integra ao Pergamum e usa apenas dados fictícios.

Confira a interface publicada aqui: [Reservas Biblioteca (Netlify)](https://reservas-biblioteca.netlify.app/)

---

## 🧪 | Como testar

O front-end publicado na Netlify usa dados simulados para demonstrar os fluxos antes da integração com o back-end:

- **Login de aluno:** use qualquer e-mail terminando em `@pucpr.edu.br` (ex.: `aluno@pucpr.edu.br`) e o código simulado **`123456`**.
- **Painel do balcão:** entre com **`balcao@pucpr.edu.br`** e o código **`123456`**.
- **Testar fora do expediente:** em *Salas agora*, adicione `#demo` ao final da URL (`salas.html#demo`) para simular a biblioteca aberta em uma terça-feira às 15:05. Nas demais telas, o modo simulado ativa automaticamente fora do horário de funcionamento.

---

## 📋 | Funcionalidades planejadas

- **Login:** código de 6 dígitos (OTP) enviado ao e-mail de estudante (`@pucpr.edu.br`).
- **Reserva:** blocos fixos de hora cheia (1h, 2h ou 3h), com limite diário de 2h (individual) e 3h compartilhadas (grupo e multimídia). Fecha 1h30 antes do início e encerra às 22:00 (seg–sex) e 12:00 (sábado).
- **Check-in:** entrega da chave no balcão, com até 15 minutos de tolerância após o início. Salas de grupo exigem no mínimo 3 pessoas presentes.
- **Repescagem:** sala sem reserva ou sem check-in volta a ficar disponível, com fila de espera.
- **Advertências:** três no ano suspendem as reservas pelo app por 2 semanas; cada nova advertência depois disso suspende por 4 semanas.

---

## 💻 | Tecnologias

### Em uso no momento

| Camada | Ferramentas | Uso atual |
| --- | --- | --- |
| Protótipo de interface | HTML, CSS, JavaScript e Netlify | Protótipo navegável das 6 telas com dados simulados e deploy contínuo |
| Banco de dados e login | Supabase (PostgreSQL, Auth e RLS) | Esquema de tabelas, trava contra sobreposição, políticas de leitura e login por código (OTP) |
| Envio de e-mails | Brevo (SMTP) | Envio do código de acesso de 6 dígitos em português (plano gratuito, até 300/dia) |

### Previstas para as próximas fases

| Camada | Ferramentas | Papel previsto |
| --- | --- | --- |
| Front-end | React, TypeScript, Vite | Faz login OTP direto no Supabase Auth, lê salas/ocupação via RLS (`sb_publishable_`) e chama o Spring Boot enviando o JWT nas ações de escrita |
| Back-end | Java, Spring Boot | Valida o JWT, aplica regras de negócio e grava no PostgreSQL via JDBC |
| Tarefas agendadas | `pg_cron` | Expiração automática de reservas e abertura da repescagem |
| Notificações | PWA com Web Push | Alertas no celular sobre confirmação, fila e devolução |
| Testes e CI | JUnit 5, GitHub Actions | Testes automatizados das regras de negócio a cada envio de código |

---

## 📈 | Acompanhamento das atualizações

O histórico de entregas e decisões técnicas está registrado em [`docs/CHANGELOG.md`](docs/CHANGELOG.md).