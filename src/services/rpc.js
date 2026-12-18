import { supabase } from '../lib/supabase';
import { wrapError } from '../lib/errors';

export const getStats = async () => {
  const { data, error } = await supabase.rpc('get_stats');
  if (error) throw wrapError(error);
  return data;
};