// Kamera: tek akış hem "ne görüyorsun" karesi hem el takibi için kullanılır. Hiçbir kare kaydedilmez.
let stream = null;

export async function startCamera(video) {
  if (stream) return stream;
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Bu tarayıcı kamera erişimini desteklemiyor.');
  stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 960 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
  video.srcObject = stream;
  await video.play();
  return stream;
}

export function stopCamera(video) {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
}

export const cameraOn = () => Boolean(stream);

// Videodan tek kare alır, en uzun kenarı 768 px olacak şekilde küçültür, JPEG data URL döner.
export function captureFrame(video, maxSide = 768) {
  const w = video.videoWidth; const h = video.videoHeight;
  if (!w || !h) throw new Error('Kamera görüntüsü henüz hazır değil.');
  const s = Math.min(1, maxSide / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * s); c.height = Math.round(h * s);
  c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.75);
}
