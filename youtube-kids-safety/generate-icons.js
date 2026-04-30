// Run with Node.js to generate PNG icons:  node generate-icons.js
// Requires the 'canvas' package:  npm install canvas

const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

const sizes = [16, 48, 128];

for (const size of sizes) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // Background circle
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.fillStyle = '#1a7f3c';
  ctx.fill();

  // Shield shape
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.35;

  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.75, cy - r * 0.3);
  ctx.lineTo(cx + r * 0.75, cy + r * 0.2);
  ctx.quadraticCurveTo(cx, cy + r, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy + r, cx - r * 0.75, cy + r * 0.2);
  ctx.lineTo(cx - r * 0.75, cy - r * 0.3);
  ctx.closePath();
  ctx.fillStyle = 'white';
  ctx.fill();

  // Checkmark
  if (size >= 48) {
    ctx.strokeStyle = '#1a7f3c';
    ctx.lineWidth = size * 0.08;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.35, cy + r * 0.05);
    ctx.lineTo(cx - r * 0.05, cy + r * 0.35);
    ctx.lineTo(cx + r * 0.4, cy - r * 0.25);
    ctx.stroke();
  }

  const buffer = canvas.toBuffer('image/png');
  const outPath = path.join(__dirname, 'icons', `icon${size}.png`);
  fs.writeFileSync(outPath, buffer);
  console.log(`Created ${outPath}`);
}

console.log('Done! Icons generated in icons/ directory.');
