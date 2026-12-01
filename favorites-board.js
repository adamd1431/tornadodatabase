(function (root) {
  'use strict';

  const DEFAULT_PROMPTS = [
    'My favorite tornado',
    'My favorite tornado rating',
    'My favorite tornado photograph',
    'My favorite tornado outbreak',
    'My favorite state for tornadoes',
    'My favorite tornado season',
    'The first tornado I remember',
    'An obscure tornado that interests me',
    'A tornado that deserves more recognition'
  ];

  function dimensions(aspect) {
    return { width: 1800, height: aspect === 'square' ? 1800 : 2250 };
  }

  function layout(aspect) {
    const { width, height } = dimensions(aspect);
    const margin = 64, gap = 24, top = 218, padding = 22;
    const cardWidth = (width - margin * 2 - gap * 2) / 3;
    const cardHeight = (height - top - margin - gap * 2) / 3;
    const photoWidth = cardWidth - padding * 2;
    const photoHeight = cardHeight - 218;
    const cards = Array.from({ length: 9 }, (_, index) => {
      const x = margin + (index % 3) * (cardWidth + gap);
      const y = top + Math.floor(index / 3) * (cardHeight + gap);
      return {
        x, y, width: cardWidth, height: cardHeight,
        prompt: { x: x + padding, y: y + 22, width: photoWidth, height: 88 },
        photo: { x: x + padding, y: y + 122, width: photoWidth, height: photoHeight },
        caption: { x: x + padding, y: y + 136 + photoHeight, width: photoWidth, height: 74 }
      };
    });
    return { width, height, cards, photoWidth, photoHeight };
  }

  function color(value, fallback) {
    return /^#[0-9a-f]{6}$/i.test(String(value)) ? value : fallback;
  }

  function isLight(hex) {
    const parts = hex.slice(1).match(/../g).map(part => parseInt(part, 16) / 255);
    return parts[0] * 0.2126 + parts[1] * 0.7152 + parts[2] * 0.0722 > 0.58;
  }

  function wrap(ctx, text, width) {
    const lines = [];
    for (const paragraph of String(text || '').split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const candidate = line ? line + ' ' + word : word;
        if (line && ctx.measureText(candidate).width > width) {
          lines.push(line); line = '';
        }
        if (line) line += ' ';
        // Break long unspaced words, so custom prompts never leave their card.
        for (const character of word) {
          if (line && ctx.measureText(line + character).width > width) {
            lines.push(line); line = character;
          } else line += character;
        }
      }
      lines.push(line.trim());
    }
    return lines;
  }

  function textBlock(ctx, text, box, options = {}) {
    const family = options.family || '"Segoe UI", Arial, sans-serif';
    const weight = options.weight || '400';
    let size = options.size || 32;
    let lines, lineHeight;
    do {
      ctx.font = `${weight} ${size}px ${family}`;
      lines = wrap(ctx, text, box.width);
      lineHeight = size * 1.2;
      if (lines.length * lineHeight <= box.height) break;
      size -= 1;
    } while (size > 10);
    ctx.fillStyle = options.color || '#f5f4ef';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    lines.forEach((line, index) => ctx.fillText(line, box.x, box.y + index * lineHeight));
  }

  function rounded(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
  }

  function drawImage(ctx, slot, box) {
    const image = slot.img;
    const iw = image.naturalWidth || image.width;
    const ih = image.naturalHeight || image.height;
    const scale = Math.max(Number(slot.scale) || 0, box.width / iw, box.height / ih);
    const width = iw * scale, height = ih * scale;
    const ox = Math.max(-(width - box.width) / 2, Math.min((width - box.width) / 2, Number(slot.ox) || 0));
    const oy = Math.max(-(height - box.height) / 2, Math.min((height - box.height) / 2, Number(slot.oy) || 0));
    ctx.drawImage(image, box.x + (box.width - width) / 2 + ox, box.y + (box.height - height) / 2 + oy, width, height);
  }

  function render(ctx, options = {}) {
    const grid = layout(options.aspect);
    const background = color(options.background, '#101a22');
    const accent = color(options.accent, '#9ed8cb');
    const light = isLight(background);
    const ink = light ? '#17222a' : '#f3f2ec';
    const secondary = light ? '#46535b' : '#b1bfc4';
    ctx.save();
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, grid.width, grid.height);
    ctx.fillStyle = accent;
    ctx.fillRect(64, 60, 62, 5);
    textBlock(ctx, options.title || 'My tornado favorites', { x: 64, y: 83, width: 1672, height: 90 }, {
      size: 82, weight: '700', family: '"Favorites Display", "Barlow Condensed", Arial, sans-serif', color: ink
    });
    if (options.byline) textBlock(ctx, options.byline, { x: 66, y: 175, width: 1668, height: 30 }, { size: 23, color: secondary });

    grid.cards.forEach((card, index) => {
      const item = options.items?.[index] || {};
      ctx.fillStyle = light ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.035)';
      rounded(ctx, card.x, card.y, card.width, card.height, 15); ctx.fill();
      ctx.strokeStyle = light ? 'rgba(20,35,44,0.16)' : 'rgba(216,235,239,0.14)';
      ctx.lineWidth = 1.5; ctx.stroke();
      textBlock(ctx, item.prompt ?? DEFAULT_PROMPTS[index], card.prompt, { size: 32, weight: '600', color: ink });

      ctx.save();
      rounded(ctx, card.photo.x, card.photo.y, card.photo.width, card.photo.height, 8);
      ctx.clip();
      if (!options.template && item.img) drawImage(ctx, item, card.photo);
      else {
        ctx.fillStyle = light ? 'rgba(30,60,68,0.065)' : 'rgba(0,0,0,0.21)';
        ctx.fillRect(card.photo.x, card.photo.y, card.photo.width, card.photo.height);
        ctx.strokeStyle = light ? 'rgba(20,35,44,0.2)' : 'rgba(216,235,239,0.14)';
        ctx.setLineDash([8, 8]); ctx.lineWidth = 2;
        ctx.strokeRect(card.photo.x + 2, card.photo.y + 2, card.photo.width - 4, card.photo.height - 4);
      }
      ctx.restore();
      ctx.fillStyle = accent;
      ctx.fillRect(card.caption.x, card.caption.y + 5, 3, 36);
      if (!options.template && item.caption) {
        textBlock(ctx, item.caption, { ...card.caption, x: card.caption.x + 16, width: card.caption.width - 16 }, { size: 28, color: ink });
      }
    });
    ctx.restore();
    return grid;
  }

  let fontPromise;
  function loadFont() {
    if (fontPromise) return fontPromise;
    if (typeof FontFace === 'undefined') return Promise.resolve();
    const font = new FontFace('Favorites Display', 'url("assets/fonts/BarlowCondensed-Bold.ttf")', { weight: '700' });
    fontPromise = font.load().then(loaded => { document.fonts.add(loaded); }).catch(() => {});
    return fontPromise;
  }

  const api = { DEFAULT_PROMPTS, dimensions, layout, render, loadFont };
  root.FavoritesBoard = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
