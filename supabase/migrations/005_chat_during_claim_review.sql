DROP POLICY IF EXISTS "chat participants send messages" ON public.messages;
CREATE POLICY "chat participants send messages"
ON public.messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.items i
    WHERE i.id = item_id
      AND (
        (i.user_id = auth.uid() AND EXISTS (
          SELECT 1 FROM public.claims c
          WHERE c.item_id = i.id AND c.claimant_id = receiver_id AND c.status IN ('pending', 'approved')
        ))
        OR
        (receiver_id = i.user_id AND EXISTS (
          SELECT 1 FROM public.claims c
          WHERE c.item_id = i.id AND c.claimant_id = auth.uid() AND c.status IN ('pending', 'approved')
        ))
      )
  )
);

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
