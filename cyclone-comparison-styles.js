import { GRAPHIC_FONTS, graphicCanvasFont } from './graphic-fonts.js';

export const comparisonGraphicStyle = style => ['ocean-glass', 'atlas'].includes(style);
const rgba = (hex, opacity) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${opacity})`;

export function comparisonSlideLayout(state, width, height) {
  const unit = Math.min(width / 1024, height / 700), margin = 54 * unit, gap = 24 * unit;
  const portrait = height / width > 1.35, wide = height / width < .72;
  const bottom = height - (state.note ? 88 : 48) * unit;
  let photo, header, cards;
  if (state.style === 'ocean-glass') {
    const size = portrait ? width * .68 : Math.min(width * (wide ? .34 : .47), height * .47);
    photo = {x: portrait ? (width - size) / 2 : width - margin - size, y: height * (portrait ? .24 : .065), width: size, height: size};
    header = {x: margin, y: height * (portrait ? .085 : .16), width: portrait ? width - margin * 2 : width - photo.width - margin * 2.5, height: height * (portrait ? .14 : .33)};
    const y = height * (portrait ? .67 : .585), cardWidth = (width - margin * 2 - gap) / 2;
    cards = [0, 1].map(i => ({x: margin + i * (cardWidth + gap), y, width: cardWidth, height: bottom - y}));
  } else if (wide) {
    header = {x: margin, y: height * .12, width: width * .55, height: height * .16};
    photo = {x: margin, y: height * .30, width: width * .55, height: Math.max(1, bottom - height * .30)};
    const x = width * .66, cardHeight = (bottom - margin - gap) / 2;
    cards = [0, 1].map(i => ({x, y: margin + i * (cardHeight + gap), width: width - margin - x, height: cardHeight}));
  } else {
    header = {x: margin, y: height * (portrait ? .07 : .085), width: width - margin * 2, height: height * .12};
    photo = {x: margin, y: height * (portrait ? .205 : .24), width: width - margin * 2, height: height * (portrait ? .35 : .385)};
    const y = height * (portrait ? .60 : .68), cardWidth = (width - margin * 2 - gap) / 2;
    cards = [0, 1].map(i => ({x: margin + i * (cardWidth + gap), y, width: cardWidth, height: bottom - y}));
  }
  return {unit, margin, gap, portrait, wide, photo, header, cards, footer: {x: margin, y: bottom + 18 * unit, width: width - margin * 2, height: height - bottom - 28 * unit}};
}

function text(ctx, value, x, y, size, maxWidth, {font = 'inter', face = '500', color = '#f2f8f5', align = 'left'} = {}) {
  ctx.save(); ctx.font = graphicCanvasFont(font, size, face); ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.letterSpacing = '0px';
  const measured = ctx.measureText(String(value)).width;
  const fitted = Math.min(size, size * maxWidth / Math.max(1, measured));
  ctx.font = graphicCanvasFont(font, fitted, face); ctx.fillStyle = color;
  ctx.fillText(String(value), x, y);
  const result = {width: ctx.measureText(String(value)).width, height: fitted}; ctx.restore(); return result;
}

function rounded(ctx, box, radius) { ctx.beginPath(); ctx.roundRect(box.x, box.y, box.width, box.height, radius); }
function photoPath(ctx, box, circle, radius) {
  if (circle) { ctx.beginPath(); ctx.ellipse(box.x + box.width / 2, box.y + box.height / 2, box.width / 2, box.height / 2, 0, 0, Math.PI * 2); }
  else rounded(ctx, box, radius);
}

function drawPhoto(ctx, image, state, frame, box, circle, cropImage) {
  ctx.save(); photoPath(ctx, box, circle, box.radius ?? 12 * state.width / 1024); ctx.clip();
  ctx.fillStyle = '#0a141b'; ctx.fillRect(box.x, box.y, box.width, box.height);
  if (image) {
    const crop = cropImage(image.width, image.height, box.width, box.height, frame);
    const treatment = state.style === 'satellite-cover' && state.coverFilter !== 'none' ? state.coverFilterAmount / 100 : 0;
    ctx.filter = `grayscale(${state.monochrome ? 1 : state.coverFilter === 'silver' ? treatment * .75 : 0})${state.enhance ? ' contrast(1.14) saturate(1.1)' : ''}${treatment ? ` contrast(${1 + .35 * treatment}) saturate(${1 - .35 * treatment}) brightness(${1 - .07 * treatment})` : ''}`;
    ctx.drawImage(image, box.x + crop.x, box.y + crop.y, crop.width, crop.height);
    ctx.filter = 'none';
    for (const [position, opacity] of [['top', state.topShadow / 100], ['bottom', state.bottomShadow / 100]]) {
      const top = position === 'top', shade = ctx.createLinearGradient(0, top ? box.y : box.y + box.height, 0, top ? box.y + box.height * .35 : box.y + box.height * .65);
      shade.addColorStop(0, `rgba(0,0,0,${opacity})`); shade.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = shade; ctx.fillRect(box.x, box.y, box.width, box.height);
    }
  } else text(ctx, 'Add a satellite image', box.x + box.width / 2, box.y + box.height / 2, 18 * state.width / 1024, box.width * .8, {align: 'center', color: '#a2b8bf'});
  ctx.restore();
}

function metric(ctx, value, unitLabel, x, y, width, size, state, color, u, face = '500') {
  const unitSize = Math.max(13 * u, Math.min(22 * u, size * .30)), gap = 8 * u;
  ctx.save(); ctx.font = graphicCanvasFont('inter', unitSize, '500');
  const unitWidth = ctx.measureText(unitLabel).width; ctx.restore();
  const number = text(ctx, value, x, y, size, Math.max(width * .35, width - unitWidth - gap), {font: state.font, face, color});
  text(ctx, unitLabel, x + number.width + gap, y + number.height * .68, unitSize, unitWidth + u, {color: rgba(color, .8)});
  return number.height;
}

function drawComparisonCard(ctx, box, section, state, u, ocean) {
  const color = section.source === 'owner' ? state.ownerAccent : state.accent, pad = 28 * u, inner = box.width - pad * 2;
  const tall = box.height > 290 * u, compact = box.width < 330 * u;
  ctx.save();
  if (ocean) {
    const fill = ctx.createLinearGradient(box.x, box.y, box.x + box.width, box.y + box.height);
    fill.addColorStop(0, 'rgba(190,230,220,.10)'); fill.addColorStop(1, 'rgba(40,73,77,.16)'); ctx.fillStyle = fill;
    ctx.strokeStyle = rgba(color, .28); ctx.lineWidth = u; rounded(ctx, box, 24 * u); ctx.fill(); ctx.stroke();
  } else {
    ctx.strokeStyle = rgba(state.color, .23); ctx.lineWidth = u;
    ctx.beginPath(); ctx.moveTo(box.x, box.y); ctx.lineTo(box.x + box.width, box.y); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = 3 * u;
    ctx.beginPath(); ctx.moveTo(box.x, box.y); ctx.lineTo(box.x + 42 * u, box.y); ctx.stroke();
  }
  const x = box.x + (ocean ? pad : 0), contentWidth = ocean ? inner : box.width;
  const label = section.source === 'owner' ? 'My estimate' : 'Official estimate';
  text(ctx, label, x, box.y + 25 * u, (compact ? 16 : 18) * u, contentWidth, {face: '600', color: state.color});
  const pressure = section.pressure === null ? '—' : Number(section.pressure).toFixed(1);
  const wind = section.wind ? section.wind.mph.toFixed(1) : '—';
  const start = box.y + (tall ? box.height * .22 : 65 * u);
  if (tall) {
    const size = Math.min(80 * u, box.height * .18) * state.textScale / 100;
    text(ctx, 'Pressure', x, start, 15 * u, contentWidth, {color: rgba(state.color, .6)});
    metric(ctx, pressure, state.pressureUnit, x, start + 30 * u, contentWidth, size, state, color, u);
    const lineY = box.y + box.height * .54;
    ctx.strokeStyle = rgba(state.color, .15); ctx.lineWidth = u; ctx.beginPath(); ctx.moveTo(x, lineY); ctx.lineTo(x + contentWidth, lineY); ctx.stroke();
    text(ctx, 'Winds', x, lineY + 20 * u, 15 * u, contentWidth, {color: rgba(state.color, .6)});
    const windHeight = metric(ctx, wind, 'mph', x, lineY + 45 * u, contentWidth, size, state, color, u);
    text(ctx, section.wind ? `${section.wind.knots.toFixed(1)} kt` : 'Not provided', x, Math.min(box.y + box.height - 27 * u, lineY + 59 * u + windHeight), 13 * u, contentWidth, {color: rgba(state.color, .6)});
  } else {
    const gap = 18 * u, column = (contentWidth - gap) / 2;
    const size = Math.min((compact ? 42 : 57) * u, box.height * .30) * state.textScale / 100;
    text(ctx, 'Pressure', x, start, 13 * u, column, {color: rgba(state.color, .6)});
    metric(ctx, pressure, state.pressureUnit, x, start + 26 * u, column, size, state, color, u);
    text(ctx, 'Winds', x + column + gap, start, 13 * u, column, {color: rgba(state.color, .6)});
    metric(ctx, wind, 'mph', x + column + gap, start + 26 * u, column, size, state, color, u);
    if (section.wind) text(ctx, `${section.wind.knots.toFixed(1)} kt`, x + column + gap, start + 30 * u + size, 12 * u, column, {color: rgba(state.color, .6)});
  }
  ctx.restore();
}

export function drawComparisonSlide(ctx, image, state, frame, inset, {width, height, sections, imageFrame, insetFrame, drawTexture}) {
  const layout = comparisonSlideLayout(state, width, height), {unit: u, photo, header, margin} = layout, ocean = state.style === 'ocean-glass';
  ctx.save(); ctx.fillStyle = state.backgroundColor; ctx.fillRect(0, 0, width, height);
  if (state.backgroundMode === 'photo' && image) {
    const crop = imageFrame(image.width, image.height, width, height, {zoom: 1.08});
    ctx.save(); ctx.filter = `blur(${18 * u}px) brightness(.42) saturate(.6)`;
    ctx.drawImage(image, crop.x - 20 * u, crop.y - 20 * u, crop.width + 40 * u, crop.height + 40 * u); ctx.restore();
    ctx.fillStyle = rgba(state.backgroundColor, .68); ctx.fillRect(0, 0, width, height);
  }
  const glow = ctx.createRadialGradient(photo.x + photo.width * .5, photo.y + photo.height * .5, 0, photo.x + photo.width * .5, photo.y + photo.height * .5, width * .8);
  glow.addColorStop(0, rgba(state.accent, .10 + state.auraStrength / 600)); glow.addColorStop(1, rgba(state.accent, 0)); ctx.fillStyle = glow; ctx.fillRect(0, 0, width, height);
  drawTexture?.();
  if (ocean) {
    ctx.strokeStyle = rgba(state.accent, .16); ctx.lineWidth = u;
    for (const extra of [22, 50]) { photoPath(ctx, {x: photo.x - extra * u, y: photo.y - extra * u, width: photo.width + extra * u * 2, height: photo.height + extra * u * 2}, true); ctx.stroke(); }
    ctx.save(); ctx.shadowColor = rgba(state.accent, .32); ctx.shadowBlur = (18 + state.auraStrength * .35) * u;
    ctx.fillStyle = rgba(state.accent, .4); photoPath(ctx, photo, true); ctx.fill(); ctx.restore();
  }
  drawPhoto(ctx, image, state, frame, photo, ocean, imageFrame);
  ctx.strokeStyle = rgba(state.accent, .65); ctx.lineWidth = 1.5 * u; photoPath(ctx, photo, ocean, 12 * u); ctx.stroke();
  if (inset && image) {
    const box = insetFrame;
    if (box) { ctx.save(); photoPath(ctx, photo, ocean, 12 * u); ctx.clip(); drawPhoto(ctx, inset, state, {}, box, false, imageFrame); ctx.strokeStyle = rgba(state.color, .8); ctx.lineWidth = 2 * u; rounded(ctx, box, 8 * u); ctx.stroke(); ctx.restore(); }
  }
  const eyebrow = ocean ? 'Tropical cyclone' : 'TROPICAL CYCLONE';
  text(ctx, eyebrow, margin, margin, 15 * u, width * .55, {face: '600', color: state.accent});
  const tag = [state.topLeftBadge === 'rank' ? `NO. ${state.rank}` : '', state.showCounter ? `PEAK ${state.peak} / ${state.total}` : ''].filter(Boolean).join('   ·   ');
  if (tag) text(ctx, tag, width - margin, margin, 12 * u, width * .35, {align: 'right', face: '600', color: rgba(state.color, .7)});
  const name = state.name || 'Storm', title = name === name.toUpperCase() ? name.toLowerCase().replace(/(^|[\s-])\p{L}/gu, letter => letter.toUpperCase()) : name;
  const align = state.headingAlign, x = align === 'center' ? header.x + header.width / 2 : align === 'right' ? header.x + header.width : header.x;
  const titleSize = Math.min((ocean ? 156 : 106) * u * state.textScale / 100, header.height * (ocean ? .55 : .72));
  ctx.save(); if (state.headingGlow) { ctx.shadowColor = state.accent; ctx.shadowBlur = 14 * u; }
  const fitted = text(ctx, title, x, header.y, titleSize, header.width, {font: state.font, face: ocean ? 'italic 700' : '700', color: state.color, align});
  ctx.restore();
  const detailY = Math.min(header.y + fitted.height + 18 * u, photo.y - (ocean && !layout.portrait ? 0 : 40 * u));
  const yearY = ocean && !layout.portrait ? header.y + Math.max(fitted.height + 35 * u, header.height * .65) : detailY;
  const detail = [state.year, !ocean ? state.subtitle || state.identifier : ''].filter(Boolean).join('  /  ');
  if (detail) text(ctx, detail, x, yearY, (ocean ? 40 : 17 * state.subtitleScale / 100) * u, header.width, {font: ocean ? state.font : 'inter', color: ocean ? state.ownerAccent : rgba(state.color, .65), align});
  if (ocean && (state.subtitle || state.identifier)) text(ctx, state.subtitle || state.identifier, x, yearY + 52 * u, 13 * u * state.subtitleScale / 100, header.width, {color: rgba(state.color, .6), align});
  sections.forEach((section, index) => drawComparisonCard(ctx, layout.cards[index], section, state, u, ocean));
  if (state.note) {
    const box = layout.footer; let size = 11 * u * state.noteScale / 100, lines;
    const wrap = () => { ctx.font = graphicCanvasFont('inter', size, '400'); const result = []; let line = ''; for (const word of state.note.split(/\s+/)) { if (line && ctx.measureText(line + ' ' + word).width > box.width) { result.push(line); line = word; } else line = line ? line + ' ' + word : word; } if (line) result.push(line); return result; };
    lines = wrap(); while (lines.length * size * 1.35 > box.height && size > 8 * u) { size -= u; lines = wrap(); }
    lines.forEach((line, index) => text(ctx, line, box.x, box.y + index * size * 1.35, size, box.width, {color: rgba(state.color, .6)}));
  }
  ctx.strokeStyle = rgba(state.accent, .22); ctx.lineWidth = u;
  rounded(ctx, {x: 22 * u, y: 22 * u, width: width - 44 * u, height: height - 44 * u}, ocean ? 26 * u : 8 * u); ctx.stroke();
  ctx.restore();
  return layout;
}

export function satelliteCoverLayout(width, height, textScale = 100) {
  const unit = Math.min(width / 1024, height / 850), margin = 56 * unit;
  const footerY = height - 216 * unit, titleY = footerY - (50 + 112 * textScale / 100) * unit;
  return {unit, margin, footerY, titleY, metadataY: footerY - 34 * unit, note: {x: margin, y: titleY - 84 * unit, width: width - margin * 2, height: 52 * unit}};
}

export function drawCoverImageTreatment(ctx, state, width, height) {
  const strength = state.coverFilterAmount / 100;
  if (state.coverFilter === 'none' || strength === 0) return;
  ctx.save(); ctx.filter = 'none';
  if (state.coverFilter === 'violet') {
    const violet = ctx.createLinearGradient(0, 0, width, height * .65);
    violet.addColorStop(0, `rgba(89,70,218,${strength * .92})`);
    violet.addColorStop(.50, `rgba(169,151,255,${strength * .92})`);
    if (state.style === 'photo-editorial') {
      violet.addColorStop(.76, `rgba(237,218,172,${strength * .72})`);
      violet.addColorStop(.90, `rgba(179,158,226,${strength * .86})`);
      violet.addColorStop(1, `rgba(112,111,229,${strength * .92})`);
    } else violet.addColorStop(1, `rgba(112,111,229,${strength * .92})`);
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = violet; ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = `rgba(104,80,242,${strength * .28})`; ctx.fillRect(0, 0, width, height);
    ctx.restore(); return;
  }
  const colors = state.coverFilter === 'silver' ? ['#97c9e7', '#588bae', '#afc0e2'] : state.coverFilter === 'vice' ? ['#78dddc', '#9367c8', '#ff8bb6'] : ['#45a4b4', '#6877bd', '#bd7aaf'];
  const light = ctx.createLinearGradient(0, 0, width, height);
  colors.forEach((color, index) => light.addColorStop(index / 2, rgba(color, strength * .8)));
  ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = light; ctx.fillRect(0, 0, width, height);
  const tint = ctx.createLinearGradient(0, height, width, 0);
  tint.addColorStop(0, rgba(colors[0], strength * (state.coverFilter === 'silver' ? .28 : .55)));
  tint.addColorStop(1, rgba(colors[2], strength * (state.coverFilter === 'silver' ? .32 : .65)));
  ctx.globalCompositeOperation = 'color'; ctx.fillStyle = tint; ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawCoverEdgeShading(ctx, state, width, height) {
  const depth = state.auraStrength / 100;
  ctx.save();
  const sides = ctx.createLinearGradient(0, 0, width, 0);
  sides.addColorStop(0, rgba('#180d29', .52 + depth * .35));
  sides.addColorStop(.28, rgba('#180d29', 0));
  sides.addColorStop(.72, rgba('#180d29', 0));
  sides.addColorStop(1, rgba('#180d29', .52 + depth * .35));
  ctx.fillStyle = sides; ctx.fillRect(0, 0, width, height);
  const vertical = ctx.createLinearGradient(0, 0, 0, height);
  vertical.addColorStop(0, rgba('#180d29', .45 + depth * .35));
  vertical.addColorStop(.32, rgba('#180d29', 0));
  vertical.addColorStop(.53, rgba('#180d29', 0));
  vertical.addColorStop(.78, rgba('#110b20', .48 + depth * .25));
  vertical.addColorStop(1, rgba('#110b20', .96));
  ctx.fillStyle = vertical; ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export function drawSatelliteCover(ctx, image, state, frame, inset, {width, height, sections, imageFrame, insetFrame}) {
  const {unit: u, margin, footerY, titleY, metadataY, note} = satelliteCoverLayout(width, height, state.textScale), contentWidth = width - margin * 2;
  ctx.save(); ctx.fillStyle = '#180d29'; ctx.fillRect(0, 0, width, height);
  drawPhoto(ctx, image, state, frame, {x: 0, y: 0, width, height, radius: 0}, false, imageFrame);
  if (image) drawCoverImageTreatment(ctx, state, width, height);
  drawCoverEdgeShading(ctx, state, width, height);
  if (image && inset && insetFrame) {
    drawPhoto(ctx, inset, state, {}, insetFrame, false, imageFrame);
    ctx.strokeStyle = rgba(state.color, .8); ctx.lineWidth = 2 * u; rounded(ctx, insetFrame, 8 * u); ctx.stroke();
  }
  if (state.showCounter) text(ctx, `PEAK ${state.peak} / ${state.total}`, width - margin, 47 * u, 13 * u, width * .3, {align: 'right', face: '600', color: state.color});
  if (state.shadow) {ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 5 * u; ctx.shadowOffsetY = 2 * u;}
  const titleColor = ctx.createLinearGradient(0, titleY, 0, titleY + 112 * u * state.textScale / 100);
  titleColor.addColorStop(0, state.color); titleColor.addColorStop(.42, state.color); titleColor.addColorStop(1, state.ownerAccent);
  text(ctx, (state.name || 'Storm').toUpperCase(), margin - 3 * u, titleY, 112 * u * state.textScale / 100, contentWidth, {font: state.font, face: 'italic 800', color: titleColor});
  text(ctx, [state.year, state.identifier || state.subtitle].filter(Boolean).join('  ·  '), margin, metadataY, 13 * u * state.subtitleScale / 100, contentWidth, {face: '500', color: rgba(state.color, .72)});
  if (state.note) {
    let size = 14 * u * state.noteScale / 100;
    const wrap = () => {ctx.font = graphicCanvasFont('inter', size, '500'); const lines = []; let line = ''; for (const word of state.note.split(/\s+/)) { if (line && ctx.measureText(`${line} ${word}`).width > note.width) {lines.push(line); line = word;} else line = line ? `${line} ${word}` : word;} if (line) lines.push(line); return lines;};
    let lines = wrap(); while (lines.length * size * 1.25 > note.height && size > 10 * u) {size -= u; lines = wrap();}
    lines.forEach((line, i) => text(ctx, line, note.x, note.y + i * size * 1.25, size, note.width, {face: '500', color: rgba(state.color, .9)}));
  }
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  const rule = ctx.createLinearGradient(margin, 0, width - margin, 0);
  rule.addColorStop(0, rgba(state.accent, .65)); rule.addColorStop(.5, 'rgba(179,137,222,.22)'); rule.addColorStop(1, rgba(state.ownerAccent, .65));
  ctx.strokeStyle = rule; ctx.lineWidth = u; ctx.beginPath(); ctx.moveTo(margin, footerY); ctx.lineTo(width - margin, footerY); ctx.stroke();
  ctx.strokeStyle = rgba(state.color, .16); ctx.beginPath(); ctx.moveTo(width / 2, footerY + 26 * u); ctx.lineTo(width / 2, height - 48 * u); ctx.stroke();
  const panelWidth = (contentWidth - 64 * u) / 2;
  sections.forEach((section, index) => {
    const left = margin + index * (panelWidth + 64 * u), color = index ? state.ownerAccent : state.accent;
    const column = (panelWidth - 26 * u) / 2, right = left + column + 26 * u;
    text(ctx, index ? 'MY ESTIMATE' : 'OFFICIAL ESTIMATE', left, footerY + 26 * u, 15 * u, panelWidth, {face: '600', color});
    text(ctx, 'WIND', left, footerY + 63 * u, 11 * u, column, {face: '500', color: rgba(state.color, .58)});
    text(ctx, 'PRESSURE', right, footerY + 63 * u, 11 * u, column, {face: '500', color: rgba(state.color, .58)});
    metric(ctx, section.wind ? section.wind.mph.toFixed(1) : '—', 'mph', left, footerY + 84 * u, column, 54 * u, state, index ? color : state.color, u, '700');
    metric(ctx, section.pressure === null ? '—' : section.pressure.toFixed(1), state.pressureUnit, right, footerY + 84 * u, column, 54 * u, state, index ? color : state.color, u, '700');
    text(ctx, section.wind ? `${section.wind.knots.toFixed(1)} kt` : 'Not provided', left, footerY + 145 * u, 12 * u, column, {color: rgba(state.color, .58)});
    if (section.pressure === null) text(ctx, 'Not provided', right, footerY + 145 * u, 12 * u, column, {color: rgba(state.color, .58)});
  });
  ctx.restore();
}
