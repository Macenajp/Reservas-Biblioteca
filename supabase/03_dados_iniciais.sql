-- Dados fictícios para desenvolvimento. A quantidade de salas e seus tipos conferem com a realidade.
-- Obs.: O horário de funcionamento real da bilioteca durante a semana é das 07:00 até às 22:55 e aos sábados das 09:00 até às 12:55, mas, eu coloquei como horário de encerramento para às 22:30 e 12:30, para ficar mais organizado e não atrapalhar os funcionários.

INSERT INTO dominio_permitido (dominio) VALUES ('pucpr.edu.br');

INSERT INTO tipo_sala (nome, min_pessoas, limite_diario_minutos) VALUES
  ('individual', 1, 120),
  ('grupo',      3, 180),
  ('multimidia', 3, 180);

-- Salas (18x) individuais no 3º andar (1 a 2 pessoas):
INSERT INTO sala (tipo_sala_id, numero, andar, capacidade_min, capacidade_max)
SELECT (SELECT id FROM tipo_sala WHERE nome = 'individual'),
       'I' || lpad(n::text, 2, '0'), 3, 1, 2
FROM generate_series(1, 18) AS n;

-- Salas (16x) de grupo no 3º andar. Capacidade máxima 8 é provisória (a real varia de 6 a 10):
INSERT INTO sala (tipo_sala_id, numero, andar, capacidade_min, capacidade_max)
SELECT (SELECT id FROM tipo_sala WHERE nome = 'grupo'),
       'G' || lpad(n::text, 2, '0'), 3, 3, 8
FROM generate_series(1, 16) AS n;

-- Salas (3x) multimídia no 2º andar. Capacidade máxima 8 é provisória.
INSERT INTO sala (tipo_sala_id, numero, andar, capacidade_min, capacidade_max)
SELECT (SELECT id FROM tipo_sala WHERE nome = 'multimidia'),
       'M' || lpad(n::text, 2, '0'), 2, 3, 8
FROM generate_series(1, 3) AS n;

-- Período de funcionamento: segunda a sexta 07:00-22:00, sábado 09:00-12:00, domingo fechado:
INSERT INTO horario_funcionamento (tipo_periodo, dia_semana, abertura, fechamento, fechado, descricao) VALUES
  ('letivo', 0, NULL,    NULL,    true,  'Domingo'),
  ('letivo', 1, '07:00', '22:00', false, 'Segunda'),
  ('letivo', 2, '07:00', '22:00', false, 'Terça'),
  ('letivo', 3, '07:00', '22:00', false, 'Quarta'),
  ('letivo', 4, '07:00', '22:00', false, 'Quinta'),
  ('letivo', 5, '07:00', '22:00', false, 'Sexta'),
  ('letivo', 6, '09:00', '12:00', false, 'Sábado');
-- Atualizei os horários de funcionamento tendo em vista que, em dia letivo, a biblioteca funciona até as 22:55 e nos sábados até às 12:55, e para não atrapalhar os funcionários, deixei estabelecido que o último horário de funcionamento (ex. de um dia letivo) será das 21:00 até às 22:00, e a partir das 22:00 não seria mais necessário fazer agendamento.
