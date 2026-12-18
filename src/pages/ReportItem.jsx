import { useState } from 'react';
import { createItem, uploadImage, getPotentialMatches, findDuplicateItem } from '../services/rest';
import { friendly } from '../lib/errors';

export default function ReportItem({ session, onSuccess, setView }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('lost');
  const [category, setCategory] = useState('Electronics');
  const [location, setLocation] = useState('');
  const [dateOccurred, setDateOccurred] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [image, setImage] = useState(null);
  const [verificationQuestion, setVerificationQuestion] = useState('');
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [duplicateError, setDuplicateError] = useState('');

  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);

  // Inline validation rules
  const errors = {
    title: (!title.trim()
      ? 'Item name is required.'
      : title.trim().length < 3
        ? 'Item name must be at least 3 characters.'
        : ''),
    description: (!description.trim()
      ? 'Description is required.'
      : description.trim().length < 3
        ? 'Description must be at least 3 characters.'
        : ''),
    location: (!location.trim() ? 'Location is required.' : ''),
    dateOccurred: (!dateOccurred ? 'Date is required.' : ''),
    contactInfo: (!contactInfo.trim()
      ? 'Contact info is required.'
      : contactInfo.trim().length < 5
        ? 'Enter a valid contact number or email.'
        : ''),
    verificationQuestion: (status === 'found' && !verificationQuestion.trim()
      ? 'Ownership question is required for found items.'
      : '')
  };

  const showError = (field) => (touched[field] || submitted) && errors[field];
  const validate = () => Object.values(errors).every(err => !err);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    setDuplicateError('');
    if (!validate()) return;

    setLoading(true);
    try {
      const itemDraft = {
        title: title.trim(),
        description: description.trim(),
        status,
        category,
        location: location.trim(),
        date_occurred: dateOccurred
      };

      const duplicate = await findDuplicateItem(itemDraft);
      if (duplicate) {
        setDuplicateError('A matching report already exists. Check the Records page before submitting again.');
        return;
      }

      let imageUrl = null;
      if (image) imageUrl = await uploadImage(image);

      const created = await createItem({
        ...itemDraft,
        contact_info: contactInfo.trim(),
        verification_question: status === 'found' ? verificationQuestion.trim() : null,
        user_id: session.user.id,
        image_url: imageUrl
      });

      onSuccess();
      if (status === 'lost') setMatches(await getPotentialMatches(created));
      else setView('dashboard');
    } catch (err) {
      alert(friendly(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass report-card">
      <h2 style={{ marginBottom: '1.5rem' }}>Report an Item</h2>
      {duplicateError && <p className="report-error" role="alert">{duplicateError}</p>}

      <form onSubmit={handleSubmit} noValidate style={{ display: 'grid', gap: '1rem' }}>
        <div className="report-two-column">
          <select value={status} onChange={e => { setStatus(e.target.value); setDuplicateError(''); }}>
            <option value="lost">I Lost This Item</option>
            <option value="found">I Found This Item</option>
          </select>
          <select value={category} onChange={e => { setCategory(e.target.value); setDuplicateError(''); }}>
            <option value="Electronics">Electronics</option>
            <option value="ID/Cards">ID / Cards</option>
            <option value="Bags/Wallets">Bags / Wallets</option>
            <option value="Clothing">Clothing</option>
            <option value="Others">Others</option>
          </select>
        </div>

        <div>
          <input
            type="text"
            placeholder="Item Name"
            value={title}
            onChange={e => { setTitle(e.target.value); setDuplicateError(''); }}
            onBlur={() => setTouched(t => ({ ...t, title: true }))}
            className={showError('title') ? 'input-invalid' : ''}
            aria-invalid={Boolean(showError('title'))}
            maxLength="100"
          />
          {showError('title') && <p className="field-error">{errors.title}</p>}
        </div>

        <div>
          <textarea
            placeholder="Description"
            value={description}
            onChange={e => { setDescription(e.target.value); setDuplicateError(''); }}
            onBlur={() => setTouched(t => ({ ...t, description: true }))}
            className={showError('description') ? 'input-invalid' : ''}
            aria-invalid={Boolean(showError('description'))}
            rows="3"
            maxLength="500"
          />
          {showError('description') && <p className="field-error">{errors.description}</p>}
        </div>

        <div className="report-two-column">
          <div>
            <input
              type="text"
              placeholder="Location"
              value={location}
              onChange={e => { setLocation(e.target.value); setDuplicateError(''); }}
              onBlur={() => setTouched(t => ({ ...t, location: true }))}
              className={showError('location') ? 'input-invalid' : ''}
              aria-invalid={Boolean(showError('location'))}
            />
            {showError('location') && <p className="field-error">{errors.location}</p>}
          </div>
          <div>
            <input
              type="date"
              value={dateOccurred}
              onChange={e => { setDateOccurred(e.target.value); setDuplicateError(''); }}
              onBlur={() => setTouched(t => ({ ...t, dateOccurred: true }))}
              className={showError('dateOccurred') ? 'input-invalid' : ''}
              aria-invalid={Boolean(showError('dateOccurred'))}
            />
            {showError('dateOccurred') && <p className="field-error">{errors.dateOccurred}</p>}
          </div>
        </div>

        <div>
          <input
            type="text"
            placeholder="Contact Info (Phone or Email)"
            value={contactInfo}
            onChange={e => setContactInfo(e.target.value)}
            onBlur={() => setTouched(t => ({ ...t, contactInfo: true }))}
            className={showError('contactInfo') ? 'input-invalid' : ''}
            aria-invalid={Boolean(showError('contactInfo'))}
          />
          {showError('contactInfo') && <p className="field-error">{errors.contactInfo}</p>}
        </div>

        {status === 'found' && (
          <div>
            <input
              type="text"
              placeholder="Ownership question (e.g. What is inside the wallet?)"
              value={verificationQuestion}
              onChange={e => setVerificationQuestion(e.target.value)}
              onBlur={() => setTouched(t => ({ ...t, verificationQuestion: true }))}
              className={showError('verificationQuestion') ? 'input-invalid' : ''}
              aria-invalid={Boolean(showError('verificationQuestion'))}
            />
            {showError('verificationQuestion') && <p className="field-error">{errors.verificationQuestion}</p>}
          </div>
        )}

        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={e => setImage(e.target.files[0])}
          style={{ padding: '10px' }}
        />

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Uploading...' : 'Submit Report'}
        </button>
      </form>

      {matches.length > 0 && (
        <div style={{ marginTop: '1.5rem' }}>
          <h3>Possible matches</h3>
          {matches.map(match => (
            <p key={match.id}>{match.title} · {match.location} · {match.date_occurred}</p>
          ))}
          <button className="btn btn-secondary" onClick={() => setView('dashboard')}>Done</button>
        </div>
      )}
    </div>
  );
}