CREATE OR REPLACE FUNCTION public.prevent_duplicate_item_report()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  duplicate_key text;
BEGIN
  IF NEW.status IN ('lost', 'found') THEN
    duplicate_key := concat_ws(chr(31),
      lower(btrim(coalesce(NEW.title, ''))),
      lower(btrim(coalesce(NEW.category, ''))),
      lower(btrim(coalesce(NEW.location, ''))),
      coalesce(NEW.date_occurred::text, '')
    );
    PERFORM pg_advisory_xact_lock(hashtext(duplicate_key));

    IF EXISTS (
      SELECT 1 FROM public.items i
      WHERE i.id IS DISTINCT FROM NEW.id
        AND i.status = NEW.status
        AND lower(btrim(coalesce(i.title, ''))) = lower(btrim(coalesce(NEW.title, '')))
        AND lower(btrim(coalesce(i.category, ''))) = lower(btrim(coalesce(NEW.category, '')))
        AND lower(btrim(coalesce(i.location, ''))) = lower(btrim(coalesce(NEW.location, '')))
        AND i.date_occurred IS NOT DISTINCT FROM NEW.date_occurred
    ) THEN
      RAISE EXCEPTION 'A matching report already exists. Check Records before submitting again.'
        USING ERRCODE = '23505';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_duplicate_item_report ON public.items;
CREATE TRIGGER prevent_duplicate_item_report
BEFORE INSERT OR UPDATE OF title, status, category, location, date_occurred
ON public.items
FOR EACH ROW EXECUTE FUNCTION public.prevent_duplicate_item_report();
