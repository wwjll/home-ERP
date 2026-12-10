export async function api(path, options = {}) {
  const { method = 'GET', data } = options;
  const multipart = data instanceof FormData;
  const body = multipart || data === undefined ? data : JSON.stringify(data);
  let response;
  try {
    response = await fetch('/api' + path, {
      method, body,
      headers: data !== undefined && !multipart ? { 'Content-Type': 'application/json' } : undefined,
    });
  } catch {
    throw new Error('Could not reach Home-ERP. Check your connection and try again.');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.error || 'The request failed'), { status: response.status });
  return result;
}

export async function prepareFile(file) {
  if (!file?.size) throw new Error('Choose a file');
  if (!file.type.startsWith('image/')) return file;
  const image = new Image();
  const objectUrl = URL.createObjectURL(file);
  try {
    image.src = objectUrl;
    await image.decode().catch(() => { throw new Error('This image could not be opened. Try a JPEG or PNG.'); });
    const scale = Math.min(1, 2000 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const painter = canvas.getContext('2d');
    painter.fillStyle = '#fff';
    painter.fillRect(0, 0, canvas.width, canvas.height);
    painter.drawImage(image, 0, 0, canvas.width, canvas.height);
    const bytes = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!bytes) throw new Error('This image could not be compressed');
    return new File([bytes], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
