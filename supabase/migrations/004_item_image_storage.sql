-- The report form uploads optional photos to this public image bucket.
INSERT INTO storage.buckets (id, name, public)
VALUES ('item-images', 'item-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "authenticated users upload item images" ON storage.objects;
CREATE POLICY "authenticated users upload item images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'item-images');

DROP POLICY IF EXISTS "anyone can view item images" ON storage.objects;
CREATE POLICY "anyone can view item images"
ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id = 'item-images');
