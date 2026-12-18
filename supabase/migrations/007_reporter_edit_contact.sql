CREATE POLICY "reporters update item contacts"
ON public.item_contacts FOR UPDATE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.items i WHERE i.id = item_id AND i.user_id = auth.uid()
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.items i WHERE i.id = item_id AND i.user_id = auth.uid()
));
