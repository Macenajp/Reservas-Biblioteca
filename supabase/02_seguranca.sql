-- Login restrito ao domínio de estudante e permissões de leitura (RLS).
-- ------------------------------------------------- 
-- Sessão de domínios de e-mail
CREATE TABLE dominio_permitido (
  dominio text PRIMARY KEY CHECK (dominio = lower(dominio))
);

CREATE FUNCTION public.validar_dominio_email() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.dominio_permitido
    WHERE dominio = lower(split_part(NEW.email, '@', 2))
  ) THEN
    RAISE EXCEPTION 'Domínio de e-mail não permitido';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER validar_dominio_email
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.validar_dominio_email();

CREATE FUNCTION public.criar_usuario() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.usuario (id, email) VALUES (NEW.id, lower(NEW.email));
  RETURN NEW;
END $$;

CREATE TRIGGER criar_usuario
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.criar_usuario();


-- ------------------------------------------------------------
-- Sessão de funções e permissões

CREATE FUNCTION public.eh_atendente() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.usuario
    WHERE id = (SELECT auth.uid()) AND perfil IN ('balcao', 'admin')
  );
$$;
REVOKE ALL ON FUNCTION public.eh_atendente() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.eh_atendente() TO authenticated;


-- ----------------------------------------------------------------
-- Sessão do RLS (Row Level Security) e políticas de leitura:

ALTER TABLE dominio_permitido        ENABLE ROW LEVEL SECURITY;  -- sem política: ninguém acessa pela API
ALTER TABLE usuario                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE tipo_sala                ENABLE ROW LEVEL SECURITY;
ALTER TABLE sala                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE reserva                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE participante             ENABLE ROW LEVEL SECURITY;
ALTER TABLE fila                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE notificacao              ENABLE ROW LEVEL SECURITY;
ALTER TABLE advertencia              ENABLE ROW LEVEL SECURITY;
ALTER TABLE registro_acoes           ENABLE ROW LEVEL SECURITY;
ALTER TABLE horario_funcionamento    ENABLE ROW LEVEL SECURITY;


-- Dados públicos para quem está logado
CREATE POLICY ler_tipo_sala ON tipo_sala FOR SELECT TO authenticated USING (true);
CREATE POLICY ler_sala ON sala FOR SELECT TO authenticated USING (true);
CREATE POLICY ler_horario ON horario_funcionamento FOR SELECT TO authenticated USING (true);


-- Dados pessoais: o próprio usuário ou o balcão
CREATE POLICY ler_usuario ON usuario FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR public.eh_atendente());

CREATE POLICY ler_participante ON participante FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()) OR public.eh_atendente());

CREATE POLICY ler_reserva ON reserva FOR SELECT TO authenticated
  USING (
    responsavel_id = (SELECT auth.uid())
    OR id IN (SELECT reserva_id FROM participante WHERE usuario_id = (SELECT auth.uid()))
    OR public.eh_atendente()
  );

CREATE POLICY ler_fila ON fila FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()) OR public.eh_atendente());

CREATE POLICY ler_notificacao ON notificacao FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()) OR public.eh_atendente());

CREATE POLICY ler_advertencia ON advertencia FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()) OR public.eh_atendente());

CREATE POLICY ler_registro_acoes ON registro_acoes FOR SELECT TO authenticated
  USING (public.eh_atendente());


-- Ocupação das salas sem revelar quem reservou
-- A view roda com as permissões do dono de propósito, ou seja, ela expõe só colunas seguras
CREATE VIEW ocupacao_sala AS
  SELECT sala_id, inicio, fim, estado
  FROM reserva
  WHERE estado NOT IN ('cancelada', 'expirada', 'encerrada');


-- ------------------------------------------------------- 
-- Sessão de permissões de leitura para o front-end:
-- O front-end apenas lê. Rode de novo se criar tabelas novas
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public FROM authenticated;
GRANT SELECT ON ocupacao_sala TO authenticated;