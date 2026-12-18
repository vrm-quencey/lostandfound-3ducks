import { supabase } from '../lib/supabase';
import { wrapError } from '../lib/errors';

export const listItems = async ({ search = '', status = 'all', category = 'all' } = {}) => {
  let query = supabase.from('items').select('*').order('created_at', { ascending: false });
  if (status !== 'all') query = query.eq('status', status);
  if (category !== 'all') query = query.eq('category', category);

  const safe = String(search).replace(/[(),:"'\\%*]/g, ' ').replace(/\s+/g, ' ').trim();
  if (safe) {
    query = query.or(`title.ilike.%${safe}%,description.ilike.%${safe}%,location.ilike.%${safe}%`);
  }

  const { data, error } = await query;
  if (error) throw wrapError(error);
  return data;
};

export const findDuplicateItem = async (candidate) => {
  const { data, error } = await supabase.from('items')
    .select('id,title,status,category,location,date_occurred')
    .eq('status', candidate.status)
    .limit(1000);
  if (error) throw wrapError(error);
  const normalize = value => (value || '').trim().toLowerCase();
  return data.find(item => item.id !== candidate.id
    && normalize(item.title) === normalize(candidate.title)
    && normalize(item.category) === normalize(candidate.category)
    && normalize(item.location) === normalize(candidate.location)
    && (item.date_occurred || null) === (candidate.date_occurred || null)) || null;
};

export const getItemContact = async (itemId) => {
  const { data, error } = await supabase.from('item_contacts').select('contact_info').eq('item_id', itemId).maybeSingle();
  if (error) throw wrapError(error);
  return data?.contact_info || null;
};

export const createItem = async (item) => {
  if (!item.title || item.title.length > 100) throw new Error('Invalid title');
  const { contact_info, ...record } = item;
  const { data, error } = await supabase.from('items').insert(record).select().single();
  if (error?.code === '23505') throw new Error('A matching report already exists. Check Records before submitting again.');
  if (error) throw wrapError(error);
  if (contact_info) {
    const { error: contactError } = await supabase.from('item_contacts').insert({ item_id: data.id, contact_info });
    if (contactError) throw wrapError(contactError);
  }
  return data;
};

export const updateItem = async (id, updates) => {
  const { contact_info, ...itemUpdates } = updates;
  const { data, error } = await supabase.from('items').update(itemUpdates).eq('id', id).select().single();
  if (error) throw wrapError(error);
  if (contact_info !== undefined) {
    const { error: contactError } = await supabase.from('item_contacts').upsert(
      { item_id: id, contact_info },
      { onConflict: 'item_id' },
    );
    if (contactError) throw wrapError(contactError);
  }
  return data;
};

export const deleteItem = async (id) => {
  const { error } = await supabase.from('items').delete().eq('id', id);
  if (error) throw wrapError(error);
};

export const claimItem = async (id, userId, answer, proofImagePath = null) => {
  const { data, error } = await supabase.from('claims').insert({
    item_id: id,
    claimant_id: userId,
    verification_answer: answer,
    proof_image_path: proofImagePath
  }).select().single();
  if (error) throw wrapError(error);
  return data;
};

export const reviewClaim = async (claimId, status) => {
  const { error } = await supabase.from('claims').update({ status }).eq('id', claimId);
  if (error) throw wrapError(error);
};

export const getClaims = async (itemId) => {
  const { data, error } = await supabase.from('claims').select('*').eq('item_id', itemId).order('created_at', { ascending: false });
  if (error) throw wrapError(error);
  return Promise.all(data.map(async claim => {
    if (!claim.proof_image_path) return claim;
    const { data: signed, error: imageError } = await supabase.storage.from('claim-proofs').createSignedUrl(claim.proof_image_path, 3600);
    return { ...claim, proof_image_url: imageError ? null : signed.signedUrl };
  }));
};

export const uploadClaimProof = async (file, itemId, userId) => {
  if (!file.type.startsWith('image/')) throw new Error('Only image files are allowed.');
  if (file.size > 5 * 1024 * 1024) throw new Error('File too large (max 5 MB).');
  const ext = file.name.split('.').pop();
  const path = `${itemId}/${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage.from('claim-proofs').upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw wrapError(error);
  return path;
};

export const uploadImage = async (file) => {
  if (!file.type.startsWith('image/')) throw new Error('Only image files are allowed.');
  if (file.size > 5 * 1024 * 1024) throw new Error('File too large (max 5 MB).');
  const ext = file.name.split('.').pop();
  const name = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage.from('item-images').upload(name, file, { cacheControl: '3600', upsert: false, contentType: file.type });
  if (error) throw wrapError(error);
  return supabase.storage.from('item-images').getPublicUrl(name).data.publicUrl;
};

export const markAsReturned = async (id) => updateItem(id, { status: 'returned' });

export const getPotentialMatches = async (item) => {
  const { data, error } = await supabase.from('items')
    .select('id,title,description,category,location,date_occurred,image_url,status')
    .eq('status', item.status === 'lost' ? 'found' : 'lost')
    .eq('category', item.category)
    .limit(100);
  if (error) throw wrapError(error);
  const words = (item.title || '').toLowerCase().split(/\W+/).filter(w => w.length > 2);
  const daysApart = (date) => date && item.date_occurred ? Math.abs(new Date(date) - new Date(item.date_occurred)) / 86400000 : Infinity;
  return data
    .filter(candidate => daysApart(candidate.date_occurred) <= 14 || !item.date_occurred || !candidate.date_occurred)
    .map(candidate => ({
      ...candidate,
      score: words.filter(w => candidate.title.toLowerCase().includes(w) || candidate.location?.toLowerCase().includes(w)).length
        + (candidate.location?.toLowerCase() === item.location?.toLowerCase() ? 2 : 0)
        + (daysApart(candidate.date_occurred) <= 7 ? 1 : 0)
    }))
    .filter(candidate => candidate.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
};