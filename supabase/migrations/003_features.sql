-- Feature fields and private contact data.
ALTER TABLE public.items ADD COLUMN IF NOT EXISTS category text DEFAULT 'Others';
ALTER TABLE public.items ADD COLUMN IF NOT EXISTS location text;
ALTER TABLE public.items ADD COLUMN IF NOT EXISTS date_occurred date;
ALTER TABLE public.items ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE public.items ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.items ADD COLUMN IF NOT EXISTS claim_status text;
ALTER TABLE public.items ADD COLUMN IF NOT EXISTS claimed_by uuid REFERENCES auth.users(id);
CREATE TABLE IF NOT EXISTS public.item_contacts (
  item_id uuid PRIMARY KEY REFERENCES public.items(id) ON DELETE CASCADE,
  contact_info text NOT NULL
);
ALTER TABLE public.item_contacts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "contact parties can read" ON public.item_contacts;
CREATE POLICY "reporters add item contacts" ON public.item_contacts FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.items i WHERE i.id=item_id AND i.user_id=auth.uid()));
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='items' AND column_name='contact_info') THEN
    INSERT INTO public.item_contacts(item_id,contact_info) SELECT id,contact_info FROM public.items WHERE contact_info IS NOT NULL ON CONFLICT (item_id) DO NOTHING;
    ALTER TABLE public.items DROP COLUMN contact_info;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  claimant_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  verification_answer text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(item_id, claimant_id)
);
CREATE POLICY "contact parties can read" ON public.item_contacts FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.items i WHERE i.id=item_id AND i.user_id=auth.uid()) OR EXISTS (SELECT 1 FROM public.claims c WHERE c.item_id=item_id AND c.claimant_id=auth.uid() AND c.status <> 'rejected'));
ALTER TABLE public.items ADD COLUMN IF NOT EXISTS verification_question text;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can update their own items" ON public.items;
DROP POLICY IF EXISTS "Users update own items" ON public.items;
DROP POLICY IF EXISTS "Users can delete their own items" ON public.items;
DROP POLICY IF EXISTS "Users delete own items" ON public.items;
CREATE POLICY "reporters update own items" ON public.items FOR UPDATE TO authenticated USING (auth.uid()=user_id) WITH CHECK (auth.uid()=user_id);
CREATE POLICY "reporters delete own items" ON public.items FOR DELETE TO authenticated USING (auth.uid()=user_id);
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "claim parties read claims" ON public.claims FOR SELECT TO authenticated USING (
  claimant_id=auth.uid() OR EXISTS (SELECT 1 FROM public.items i WHERE i.id=item_id AND i.user_id=auth.uid()));
CREATE POLICY "users submit own claims" ON public.claims FOR INSERT TO authenticated WITH CHECK (claimant_id=auth.uid());
CREATE POLICY "reporters review claims" ON public.claims FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.items i WHERE i.id=item_id AND i.user_id=auth.uid())) WITH CHECK (status IN ('approved','rejected'));

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_id uuid REFERENCES public.items(id) ON DELETE CASCADE, kind text NOT NULL, message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), read_at timestamptz
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read own notifications" ON public.notifications FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE POLICY "users mark own notifications" ON public.notifications FOR UPDATE TO authenticated USING (user_id=auth.uid()) WITH CHECK (user_id=auth.uid());

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (length(trim(content)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "chat parties read messages" ON public.messages FOR SELECT TO authenticated USING (
  sender_id=auth.uid() OR receiver_id=auth.uid());
CREATE POLICY "chat participants send messages" ON public.messages FOR INSERT TO authenticated WITH CHECK (
  sender_id=auth.uid() AND EXISTS (
    SELECT 1 FROM public.items i WHERE i.id=item_id AND (
      i.user_id=auth.uid() OR EXISTS (SELECT 1 FROM public.claims c WHERE c.item_id=i.id AND c.claimant_id=auth.uid() AND c.status='approved')
    ) AND (receiver_id=i.user_id OR receiver_id=i.claimed_by)
  ));

CREATE OR REPLACE FUNCTION public.notify_claim() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE reporter uuid; item_title text;
BEGIN
 SELECT user_id,title INTO reporter,item_title FROM items WHERE id=NEW.item_id;
 INSERT INTO notifications(user_id,item_id,kind,message) VALUES(reporter,NEW.item_id,'claim','New claim on '||item_title);
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS claims_notify_reporter ON public.claims;
CREATE TRIGGER claims_notify_reporter AFTER INSERT ON public.claims FOR EACH ROW EXECUTE FUNCTION public.notify_claim();
CREATE OR REPLACE FUNCTION public.sync_approved_claim() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NEW.status='approved' THEN
    UPDATE public.items SET claimed_by=NEW.claimant_id, claim_status='approved' WHERE id=NEW.item_id;
  ELSIF OLD.status='approved' AND NEW.status='rejected' THEN
    UPDATE public.items SET claimed_by=NULL, claim_status=NULL WHERE id=NEW.item_id;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS claims_sync_item ON public.claims;
CREATE TRIGGER claims_sync_item AFTER UPDATE OF status ON public.claims FOR EACH ROW EXECUTE FUNCTION public.sync_approved_claim();

CREATE OR REPLACE FUNCTION public.notify_message() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE item_title text;
BEGIN
 SELECT title INTO item_title FROM items WHERE id=NEW.item_id;
 INSERT INTO notifications(user_id,item_id,kind,message) VALUES(NEW.receiver_id,NEW.item_id,'message','New chat message about '||item_title);
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS messages_notify_receiver ON public.messages;
CREATE TRIGGER messages_notify_receiver AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.notify_message();

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
