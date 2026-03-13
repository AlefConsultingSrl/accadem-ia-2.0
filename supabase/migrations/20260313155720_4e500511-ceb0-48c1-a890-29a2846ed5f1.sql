ALTER TABLE public.completed_conversations
  ALTER COLUMN conversation_id DROP NOT NULL;

ALTER TABLE public.completed_conversations
  DROP CONSTRAINT completed_conversations_conversation_id_fkey;

ALTER TABLE public.completed_conversations
  ADD CONSTRAINT completed_conversations_conversation_id_fkey
  FOREIGN KEY (conversation_id) REFERENCES public.conversations(id)
  ON DELETE SET NULL;