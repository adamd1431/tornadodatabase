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

  const PHOTO_RADIUS = 12;
  const LABEL_FONT = 'Arial, Helvetica, sans-serif';

  function dimensions() {
    return { width: 1800, height: 1800 };
  }

  function layout() {
    const { width, height } = dimensions();
    const margin = 32, gap = 22, top = margin;
    const cardWidth = (width - margin * 2 - gap * 2) / 3;
    const cardHeight = (height - top - margin - gap * 2) / 3;
    const photoWidth = cardWidth;
    const photoHeight = cardHeight - 50;
    const cards = Array.from({ length: 9 }, (_, index) => {
      const x = margin + (index % 3) * (cardWidth + gap);
      const y = top + Math.floor(index / 3) * (cardHeight + gap);
      return {
        x, y, width: cardWidth, height: cardHeight,
        prompt: { x, y, width: photoWidth, height: cardHeight },
        photo: { x, y, width: photoWidth, height: photoHeight },
        caption: { x, y: y + 12 + photoHeight, width: photoWidth, height: 36 }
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
      ctx.font = `${options.style || 'normal'} ${weight} ${size}px ${family}`;
      lines = wrap(ctx, text, box.width);
      lineHeight = size * 1.2;
      if (lines.length * lineHeight <= box.height) break;
      size -= 1;
    } while (size > 10);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const offset = options.valign === 'middle' ? Math.max(0, (box.height - lines.length * lineHeight) / 2) : 0;
    lines.forEach((line, index) => ctx.fillText(line, box.x + box.width / 2, box.y + offset + index * lineHeight));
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

  function singleLine(value) {
    return String(value || '').trim().replace(/\s*[\r\n]+\s*/g, ' · ').replace(/\s+/g, ' ');
  }

  function captionLine(ctx, value, box) {
    const text = singleLine(value);
    let size = 30;
    do {
      ctx.font = `normal 400 ${size}px ${LABEL_FONT}`;
      if (ctx.measureText(text).width <= box.width) break;
      size -= 1;
    } while (size > 18);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(text, box.x + box.width / 2, box.y, box.width);
  }

  function render(ctx, options = {}) {
    const grid = layout();
    ctx.save();
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, grid.width, grid.height);
    grid.cards.forEach((card, index) => {
      const item = options.items?.[index] || {};
      if (options.template) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(card.photo.x, card.photo.y, card.photo.width, card.photo.height, PHOTO_RADIUS);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
        const promptBox = { x: card.photo.x + 24, y: card.photo.y + 24, width: card.photo.width - 48, height: card.photo.height - 48 };
        const prompt = String(item.prompt ?? DEFAULT_PROMPTS[index]).trim();
        const sentencePrompt = prompt.charAt(0).toUpperCase() + prompt.slice(1);
        textBlock(ctx, sentencePrompt, promptBox, {
          size: 36, weight: '400', family: LABEL_FONT, valign: 'middle'
        });
        return;
      }

      if (!options.template && item.img) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(card.photo.x, card.photo.y, card.photo.width, card.photo.height, PHOTO_RADIUS);
        ctx.clip();
        drawImage(ctx, item, card.photo);
        ctx.restore();
      }
      if (!options.template && item.caption) {
        captionLine(ctx, item.caption, card.caption);
      }
    });
    ctx.restore();
    return grid;
  }

  function loadFont() {
    return Promise.resolve();
  }

  const api = { DEFAULT_PROMPTS, PHOTO_RADIUS, dimensions, layout, render, singleLine, loadFont };
  root.FavoritesBoard = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
