/**
 * Generated "photos" for the sample cover: painted on a canvas on this device, so the app ships
 * no stock images and makes no network requests.
 */
type Painter = (g: CanvasRenderingContext2D, s: number) => void;

const sunset: Painter = (g, s) => {
  const sky = g.createLinearGradient(0, 0, 0, s);
  sky.addColorStop(0, '#1b1f4b');
  sky.addColorStop(0.55, '#e0603e');
  sky.addColorStop(1, '#f2b45c');
  g.fillStyle = sky;
  g.fillRect(0, 0, s, s);
  g.fillStyle = '#ffd98a';
  g.beginPath();
  g.arc(s * 0.5, s * 0.62, s * 0.16, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#151226';
  g.beginPath();
  g.moveTo(0, s);
  for (let x = 0; x <= s; x += s / 20) g.lineTo(x, s * 0.72 - Math.abs(Math.sin(x / (s * 0.15))) * s * 0.12);
  g.lineTo(s, s);
  g.fill();
};

const ocean: Painter = (g, s) => {
  const sea = g.createLinearGradient(0, 0, 0, s);
  sea.addColorStop(0, '#9bd3e6');
  sea.addColorStop(0.45, '#2a7fb0');
  sea.addColorStop(1, '#0b2d4f');
  g.fillStyle = sea;
  g.fillRect(0, 0, s, s);
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = s * 0.006;
  for (let y = s * 0.5; y < s; y += s * 0.045) {
    g.beginPath();
    for (let x = 0; x <= s; x += s / 70) g.lineTo(x, y + Math.sin(x / (s * 0.04) + y) * s * 0.007);
    g.stroke();
  }
};

const forest: Painter = (g, s) => {
  g.fillStyle = '#0f2a22';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 28; i++) {
    const x = ((i * 97) % 1400) * (s / 1400);
    const h = s * (0.4 + ((i * 37) % 50) / 100);
    g.fillStyle = i % 2 ? '#1f5a3f' : '#2f7a52';
    g.beginPath();
    g.moveTo(x, s - h);
    g.lineTo(x - s * 0.065, s);
    g.lineTo(x + s * 0.065, s);
    g.fill();
  }
};

const PAINTERS: [string, Painter][] = [
  ['sunset.jpg', sunset],
  ['ocean.jpg', ocean],
  ['forest.jpg', forest],
];

export async function sampleFiles(size = 1200): Promise<File[]> {
  return Promise.all(
    PAINTERS.map(async ([name, paint]) => {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');
      if (!g) throw new Error('Canvas is not available');
      paint(g, size);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.9));
      if (!blob) throw new Error('Could not create the sample image');
      return new File([blob], name, { type: 'image/jpeg' });
    }),
  );
}
