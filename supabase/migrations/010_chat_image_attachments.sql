ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS image_path text;

INSERT INTO storage.buckets (id, name, public)
VALUES ('chat-images', 'chat-images', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "chat participants upload images" ON storage.objects;
CREATE POLICY "chat participants upload images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'chat-images'
  AND (storage.foldername(name))[2] = auth.uid()::text
  AND EXISTS (
    SELECT 1 FROM public.items i
    JOIN public.claims c ON c.item_id = i.id
    WHERE i.id::text = (storage.foldername(name))[1]
      AND c.status IN ('pending', 'approved')
      AND (i.user_id = auth.uid() OR c.claimant_id = auth.uid())
  )
);

DROP POLICY IF EXISTS "chat participants read images" ON storage.objects;
CREATE POLICY "chat participants read images"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'chat-images'
  AND EXISTS (
    SELECT 1 FROM public.messages m
    WHERE m.image_path = name
      AND (m.sender_id = auth.uid() OR m.receiver_id = auth.uid())
  )
);
