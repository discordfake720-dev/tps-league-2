// Draws the collectible player card on a canvas, so what is shown on the page
// is exactly what gets downloaded.
export const CARD_WIDTH = 720;
export const CARD_HEIGHT = 1040;

const loadImage = (src) =>
  new Promise((resolve) => {
    if (!src) return resolve(null);
    const image = new Image();
    image.crossOrigin = 'anonymous'; // needed to save a canvas holding uploaded pictures
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });

// Condensed lettering that behaves the same in every browser: squeeze it
// horizontally, and shrink further if it still doesn't fit.
function text(ctx, value, x, y, { size, weight = 900, max = 640, color = '#fff', align = 'center', squeeze = 0.68 }) {
  ctx.save();
  ctx.font = `${weight} ${size}px 'Archivo Variable', system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  const scale = Math.min(squeeze, max / ctx.measureText(value).width);
  ctx.translate(x, y);
  ctx.scale(scale, 1);
  ctx.fillText(value, 0, 0);
  ctx.restore();
}

function shield(ctx, x, y, size, label) {
  const s = size / 48;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const path = new Path2D('M4 4h40v23c0 10-9 16-20 19C13 43 4 37 4 27z');
  ctx.fillStyle = '#fff';
  ctx.fill(path);
  ctx.restore();
  text(ctx, label, x + size / 2, y + size * 0.6, { size: size * 0.34, color: '#000', max: size * 0.75 });
}

function contain(ctx, image, x, y, size) {
  const scale = size / Math.max(image.width, image.height);
  const [w, h] = [image.width * scale, image.height * scale];
  ctx.drawImage(image, x + (size - w) / 2, y + (size - h) / 2, w, h);
}

export async function drawPlayerCard(canvas, { player, team, position, stats, league, season }) {
  await document.fonts?.load("900 100px 'Archivo Variable'").catch(() => {});
  const [photo, crest, badge] = await Promise.all([loadImage(player.photo_url), loadImage(team?.logo_url), loadImage('/logo.png')]);
  const ctx = canvas.getContext('2d');
  const centre = CARD_WIDTH / 2;

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Slanted streaks and centre circle from the league artwork.
  ctx.save();
  ctx.strokeStyle = 'rgba(157,116,255,.28)';
  for (const [x, width] of [[440, 60], [540, 18], [590, 6]]) {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x + 220, -20);
    ctx.lineTo(x - 200, 640);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.09)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(centre, 340, 265, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, CARD_WIDTH - 48, CARD_HEIGHT - 48);

  text(ctx, String(player.shirt_number ?? '-'), 115, 180, { size: 170, max: 130 });
  text(ctx, position, 115, 232, { size: 40, weight: 700, max: 170, squeeze: 0.85 });

  if (crest) contain(ctx, crest, CARD_WIDTH - 180, 60, 120);
  else if (team) shield(ctx, CARD_WIDTH - 180, 60, 120, team.short_name);

  // Picture, or a silhouette.
  ctx.save();
  ctx.beginPath();
  ctx.arc(centre, 370, 200, 0, Math.PI * 2);
  ctx.clip();
  if (photo) {
    const side = Math.min(photo.width, photo.height);
    ctx.drawImage(photo, (photo.width - side) / 2, (photo.height - side) / 2, side, side, centre - 200, 170, 400, 400);
  } else {
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(centre - 200, 170, 400, 400);
    ctx.fillStyle = '#777';
    ctx.beginPath();
    ctx.arc(centre, 320, 75, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(centre, 590, 160, Math.PI, 0);
    ctx.fill();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(centre, 370, 200, 0, Math.PI * 2);
  ctx.lineWidth = 8;
  ctx.stroke();

  text(ctx, player.name.toUpperCase(), centre, 680, { size: 112 });
  text(ctx, team?.name ?? 'Free agent', centre, 732, { size: 40, weight: 600, squeeze: 0.85, color: '#bbb' });

  ctx.fillStyle = '#9d74ff';
  ctx.fillRect(60, 762, CARD_WIDTH - 120, 5);
  const step = (CARD_WIDTH - 120) / stats.length;
  stats.forEach(([label, value], i) => {
    const x = 60 + step * i + step / 2;
    text(ctx, String(value), x, 872, { size: 104, max: step - 10 });
    text(ctx, label, x, 912, { size: 30, weight: 600, squeeze: 0.8, max: step - 8, color: '#bbb' });
  });
  ctx.fillStyle = '#fff';
  ctx.fillRect(60, 935, CARD_WIDTH - 120, 2);

  if (badge) ctx.drawImage(badge, 60, 946, 60, 60);
  text(ctx, `${league}, ${season}`, 136, 986, { size: 30, weight: 700, squeeze: 0.85, align: 'left', max: 520 });
}
