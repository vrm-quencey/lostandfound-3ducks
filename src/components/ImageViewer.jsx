export default function ImageViewer({ imageUrl, onClose }) {
  if (!imageUrl) return null;

  return (
    <div 
      style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.9)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999, cursor: 'zoom-out' }}
      onClick={onClose}
    >
      <img 
        src={imageUrl} 
        alt="Zoomed" 
        style={{ maxWidth: '90%', maxHeight: '90%', objectFit: 'contain', borderRadius: '8px', boxShadow: '0 0 20px rgba(0,0,0,0.5)' }} 
      />
      <button 
        onClick={onClose}
        style={{ position: 'absolute', top: '20px', right: '20px', background: 'var(--danger)', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}
      >
        Close
      </button>
    </div>
  );
}