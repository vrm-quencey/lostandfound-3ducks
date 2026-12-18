import { useState, useEffect } from 'react';
import { getMessages, sendMessage, uploadChatImage } from '../services/chat';
import { supabase } from '../lib/supabase';
import { friendly } from '../lib/errors';

export default function ChatModal({ item, session, onClose, otherUserId }) {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [loadError, setLoadError] = useState('');
  const receiverId = otherUserId || (session.user.id === item.user_id ? item.claimed_by : item.user_id);

  const fetchMsgs = async () => {
    try {
      const data = await getMessages(item.id);
      setMessages(data);
    } catch (err) { setLoadError(friendly(err)); }
  };

  useEffect(() => {
    fetchMsgs();
    const subscription = supabase
      .channel('custom-chat-channel')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        if (payload.new.item_id === item.id) fetchMsgs();
      })
      .subscribe();
    return () => { supabase.removeChannel(subscription); };
  }, [item.id]);

  const handleSend = async (e) => {
    e.preventDefault();
    if ((!newMessage.trim() && !imageFile) || !receiverId) return;
    setSending(true);
    try {
      const imagePath = imageFile ? await uploadChatImage(imageFile, item.id, session.user.id) : null;
      await sendMessage(item.id, session.user.id, receiverId, newMessage, imagePath);
      setNewMessage(''); setImageFile(null);
    } catch (err) { alert(friendly(err)); }
    finally { setSending(false); }
  };

  return (
    <div className="chat-modal-overlay">
      <div className="glass chat-modal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--glass-border)', paddingBottom: '10px', marginBottom: '10px' }}>
          <h3 style={{ margin: 0 }}>Chat: {item.title}</h3>
          <button onClick={onClose} className="btn btn-danger btn-sm">Close</button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '15px' }}>
          {loadError && <p role="alert" style={{ color: '#fca5a5' }}>Could not load chat: {loadError}</p>}
          {messages.length === 0 && (
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: '20px' }}>
              {receiverId
                ? 'No messages yet. Start the conversation.'
                : 'This chat is ready! You can communicate with the other user once they respond to your report.'}
            </p>
          )}
          {messages.map(msg => (
            <div key={msg.id} style={{
              alignSelf: msg.sender_id === session.user.id ? 'flex-end' : 'flex-start',
              background: msg.sender_id === session.user.id ? 'var(--csu-gold)' : 'rgba(255,255,255,0.1)',
              color: msg.sender_id === session.user.id ? 'var(--bg-dark)' : 'white',
              padding: '8px 12px', borderRadius: '12px', maxWidth: '80%',
              fontWeight: msg.sender_id === session.user.id ? '600' : '400'
            }}>
              {msg.content !== 'Photo attachment' && msg.content}
              {msg.image_url && <a href={msg.image_url} target="_blank" rel="noreferrer"><img className="chat-message-image" src={msg.image_url} alt="Chat attachment" /></a>}
            </div>
          ))}
        </div>
        <form onSubmit={handleSend} className="chat-composer">
          <input
            type="text"
            value={newMessage}
            onChange={e => setNewMessage(e.target.value)}
            placeholder={receiverId ? 'Type a message...' : 'Waiting for the other user to respond...'}
            style={{ margin: 0 }}
            disabled={!receiverId || sending}
          />
          <label className={`chat-image-button ${!receiverId || sending ? 'disabled' : ''}`} title="Attach an image">
            📎<input type="file" accept="image/*" disabled={!receiverId || sending} onChange={e => setImageFile(e.target.files?.[0] || null)} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={!receiverId || sending || (!newMessage.trim() && !imageFile)}>{sending ? 'Sending…' : 'Send'}</button>
        </form>
        {imageFile && <p className="chat-attachment-name">Attached: {imageFile.name} <button type="button" onClick={() => setImageFile(null)}>Remove</button></p>}
      </div>
    </div>
  );
}