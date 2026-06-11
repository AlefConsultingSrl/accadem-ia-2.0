-- 1. Update user_role enum: rename 'admin' to 'super_admin' and add 'sub_admin'
ALTER TYPE public.user_role RENAME VALUE 'admin' TO 'super_admin';
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'sub_admin';

-- 2. Add created_by + access_code to conversations
ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS access_code text;

-- 3. Function to generate unique 6-char access code
CREATE OR REPLACE FUNCTION public.generate_access_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  i int;
  exists_already boolean;
BEGIN
  LOOP
    code := '';
    FOR i IN 1..6 LOOP
      code := code || substr(chars, floor(random() * length(chars))::int + 1, 1);
    END LOOP;
    SELECT EXISTS(SELECT 1 FROM public.conversations WHERE access_code = code) INTO exists_already;
    IF NOT exists_already THEN
      RETURN code;
    END IF;
  END LOOP;
END;
$$;

-- 4. Backfill access codes for existing conversations
UPDATE public.conversations
SET access_code = public.generate_access_code()
WHERE access_code IS NULL;

ALTER TABLE public.conversations ALTER COLUMN access_code SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'conversations_access_code_key'
  ) THEN
    ALTER TABLE public.conversations ADD CONSTRAINT conversations_access_code_key UNIQUE (access_code);
  END IF;
END$$;

-- 5. Trigger to auto-set access_code and created_by on insert
CREATE OR REPLACE FUNCTION public.set_conversation_defaults()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.access_code IS NULL OR NEW.access_code = '' THEN
    NEW.access_code := public.generate_access_code();
  END IF;
  IF NEW.created_by IS NULL THEN
    NEW.created_by := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_conversation_defaults ON public.conversations;
CREATE TRIGGER trg_set_conversation_defaults
  BEFORE INSERT ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_conversation_defaults();

-- 6. Helper functions for roles
CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = _user_id AND role::text = 'super_admin'
  )
$$;

-- Redefine is_admin to mean "any admin" (super or sub)
CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = _user_id AND role::text IN ('super_admin', 'sub_admin')
  )
$$;

CREATE OR REPLACE FUNCTION public.can_manage_conversation(_user_id uuid, _conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = _conversation_id
      AND (public.is_super_admin(_user_id) OR c.created_by = _user_id)
  )
$$;

-- 7. Update assign_first_user_admin to assign super_admin
CREATE OR REPLACE FUNCTION public.assign_first_user_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (SELECT COUNT(*) FROM public.users) = 1 THEN
    UPDATE public.users SET role = 'super_admin'::public.user_role WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

-- 8. RLS policies
-- conversations
DROP POLICY IF EXISTS "Admins can manage conversations" ON public.conversations;
CREATE POLICY "Super admin manage all conversations"
  ON public.conversations FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));
CREATE POLICY "Sub admin manage own conversations"
  ON public.conversations FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()) AND created_by = auth.uid())
  WITH CHECK (public.is_admin(auth.uid()) AND created_by = auth.uid());

-- areas
DROP POLICY IF EXISTS "Admins can manage areas" ON public.areas;
CREATE POLICY "Admins manage areas of own conversations"
  ON public.areas FOR ALL TO authenticated
  USING (public.can_manage_conversation(auth.uid(), conversation_id))
  WITH CHECK (public.can_manage_conversation(auth.uid(), conversation_id));

-- questions
DROP POLICY IF EXISTS "Admins can manage questions" ON public.questions;
CREATE POLICY "Admins manage questions of own conversations"
  ON public.questions FOR ALL TO authenticated
  USING (
    public.can_manage_conversation(
      auth.uid(),
      (SELECT a.conversation_id FROM public.areas a WHERE a.id = area_id)
    )
  )
  WITH CHECK (
    public.can_manage_conversation(
      auth.uid(),
      (SELECT a.conversation_id FROM public.areas a WHERE a.id = area_id)
    )
  );

-- logical_connections
DROP POLICY IF EXISTS "Admins can manage logical_connections" ON public.logical_connections;
CREATE POLICY "Admins manage logical_connections of own conversations"
  ON public.logical_connections FOR ALL TO authenticated
  USING (
    public.can_manage_conversation(
      auth.uid(),
      (SELECT a.conversation_id FROM public.areas a WHERE a.id = area_id)
    )
  )
  WITH CHECK (
    public.can_manage_conversation(
      auth.uid(),
      (SELECT a.conversation_id FROM public.areas a WHERE a.id = area_id)
    )
  );

-- completed_conversations
DROP POLICY IF EXISTS "Admins can manage completed" ON public.completed_conversations;
DROP POLICY IF EXISTS "Users can read own or admin reads all" ON public.completed_conversations;
CREATE POLICY "Super admin manage all completed"
  ON public.completed_conversations FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));
CREATE POLICY "Sub admin read completed of own conversations"
  ON public.completed_conversations FOR SELECT TO authenticated
  USING (
    public.is_admin(auth.uid())
    AND conversation_id IS NOT NULL
    AND public.can_manage_conversation(auth.uid(), conversation_id)
  );
CREATE POLICY "Sub admin delete completed of own conversations"
  ON public.completed_conversations FOR DELETE TO authenticated
  USING (
    public.is_admin(auth.uid())
    AND conversation_id IS NOT NULL
    AND public.can_manage_conversation(auth.uid(), conversation_id)
  );
CREATE POLICY "Users read own completed"
  ON public.completed_conversations FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- users: super admin can update other users (for role changes via RPC fallback)
DROP POLICY IF EXISTS "Super admin can update users" ON public.users;
CREATE POLICY "Super admin can update users"
  ON public.users FOR UPDATE TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- 9. RPC to change user role safely
CREATE OR REPLACE FUNCTION public.set_user_role(_target_user_id uuid, _new_role public.user_role)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only super admin can change user roles';
  END IF;
  IF _target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot change your own role';
  END IF;
  UPDATE public.users SET role = _new_role WHERE id = _target_user_id;
END;
$$;