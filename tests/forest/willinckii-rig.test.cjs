const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const web = path.resolve(__dirname, '../../app/src/main/assets/web');
const Rig = require(path.join(web, 'rig.js'));
const width = 212;
const height = 194;

async function painter() {
  const assets = {};
  for (const [key, file] of Object.entries(Rig.files)) {
    if (key.startsWith('willinckii')) assets[key] = await loadImage(path.join(web, file));
  }
  const c = createCanvas(width, height).getContext('2d');
  return options => {
    c.resetTransform();
    c.clearRect(0, 0, width, height);
    c.translate(103, 159);
    c.scale(.12, .12);
    c.translate(-627, -1065.9);
    Rig.draw(c, assets, { species: 'duri', expression: 'focused', ...options });
    return c.getImageData(0, 0, width, height).data;
  };
}

function components(pixels) {
  const remaining = new Uint8Array(width * height);
  for (let i = 0; i < remaining.length; i++) remaining[i] = pixels[i * 4 + 3] > 120;
  const sizes = [];
  for (let i = 0; i < remaining.length; i++) {
    if (!remaining[i]) continue;
    remaining[i] = 0;
    const pending = [i];
    for (let j = 0; j < pending.length; j++) {
      const x = pending[j] % width;
      const y = Math.floor(pending[j] / width);
      for (let py = Math.max(0, y - 1); py <= Math.min(height - 1, y + 1); py++) {
        for (let px = Math.max(0, x - 1); px <= Math.min(width - 1, x + 1); px++) {
          const next = py * width + px;
          if (!remaining[next]) continue;
          remaining[next] = 0;
          pending.push(next);
        }
      }
    }
    sizes.push(pending.length);
  }
  return sizes.sort((a, b) => b - a);
}

test('Willinckii torso, feet, arms, curl and carried meal stay connected throughout their motion', async () => {
  const paint = await painter();
  for (const kind of ['walk', 'slow', 'run', 'held', 'groom', 'rest']) {
    for (const phase of [.08, .175, .53, .91]) {
      const [body, detached = 0] = components(paint({ kind, phase, sit: kind === 'rest' ? .7 : 0 }));
      assert.ok(body > 10000 && detached <= 6, `${kind} at ${phase}`);
    }
  }
  for (const [kind, phase] of [['idle', 'gather'], ['walk', 'carry'], ['rest', 'drop']]) {
    for (const progress of [.10, .45, .5, .55, .7, .74, .8, .95]) {
      const [body, detached = 0] = components(paint({ kind, phase: 1.4, bundle: { phase, progress } }));
      assert.ok(body > 10000 && detached <= 6, `${phase} at ${progress}`);
    }
  }
});

test('Reduced motion stops gait sway while keeping a carried meal in the rig', async () => {
  const paint = await painter();
  const common = { kind: 'walk', reduced: true };
  const bundle = { phase: 'carry', progress: 0 };
  const carrying = paint({ ...common, phase: .7, bundle });
  assert.deepEqual(carrying, paint({ ...common, phase: 1.1, bundle }));
  assert.notDeepEqual(carrying, paint({ ...common, phase: .7 }));
});
