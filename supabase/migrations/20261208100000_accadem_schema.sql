-- Accadem-ia domain data on the shared AltaStudio2.0 project.
-- Identity and roles stay in platform / auth. Guests are local rows, not platform users.

CREATE SCHEMA IF NOT EXISTS accadem;

CREATE TYPE accadem.conversation_status AS ENUM ('active', 'freezed');

CREATE TABLE accadem.guest_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_hash text,
  is_guest boolean NOT NULL DEFAULT true,
  user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX guest_sessions_ip_hash_idx ON accadem.guest_sessions (ip_hash);

CREATE TABLE accadem.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL UNIQUE,
  status accadem.conversation_status NOT NULL DEFAULT 'active',
  access_code text NOT NULL,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX conversations_access_code_key ON accadem.conversations (access_code);

CREATE TABLE accadem.areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES accadem.conversations (id) ON DELETE CASCADE,
  numero_area integer NOT NULL,
  contenuto_testo text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE accadem.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  area_id uuid NOT NULL REFERENCES accadem.areas (id) ON DELETE CASCADE,
  numero_domanda integer NOT NULL,
  contenuto_testo text NOT NULL,
  is_freezed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE accadem.logical_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  area_id uuid NOT NULL REFERENCES accadem.areas (id) ON DELETE CASCADE,
  question_from_id uuid NOT NULL REFERENCES accadem.questions (id) ON DELETE CASCADE,
  question_to_id uuid NOT NULL REFERENCES accadem.questions (id) ON DELETE CASCADE,
  logic_text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE accadem.completed_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid REFERENCES accadem.conversations (id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  guest_session_id uuid REFERENCES accadem.guest_sessions (id) ON DELETE SET NULL,
  full_transcript jsonb,
  filename text,
  completed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION accadem.require_completion_owner()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = accadem
AS $$
BEGIN
  IF num_nonnulls(NEW.user_id, NEW.guest_session_id) <> 1 THEN
    RAISE EXCEPTION 'Completamento senza proprietario';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER completed_require_owner
  BEFORE INSERT ON accadem.completed_conversations
  FOR EACH ROW EXECUTE FUNCTION accadem.require_completion_owner();

CREATE FUNCTION accadem.generate_access_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = accadem
AS $$
DECLARE
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  i integer;
BEGIN
  LOOP
    code := '';
    FOR i IN 1..6 LOOP
      code := code || substr(chars, floor(random() * length(chars))::integer + 1, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM conversations WHERE access_code = code);
  END LOOP;
  RETURN code;
END;
$$;

ALTER TABLE accadem.conversations
  ALTER COLUMN access_code SET DEFAULT accadem.generate_access_code();

CREATE FUNCTION accadem.set_conversation_defaults()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = accadem
AS $$
BEGIN
  IF NEW.access_code IS NULL OR NEW.access_code = '' THEN
    NEW.access_code := generate_access_code();
  END IF;
  IF NEW.created_by IS NULL THEN
    NEW.created_by := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_set_conversation_defaults
  BEFORE INSERT ON accadem.conversations
  FOR EACH ROW EXECUTE FUNCTION accadem.set_conversation_defaults();

CREATE FUNCTION accadem.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = accadem
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER conversations_touch_updated_at
  BEFORE UPDATE ON accadem.conversations
  FOR EACH ROW EXECUTE FUNCTION accadem.touch_updated_at();

CREATE FUNCTION accadem.renumber_areas()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = accadem
AS $$
BEGIN
  WITH numbered AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY numero_area) AS new_numero
    FROM areas
    WHERE conversation_id = OLD.conversation_id
  )
  UPDATE areas SET numero_area = numbered.new_numero
  FROM numbered WHERE areas.id = numbered.id;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trigger_renumber_areas
  AFTER DELETE ON accadem.areas
  FOR EACH ROW EXECUTE FUNCTION accadem.renumber_areas();

