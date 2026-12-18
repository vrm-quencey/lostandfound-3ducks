-- Let the logged-in user update and delete only the items they reported.
DROP POLICY IF EXISTS "Users update own items" ON items;
DROP POLICY IF EXISTS "Users delete own items" ON items;

CREATE POLICY "Users update own items" ON items
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete own items" ON items
  FOR DELETE
  USING (auth.uid() = user_id);
