export function friendly(err) {
  const m = String(err?.message || err || '').toLowerCase();
  if (m.includes('duplicate') || m.includes('23505')) return 'A matching report already exists. Please check Records before submitting again.';
  if (m.includes('check constraint') || m.includes('violates')) return 'Please check your input (title/description length or format).';
  if (m.includes('row-level') || m.includes('permission') || m.includes('403')) return 'You do not have permission to do that.';
  if (m.includes('jwt') || m.includes('401') || m.includes('session')) return 'Your session expired. Please log in again.';
  if (m.includes('failed to fetch') || m.includes('network')) return 'Connection problem. Please try again.';
  if (m.includes('bucket')) return 'Image storage is not ready. Please contact the admin.';
  return 'Something went wrong. Please try again.';
}

export function wrapError(err) {
  console.error('[RAW ERROR]', err);
  return new Error(friendly(err));
}