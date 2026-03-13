-- Create enums
CREATE TYPE public.user_role AS ENUM ('admin', 'guest');
CREATE TYPE public.conversation_status AS ENUM ('active', 'freezed');

-- Users (profile table linked to auth.users)
CREATE TABLE public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  nome TEXT NOT NULL,
  cognome TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'guest',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Conversations
CREATE TABLE public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT UNIQUE NOT NULL,
  status conversation_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Areas
CREATE TABLE public.areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  numero_area INT NOT NULL,
  contenuto_testo TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Questions
CREATE TABLE public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  area_id UUID NOT NULL REFERENCES public.areas(id) ON DELETE CASCADE,
  numero_domanda INT NOT NULL,
  contenuto_testo TEXT NOT NULL,
  is_freezed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Logical connections
CREATE TABLE public.logical_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  area_id UUID NOT NULL REFERENCES public.areas(id) ON DELETE CASCADE,
  question_from_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  question_to_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  logic_text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Completed conversations
CREATE TABLE public.completed_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  full_transcript JSONB,
  filename TEXT,
  completed_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logical_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.completed_conversations ENABLE ROW LEVEL SECURITY;

-- Security definer function for admin check
CREATE OR REPLACE FUNCTION public.is_admin(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users WHERE id = _user_id AND role = 'admin'
  )
$$;

-- RLS Policies: Users
CREATE POLICY "Users can read all profiles" ON public.users FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update own profile" ON public.users FOR UPDATE TO authenticated USING (id = auth.uid());
CREATE POLICY "Users can insert own profile" ON public.users FOR INSERT TO authenticated WITH CHECK (id = auth.uid());

-- RLS Policies: Conversations
CREATE POLICY "Admins can manage conversations" ON public.conversations FOR ALL TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "Guests can read conversations" ON public.conversations FOR SELECT TO authenticated USING (true);

-- RLS Policies: Areas
CREATE POLICY "Admins can manage areas" ON public.areas FOR ALL TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "Authenticated can read areas" ON public.areas FOR SELECT TO authenticated USING (true);

-- RLS Policies: Questions
CREATE POLICY "Admins can manage questions" ON public.questions FOR ALL TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "Authenticated can read questions" ON public.questions FOR SELECT TO authenticated USING (true);

-- RLS Policies: Logical connections
CREATE POLICY "Admins can manage logical_connections" ON public.logical_connections FOR ALL TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "Authenticated can read logical_connections" ON public.logical_connections FOR SELECT TO authenticated USING (true);

-- RLS Policies: Completed conversations
CREATE POLICY "Users can insert own completed" ON public.completed_conversations FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can read own or admin reads all" ON public.completed_conversations FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "Admins can manage completed" ON public.completed_conversations FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

-- Trigger: Renumber areas after deletion
CREATE OR REPLACE FUNCTION public.renumber_areas()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  WITH numbered AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY numero_area) AS new_numero
    FROM public.areas
    WHERE conversation_id = OLD.conversation_id
  )
  UPDATE public.areas SET numero_area = numbered.new_numero
  FROM numbered WHERE areas.id = numbered.id;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trigger_renumber_areas
AFTER DELETE ON public.areas
FOR EACH ROW
EXECUTE FUNCTION public.renumber_areas();

-- Trigger: Renumber questions after deletion
CREATE OR REPLACE FUNCTION public.renumber_questions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  WITH numbered AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY numero_domanda) AS new_numero
    FROM public.questions
    WHERE area_id = OLD.area_id
  )
  UPDATE public.questions SET numero_domanda = numbered.new_numero
  FROM numbered WHERE questions.id = numbered.id;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trigger_renumber_questions
AFTER DELETE ON public.questions
FOR EACH ROW
EXECUTE FUNCTION public.renumber_questions();

-- Trigger: Auto-assign first user as admin
CREATE OR REPLACE FUNCTION public.assign_first_user_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (SELECT COUNT(*) FROM public.users) = 1 THEN
    UPDATE public.users SET role = 'admin' WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_assign_first_admin
AFTER INSERT ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.assign_first_user_admin();

-- Trigger: Auto-update updated_at on conversations
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_conversations_updated_at
BEFORE UPDATE ON public.conversations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();