CREATE FUNCTION accadem.renumber_questions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = accadem
AS $$
BEGIN
  WITH numbered AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY numero_domanda) AS new_numero
    FROM questions
    WHERE area_id = OLD.area_id
  )
  UPDATE questions SET numero_domanda = numbered.new_numero
  FROM numbered WHERE questions.id = numbered.id;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trigger_renumber_questions
  AFTER DELETE ON accadem.questions
  FOR EACH ROW EXECUTE FUNCTION accadem.renumber_questions();

CREATE FUNCTION accadem.can_manage_conversation(_user_id uuid, _conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = accadem, platform
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM conversations c
    WHERE c.id = _conversation_id
      AND (
        platform.is_super_admin(_user_id)
        OR (platform.is_sub_admin(_user_id) AND c.created_by = _user_id)
      )
  );
$$;

ALTER TABLE accadem.guest_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE accadem.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE accadem.areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE accadem.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE accadem.logical_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE accadem.completed_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY conversations_read_anon ON accadem.conversations
  FOR SELECT TO anon
  USING (status = 'active');

CREATE POLICY conversations_read_auth ON accadem.conversations
  FOR SELECT TO authenticated
  USING (
    status = 'active'
    OR platform.is_super_admin(auth.uid())
    OR (platform.is_sub_admin(auth.uid()) AND created_by = auth.uid())
  );

CREATE POLICY conversations_write_super ON accadem.conversations
  FOR ALL TO authenticated
  USING (platform.is_super_admin(auth.uid()))
  WITH CHECK (platform.is_super_admin(auth.uid()));

CREATE POLICY conversations_write_sub ON accadem.conversations
  FOR ALL TO authenticated
  USING (platform.is_sub_admin(auth.uid()) AND created_by = auth.uid())
  WITH CHECK (platform.is_sub_admin(auth.uid()) AND created_by = auth.uid());

CREATE POLICY areas_read_anon ON accadem.areas
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM accadem.conversations c
      WHERE c.id = conversation_id AND c.status = 'active'
    )
  );

CREATE POLICY areas_read_auth ON accadem.areas
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM accadem.conversations c
      WHERE c.id = conversation_id
        AND (
          c.status = 'active'
          OR platform.is_super_admin(auth.uid())
          OR (platform.is_sub_admin(auth.uid()) AND c.created_by = auth.uid())
        )
    )
  );

CREATE POLICY areas_write ON accadem.areas
  FOR ALL TO authenticated
  USING (accadem.can_manage_conversation(auth.uid(), conversation_id))
  WITH CHECK (accadem.can_manage_conversation(auth.uid(), conversation_id));

CREATE POLICY questions_read_anon ON accadem.questions
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM accadem.areas a
      JOIN accadem.conversations c ON c.id = a.conversation_id
      WHERE a.id = area_id AND c.status = 'active'
    )
  );

CREATE POLICY questions_read_auth ON accadem.questions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM accadem.areas a
      JOIN accadem.conversations c ON c.id = a.conversation_id
      WHERE a.id = area_id
        AND (
          c.status = 'active'
          OR platform.is_super_admin(auth.uid())
          OR (platform.is_sub_admin(auth.uid()) AND c.created_by = auth.uid())
        )
    )
  );

CREATE POLICY questions_write ON accadem.questions
  FOR ALL TO authenticated
  USING (
    accadem.can_manage_conversation(
      auth.uid(),
      (SELECT a.conversation_id FROM accadem.areas a WHERE a.id = area_id)
    )
  )
  WITH CHECK (
    accadem.can_manage_conversation(
      auth.uid(),
      (SELECT a.conversation_id FROM accadem.areas a WHERE a.id = area_id)
    )
  );

CREATE POLICY connections_read_anon ON accadem.logical_connections
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM accadem.areas a
      JOIN accadem.conversations c ON c.id = a.conversation_id
      WHERE a.id = area_id AND c.status = 'active'
    )
  );

CREATE POLICY connections_read_auth ON accadem.logical_connections
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM accadem.areas a
      JOIN accadem.conversations c ON c.id = a.conversation_id
      WHERE a.id = area_id
        AND (
          c.status = 'active'
          OR platform.is_super_admin(auth.uid())
          OR (platform.is_sub_admin(auth.uid()) AND c.created_by = auth.uid())
        )
    )
  );

