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
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    lines.forEach((line, index) => ctx.fillText(line, box.x + box.width / 2, box.y + index * lineHeight));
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
    ctx.save();
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, grid.width, grid.height);
    textBlock(ctx, options.title ?? 'My tornado favorites', { x: 64, y: 83, width: 1672, height: 90 }, {
      size: 52
    });
    if (options.byline) textBlock(ctx, options.byline, { x: 66, y: 157, width: 1668, height: 30 }, { size: 23 });

    grid.cards.forEach((card, index) => {
      const item = options.items?.[index] || {};
      textBlock(ctx, item.prompt ?? DEFAULT_PROMPTS[index], card.prompt, { size: 32 });

      if (!options.template && item.img) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(card.photo.x, card.photo.y, card.photo.width, card.photo.height);
        ctx.clip();
        drawImage(ctx, item, card.photo);
        ctx.restore();
      }
      if (!options.template && item.caption) {
        textBlock(ctx, item.caption, card.caption, { size: 28 });
      }
    });
    ctx.restore();
    return grid;
  }

  function loadFont() {
    return Promise.resolve();
  }

  const api = { DEFAULT_PROMPTS, dimensions, layout, render, loadFont };
  root.FavoritesBoard = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
