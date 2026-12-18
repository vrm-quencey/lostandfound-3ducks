CREATE OR REPLACE FUNCTION public.get_stats()
RETURNS json
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT json_build_object(
    'total_items', (SELECT count(*) FROM public.items),
    'open_items', (SELECT count(*) FROM public.items WHERE status IN ('lost', 'found')),
    'returned_items', (SELECT count(*) FROM public.items WHERE status = 'returned'),
    'pending_claims', (SELECT count(*) FROM public.claims WHERE status = 'pending')
  );
$$;

REVOKE ALL ON FUNCTION public.get_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_stats() TO authenticated;
