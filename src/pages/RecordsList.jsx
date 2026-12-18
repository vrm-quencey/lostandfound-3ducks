import { useEffect, useState } from 'react';
import { listItems, deleteItem, updateItem, claimItem, markAsReturned, getItemContact, getClaims, reviewClaim, uploadClaimProof } from '../services/rest';
import ChatModal from '../components/ChatModal';
import { friendly } from '../lib/errors';

export default function RecordsList({ session }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [editingItem, setEditingItem] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [chatTarget, setChatTarget] = useState(null);
  const [contacts, setContacts] = useState({});
  const [claims, setClaims] = useState({});
  const [claimTarget, setClaimTarget] = useState(null);
  const [claimAnswer, setClaimAnswer] = useState('');
  const [claimProofImage, setClaimProofImage] = useState(null);
  const [myClaimIds, setMyClaimIds] = useState(() => new Set());
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchItems = () => {
    setLoading(true);
    return listItems({ search, status: filterStatus, category: filterCategory })
      .then(async (data) => {
        setItems(data);
        const [contactRows, claimRows] = await Promise.all([
          Promise.all(data.map(async item => [item.id, await getItemContact(item.id).catch(() => null)])),
          Promise.all(data.map(async item => [item.id, await getClaims(item.id).catch(() => [])]))
        ]);
        setContacts(Object.fromEntries(contactRows));
        setClaims(Object.fromEntries(claimRows));
      })
      .catch((err) => setFeedbackMessage(friendly(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchItems(); }, [search, filterStatus, filterCategory]);

  const handleDelete = async (id) => {
    try {
      await deleteItem(id);
      setDeleteTarget(null);
      fetchItems();
      setFeedbackMessage('Item deleted successfully.');
    } catch (err) {
      setDeleteTarget(null);
      setFeedbackMessage(friendly(err));
    }
  };

  const handleClaim = async (event) => {
    event.preventDefault();
    if (!claimTarget || !claimAnswer.trim()) return;
    try {
      const claimedItem = claimTarget;
      const proofPath = claimProofImage ? await uploadClaimProof(claimProofImage, claimedItem.id, session.user.id) : null;
      await claimItem(claimedItem.id, session.user.id, claimAnswer.trim(), proofPath);
      setMyClaimIds(current => new Set(current).add(claimedItem.id));
      setClaimTarget(null);
      setClaimAnswer('');
      setClaimProofImage(null);
      await fetchItems();
      setChatTarget({ item: claimedItem, otherUserId: claimedItem.user_id });
    } catch (err) { alert(friendly(err)); }
  };

  const getClaimQuestion = (item) => {
    const savedQuestion = item.verification_question?.trim();
    if (savedQuestion && !['none', 'null'].includes(savedQuestion.toLowerCase())) return savedQuestion;
    return item.status === 'lost'
      ? 'Where did you find this item? Share a detail that can help the reporter verify it.'
      : 'Describe a detail that proves this item belongs to you.';
  };

  const handleReview = async (claim, status) => {
    try { await reviewClaim(claim.id, status); fetchItems(); }
    catch (err) { alert(friendly(err)); }
  };

  const handleMarkReturned = async (id) => {
    try {
      await markAsReturned(id);
      await fetchItems();
      setFeedbackMessage('Item marked as returned.');
    } catch (err) { setFeedbackMessage(friendly(err)); }
  };

  const openEditModal = (item) => {
    setEditingItem(item.id);
    setEditForm({
      title: item.title,
      description: item.description,
      location: item.location,
      contact_info: contacts[item.id] || '',
      category: item.category || 'Others',
      status: item.status
    });
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await updateItem(editingItem, editForm);
      setEditingItem(null);
      fetchItems();
      setFeedbackMessage('Item changes saved successfully.');
    } catch (err) { alert(friendly(err)); }
  };

  const filteredItems = items.filter(item => {
    const matchesSearch = item.title.toLowerCase().includes(search.toLowerCase()) ||
                          item.description.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = filterStatus === 'all' || item.status === filterStatus;
    const matchesCategory = filterCategory === 'all' || item.category === filterCategory;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  return (
    <section>
      <h2 style={{ marginBottom: '1.5rem' }}>All Reported Items</h2>
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
        <input type="text" placeholder="🔍 Search items..." value={search} onChange={e => setSearch(e.target.value)} style={{ flex: '1 1 300px', margin: 0 }} />
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ flex: '1 1 150px', margin: 0 }}>
          <option value="all">All Status</option>
          <option value="lost">Lost</option>
          <option value="found">Found</option>
          <option value="returned">Returned</option>
        </select>
        <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)} style={{ flex: '1 1 150px', margin: 0 }}>
          <option value="all">All Categories</option>
          <option value="Electronics">Electronics</option>
          <option value="ID/Cards">ID / Cards</option>
          <option value="Bags/Wallets">Bags / Wallets</option>
          <option value="Clothing">Clothing</option>
          <option value="Others">Others</option>
        </select>
      </div>

      {chatTarget && (
        <ChatModal
          item={chatTarget.item}
          otherUserId={chatTarget.otherUserId}
          session={session}
          onClose={() => setChatTarget(null)}
        />
      )}

      {feedbackMessage && (
        <div className="feedback-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setFeedbackMessage(''); }}>
          <div className="glass feedback-card" role="alertdialog" aria-modal="true">
            <div className="feedback-check" aria-hidden="true">✓</div>
            <h3>Done</h3>
            <p>{feedbackMessage}</p>
            <button className="btn btn-primary" onClick={() => setFeedbackMessage('')}>OK</button>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="feedback-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setDeleteTarget(null); }}>
          <div className="glass feedback-card" role="alertdialog" aria-modal="true">
            <h3>Delete this item?</h3>
            <p>This will permanently remove “{deleteTarget.title}”.</p>
            <div className="confirm-actions">
              <button className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => handleDelete(deleteTarget.id)}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {editingItem && (
        <div className="edit-modal-overlay">
          <div className="glass edit-modal-card">
            <h3 className="edit-modal-title">Edit Item</h3>
            <form className="edit-item-form" onSubmit={handleUpdate}>
              <div className="form-group"><label>Title</label><input type="text" value={editForm.title} onChange={e => setEditForm({ ...editForm, title: e.target.value })} required /></div>
              <div className="form-group"><label>Description</label><textarea value={editForm.description} onChange={e => setEditForm({ ...editForm, description: e.target.value })} rows="2" required /></div>
              <div className="form-group"><label>Location</label><input type="text" value={editForm.location} onChange={e => setEditForm({ ...editForm, location: e.target.value })} required /></div>
              <div className="form-group"><label>Phone / Contact Number</label><input type="tel" value={editForm.contact_info || ''} onChange={e => setEditForm({ ...editForm, contact_info: e.target.value })} placeholder="Enter a contact number" required /></div>
              <div className="edit-form-grid">
                <div className="form-group">
                  <label>Category</label>
                  <select value={editForm.category} onChange={e => setEditForm({ ...editForm, category: e.target.value })}>
                    <option value="Electronics">Electronics</option>
                    <option value="ID/Cards">ID / Cards</option>
                    <option value="Bags/Wallets">Bags / Wallets</option>
                    <option value="Clothing">Clothing</option>
                    <option value="Others">Others</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Status</label>
                  <select value={editForm.status} onChange={e => setEditForm({ ...editForm, status: e.target.value })}>
                    <option value="lost">Lost</option>
                    <option value="found">Found</option>
                    <option value="returned">Returned</option>
                  </select>
                </div>
              </div>
              <div className="edit-modal-actions">
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Save Changes</button>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingItem(null)} style={{ flex: 1 }}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {claimTarget && (
        <div className="edit-modal-overlay" onMouseDown={event => { if (event.target === event.currentTarget) { setClaimTarget(null); setClaimAnswer(''); setClaimProofImage(null); } }}>
          <div className="glass claim-modal-card" role="dialog" aria-modal="true">
            <h3>Respond about {claimTarget.title}</h3>
            <p>{getClaimQuestion(claimTarget)}</p>
            <form onSubmit={handleClaim}>
              <textarea value={claimAnswer} onChange={event => setClaimAnswer(event.target.value)} rows="3" maxLength="500" placeholder="Enter your answer" required autoFocus />
              <label className="claim-proof-label" htmlFor="claim-proof-image">Photo proof (optional)</label>
              <input id="claim-proof-image" type="file" accept="image/*" onChange={event => setClaimProofImage(event.target.files?.[0] || null)} />
              {claimProofImage && <p className="claim-proof-selected">Selected: {claimProofImage.name}</p>}
              <div className="edit-modal-actions">
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Submit response</button>
                <button type="button" className="btn btn-secondary" onClick={() => { setClaimTarget(null); setClaimAnswer(''); setClaimProofImage(null); }}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: '3rem' }}>Loading items...</p>
      ) : filteredItems.length === 0 ? (
        <div className="glass" style={{ textAlign: 'center', padding: '3rem' }}>
          <p style={{ color: 'var(--text-muted)' }}>No items found matching your search.</p>
        </div>
      ) : (
        <div className="grid">
          {filteredItems.map(item => {
            const isOwner = session?.user?.id === item.user_id;
            const activeClaim = (claims[item.id] || []).find(claim => claim.status === 'pending' || claim.status === 'approved');
            return (
              <div key={item.id} className="card glass">
                {item.image_url ? (
                  <img src={item.image_url} alt={item.title} />
                ) : (
                  <div style={{ height: '200px', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>No Image</div>
                )}
                <div className="card-content">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span style={{ background: 'rgba(59, 130, 246, 0.2)', color: '#60a5fa', padding: '2px 8px', borderRadius: '10px', fontSize: '12px' }}>{item.category || 'Others'}</span>
                    <span className={`badge badge-${item.status}`}>{item.status}</span>
                  </div>
                  <h3 style={{ margin: '0 0 10px 0' }}>{item.title}</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', flex: 1 }}>{item.description}</p>
                  <div style={{ fontSize: '13px', color: '#cbd5e1', borderTop: '1px solid var(--glass-border)', paddingTop: '10px', marginTop: '10px' }}>
                    <p style={{ margin: '5px 0' }}>📍 <strong>Loc:</strong> {item.location}</p>
                    <p style={{ margin: '5px 0' }}>📞 <strong>Contact:</strong> {contacts[item.id] ? <span>{contacts[item.id]}</span> : <span style={{ color: '#f59e0b' }}>🔒 Hidden (claim to view)</span>}</p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '15px', flexWrap: 'wrap' }}>
                    {isOwner ? (
                      <>
                        {(claims[item.id] || []).map(claim => (
                          <div key={claim.id} className="claim-answer-bubble">
                            <strong>Claim answer</strong>
                            <p>{claim.verification_answer}</p>
                            {claim.proof_image_url && (
                              <a href={claim.proof_image_url} target="_blank" rel="noreferrer">
                                <img className="claim-proof-preview" src={claim.proof_image_url} alt="Claimant's proof" />
                              </a>
                            )}
                            <div className="claim-review-actions">
                              {claim.status === 'pending' ? (
                                <>
                                  <button onClick={() => handleReview(claim, 'approved')} className="btn btn-primary btn-sm">Approve</button>
                                  <button onClick={() => handleReview(claim, 'rejected')} className="btn btn-danger btn-sm">Reject</button>
                                </>
                              ) : <span>Claim {claim.status}</span>}
                              {claim.status === 'approved' && item.status !== 'returned' && (
                                <button onClick={() => handleMarkReturned(item.id)} className="btn btn-primary btn-sm">Mark as Returned</button>
                              )}
                            </div>
                          </div>
                        ))}
                        <button onClick={() => openEditModal(item)} className="btn btn-secondary btn-sm" style={{ flex: 1 }}>Edit</button>
                        <button onClick={() => setDeleteTarget(item)} className="btn btn-danger btn-sm" style={{ flex: 1 }}>Delete</button>
                        <button onClick={() => setChatTarget({ item, otherUserId: activeClaim?.claimant_id || item.claimed_by })} className="btn btn-primary btn-sm" style={{ flex: 1 }}>💬 Chat</button>
                      </>
                    ) : (
                      <>
                        {item.status !== 'returned' && !(claims[item.id] || []).some(claim => claim.claimant_id === session.user.id) && !myClaimIds.has(item.id) && (
                          <button onClick={() => { setClaimTarget(item); setClaimAnswer(''); setClaimProofImage(null); }} className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                            {item.status === 'lost' ? 'I Found This' : 'Claim Item'}
                          </button>
                        )}
                        {(myClaimIds.has(item.id) || (claims[item.id] || []).some(claim => claim.claimant_id === session.user.id && claim.status !== 'rejected')) && (
                          <button onClick={() => setChatTarget({ item, otherUserId: item.user_id })} className="btn btn-primary btn-sm" style={{ flex: 1 }}>💬 Chat</button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}