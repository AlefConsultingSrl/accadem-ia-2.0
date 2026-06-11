ALTER TABLE public.conversations
  ALTER COLUMN access_code SET DEFAULT public.generate_access_code();