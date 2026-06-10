-- Add guest identification columns to users
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS ip_hash text,
  ADD COLUMN IF NOT EXISTS is_guest boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_users_ip_hash ON public.users(ip_hash);