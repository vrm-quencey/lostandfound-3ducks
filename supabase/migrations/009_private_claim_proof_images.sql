ALTER TABLE public.claims ADD COLUMN IF NOT EXISTS proof_image_path text;

INSERT INTO storage.buckets (id, name, public)
VALUES ('claim-proofs', 'claim-proofs', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "claimants upload proof images" ON storage.objects;
CREATE POLICY "claimants upload proof images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'claim-proofs'
  AND (storage.foldername(name))[2] = auth.uid()::text
  AND EXISTS (
    SELECT 1 FROM public.items i
    WHERE i.id::text = (storage.foldername(name))[1]
      AND i.user_id <> auth.uid()
  )
);

DROP POLICY IF EXISTS "claim parties read proof images" ON storage.objects;
CREATE POLICY "claim parties read proof images"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'claim-proofs'
  AND EXISTS (
    SELECT 1
    FROM public.claims c
    JOIN public.items i ON i.id = c.item_id
    WHERE c.proof_image_path = name
      AND c.item_id::text = (storage.foldername(name))[1]
      AND c.claimant_id::text = (storage.foldername(name))[2]
      AND (c.claimant_id = auth.uid() OR i.user_id = auth.uid())
  )
);
