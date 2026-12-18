import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config';
import { wrapError } from '../lib/errors';

export const getGraphQLItems = async () => {
  const url = `${SUPABASE_URL}/graphql/v1`;
  const query = `query { itemsCollection(first: 5) { edges { node { id title status } } } }`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query })
  });
  if (!res.ok) throw wrapError(new Error(`GraphQL Failed (${res.status})`));
  return res.json();
};