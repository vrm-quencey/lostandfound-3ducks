import { supabase } from '../lib/supabase';
import { wrapError } from '../lib/errors';

export const getMessages = async (itemId) => {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('item_id', itemId)
    .order('created_at', { ascending: true });
  if (error) throw wrapError(error);
  return Promise.all(data.map(async message => {
    if (!message.image_path) return message;
    const { data: signed, error: imageError } = await supabase.storage.from('chat-images').createSignedUrl(message.image_path, 3600);
    return { ...message, image_url: imageError ? null : signed.signedUrl };
  }));
};

export const uploadChatImage = async (file, itemId, userId) => {
  if (!file.type.startsWith('image/')) throw new Error('Only image files are allowed.');
  if (file.size > 5 * 1024 * 1024) throw new Error('File too large (max 5 MB).');
  const ext = file.name.split('.').pop();
  const path = `${itemId}/${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage.from('chat-images').upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw wrapError(error);
  return path;
};

export const sendMessage = async (itemId, senderId, receiverId, content, imagePath = null) => {
  const message = {
    item_id: itemId,
    sender_id: senderId,
    receiver_id: receiverId,
    content: content.trim() || (imagePath ? 'Photo attachment' : '')
  };
  if (imagePath) message.image_path = imagePath;
  const { error } = await supabase.from('messages').insert([message]);
  if (error) throw wrapError(error);
};