async function send(method, path, body) {
  const isFile = body instanceof Blob;
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': isFile ? body.type : 'application/json' } : undefined,
      body: isFile ? body : body && JSON.stringify(body),
    });
  } catch {
    throw new Error('We could not reach NeuroBridge. Check your internet connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(data?.error || 'Something went wrong. Please try again.'), { status: res.status });
  return data;
}

export const api = {
  get: (path) => send('GET', path),
  post: (path, body = {}) => send('POST', path, body),
  patch: (path, body) => send('PATCH', path, body),
  delete: (path, body) => send('DELETE', path, body),
};
export const documentUrl = (id) => `/api/documents/${id}/file`;
export const uploadPhoto = async (file) => (await send('POST', '/uploads', await shrink(file))).url;
export async function uploadDocument(file, purpose) {
  const isPdf = file.type === 'application/pdf';
  const query = new URLSearchParams({ purpose, name: file.name });
  return send('POST', `/documents?${query}`, isPdf ? file : await shrink(file, 2200));
}

/** Phone photos are huge and carry GPS data. Redrawing them fixes both. */
async function shrink(file, longest = 1600) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('That photo could not be opened. Try a JPG or PNG.');
  }
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('That photo could not be read.'))), 'image/jpeg', 0.85));
}