CREATE POLICY connections_write ON accadem.logical_connections
  FOR ALL TO authenticated
  USING (
    accadem.can_manage_conversation(
      auth.uid(),
      (SELECT a.conversation_id FROM accadem.areas a WHERE a.id = area_id)
    )
  )
  WITH CHECK (
    accadem.can_manage_conversation(
      auth.uid(),
      (SELECT a.conversation_id FROM accadem.areas a WHERE a.id = area_id)
    )
  );

CREATE POLICY completed_insert_own ON accadem.completed_conversations
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND guest_session_id IS NULL);

CREATE POLICY completed_read_own ON accadem.completed_conversations
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY completed_super ON accadem.completed_conversations
  FOR ALL TO authenticated
  USING (platform.is_super_admin(auth.uid()))
  WITH CHECK (platform.is_super_admin(auth.uid()));

CREATE POLICY completed_sub_read ON accadem.completed_conversations
  FOR SELECT TO authenticated
  USING (
    platform.is_sub_admin(auth.uid())
    AND conversation_id IS NOT NULL
    AND accadem.can_manage_conversation(auth.uid(), conversation_id)
  );

CREATE POLICY completed_sub_delete ON accadem.completed_conversations
  FOR DELETE TO authenticated
  USING (
    platform.is_sub_admin(auth.uid())
    AND conversation_id IS NOT NULL
    AND accadem.can_manage_conversation(auth.uid(), conversation_id)
  );

REVOKE ALL ON SCHEMA accadem FROM PUBLIC;
GRANT USAGE ON SCHEMA accadem TO anon, authenticated, service_role;

REVOKE ALL ON ALL TABLES IN SCHEMA accadem FROM PUBLIC, anon, authenticated;
GRANT SELECT ON accadem.conversations, accadem.areas, accadem.questions, accadem.logical_connections TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON accadem.conversations, accadem.areas, accadem.questions, accadem.logical_connections TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON accadem.completed_conversations TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA accadem TO service_role;

REVOKE ALL ON FUNCTION accadem.generate_access_code() FROM PUBLIC;
REVOKE ALL ON FUNCTION accadem.set_conversation_defaults() FROM PUBLIC;
REVOKE ALL ON FUNCTION accadem.touch_updated_at() FROM PUBLIC;
REVOKE ALL ON FUNCTION accadem.renumber_areas() FROM PUBLIC;
REVOKE ALL ON FUNCTION accadem.renumber_questions() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION accadem.generate_access_code() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION accadem.set_conversation_defaults() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION accadem.touch_updated_at() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION accadem.renumber_areas() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION accadem.renumber_questions() TO authenticated, service_role;
CREATE FUNCTION accadem.participant_names(_ids uuid[])
RETURNS TABLE (id uuid, nome text, cognome text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = accadem, platform
AS $$
  SELECT p.id, COALESCE(p.first_name, ''), COALESCE(p.last_name, '')
  FROM platform.profiles p
  WHERE p.id = ANY(_ids)
    AND (
      platform.is_super_admin(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM completed_conversations c
        WHERE c.user_id = p.id
          AND c.conversation_id IS NOT NULL
          AND can_manage_conversation(auth.uid(), c.conversation_id)
      )
    );
$$;

REVOKE ALL ON FUNCTION accadem.require_completion_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION accadem.require_completion_owner() TO authenticated, service_role;
REVOKE ALL ON FUNCTION accadem.participant_names(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION accadem.participant_names(uuid[]) TO authenticated, service_role;
REVOKE ALL ON FUNCTION accadem.can_manage_conversation(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION accadem.can_manage_conversation(uuid, uuid) TO authenticated, service_role;

ALTER ROLE authenticator SET pgrst.db_schemas = 'public, storage, graphql_public, platform, accadem';
NOTIFY pgrst, 'reload config';
