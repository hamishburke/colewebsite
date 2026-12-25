type Texture = 'film' | 'paper';

/** Drawn at twice its CSS size (controls.ts), so the grain stays fine on a retina screen. */
const SIZE = 512;

const cache = new Map<Texture, string>();

export function textureImage(type: Texture): string {
  const cached = cache.get(type);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d');
  if (!context) return 'none';
  let seed = 521;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pixels = context.createImageData(SIZE, SIZE);
  for (let index = 0; index < pixels.data.length; index += 4) {
    const light = random() > 0.5;
    pixels.data[index] = light ? 255 : 38;
    pixels.data[index + 1] = light ? 255 : 38;
    pixels.data[index + 2] = light ? 255 : 38;
    pixels.data[index + 3] = Math.floor(random() * (type === 'film' ? 190 : 70));
  }
  context.putImageData(pixels, 0, 0);
  if (type === 'paper') {
    // Few and faint: on the blue ground, dense white fibres read as a printed
    // pattern. Each is drawn at every wrap so none is cut off at the tile's edge,
    // which showed the repeat.
    for (let index = 0; index < 900; index++) {
      const x = random() * SIZE;
      const y = random() * SIZE;
      const length = 4 + random() * 18;
      const angle = random() * Math.PI * 2;
      const bend = random() * 3;
      context.strokeStyle = index % 2 ? 'rgba(38,38,38,0.12)' : 'rgba(255,255,255,0.2)';
      context.lineWidth = 0.4 + random() * 0.6;
      for (const left of [x - SIZE, x, x + SIZE])
        for (const top of [y - SIZE, y, y + SIZE]) {
          context.beginPath();
          context.moveTo(left, top);
          context.quadraticCurveTo(
            left + length * 0.5,
            top + bend,
            left + Math.cos(angle) * length,
            top + Math.sin(angle) * length,
          );
          context.stroke();
        }
    }
  }
  const url = `url("${canvas.toDataURL('image/png')}")`;
  cache.set(type, url);
  return url;
}
