# Reserva de Salas da Biblioteca

## 📑 | Descrição

Protótipo de um sistema web para reservar salas de estudo de uma biblioteca universitária. A ideia surgiu de um problema tão simples que parecee ter sido deixado de lado, apesar do alto impacto que ela pode gerar devido à grande demanda dos alunos, que é justamente: sair de um bloco distante sem saber se há alguma sala de estudos livre.

É um projeto pessoal, de estudo e portfólio. **Não é um sistema oficial da PUCPR**, não se integra ao Pergamum e usa apenas dados fictícios.

---

## 📋 | Funcionalidades planejadas

- **Login:** código de 6 dígitos enviado ao e-mail de estudante (`@pucpr.edu.br`).
- **Reserva:** horários fixos, com limite diário de 3h (grupo) e 2h (individual). Fecha 1h30 antes do horário.
- **Check-in:** por QR Code ou no balcão, até 15 minutos após o início. Salas de grupo exigem no mínimo 3 pessoas.
- **Repescagem:** sala não utilizada volta a ficar disponível, com fila de espera.
- **Advertências:** três no ano suspendem as reservas por 2 semanas, cada nova advertência depois disso suspende por 4 semanas.

---

## 💻 | Tecnologias

| Camada | Ferramentas |
| --- | --- |
| Front-end | React, TypeScript, Vite |
| Back-end | Python, FastAPI |
| Banco e login | Supabase (PostgreSQL e Auth) |
| Tarefas agendadas | pg_cron |
| Testes e CI | Pytest, GitHub Actions |