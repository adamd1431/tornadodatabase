import { graphicCanvasFont } from './graphic-fonts.js';
import { drawCoverImageTreatment } from './cyclone-comparison-styles.js?v=violet-grade-1';

const WHITE = '#ffffff', MUTED = 'rgba(255,255,255,.65)';
export const CLEAN_GLASS_APPEARANCE = Object.freeze({font:'cormorantGaramond',color:WHITE,accent:WHITE,ownerAccent:'#9fe8dc',coverFilter:'none',auraStrength:28,headingAlign:'left',cornerRadius:0});
const rounded = (ctx, box, radius) => {ctx.beginPath();ctx.roundRect(box.x, box.y, box.width, box.height, radius);};

export function cleanGlassLayout(state, width, height) {
  const margin = .055 * width, titleScale = state.textScale / 100;
  const subtitleScale = state.subtitleScale / 135, hasNote = Boolean(state.note);
  const contentHeight = (.30 + .17 * titleScale + .012 + .03 * subtitleScale + (hasNote ? .081 : 0)) * width;
  const fit = Math.min(1, Math.max(.01, (height - 3 * margin) / contentHeight));
  const panel = {x: margin, y: height - margin - .30 * width * fit, width: width - 2 * margin, height: .30 * width * fit};
  const metadata = {x: margin, y: panel.y - margin - .03 * width * subtitleScale * fit, width: panel.width, height: .03 * width * subtitleScale * fit};
  const title = {x: margin, y: metadata.y - (.012 + .17 * titleScale) * width * fit, width: panel.width, height: .17 * width * titleScale * fit};
  const note = {x: margin, y: title.y - .081 * width * fit, width: panel.width, height: .065 * width * fit};
  const padding = 0, labelWidth = .13 * width, columnGap = .04 * width;
  const start = panel.x + padding + labelWidth + .02 * width;
  const columnWidth = (panel.width - 2 * padding - labelWidth - .02 * width - columnGap) / 2;
  return {margin, fit, panel, title, metadata, note, padding, labelX: panel.x + padding, labelWidth,
    columns: [0, 1].map(i => ({x: start + i * (columnWidth + columnGap), width: columnWidth})),
    headerBaseline: panel.y + .055 * width * fit, windBaseline: panel.y + .143 * width * fit,
    ktBaseline: panel.y + .174 * width * fit, pressureBaseline: panel.y + .228 * width * fit};
}

// Fit ink bounds as well as advance width, including italic overhangs.
export function fittedText(ctx, value, box, {font = 'inter', face = '500', size, color = MUTED, align = 'left', baseline, tracking = 0} = {}) {
  ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  let metrics, ascent, descent, left, right;
  const measure = () => {
    ctx.font = graphicCanvasFont(font, size, face); ctx.letterSpacing = `${tracking * size}px`;
    metrics = ctx.measureText(String(value));
    ascent = metrics.actualBoundingBoxAscent ?? size * .8; descent = metrics.actualBoundingBoxDescent ?? size * .2;
    left = Math.max(0, metrics.actualBoundingBoxLeft ?? 0);
    right = Math.max(metrics.width, metrics.actualBoundingBoxRight ?? metrics.width);
  };
  measure();
  const shrink = Math.min(1, box.width / Math.max(1, left + right), box.height / Math.max(1, ascent + descent));
  if (shrink < 1) {size *= shrink; measure();}
  const x = align === 'right' ? box.x + box.width - right : box.x + left;
  const y = baseline ?? box.y + box.height - descent;
  ctx.fillStyle = color; ctx.fillText(String(value), x, y);
  ctx.restore(); return {size, x, y, left: x - left, right: x + right, top: y - ascent, bottom: y + descent};
}

function photoFilter(state) {
  return `saturate(.88)${state.monochrome ? ' grayscale(1)' : ''}${state.enhance ? ' contrast(1.14) saturate(1.1)' : ''}`;
}

function background(ctx, image, state, frame, width, height, imageFrame) {
  const base = ctx.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, '#18141f'); base.addColorStop(1, '#080610');
  ctx.fillStyle = base; ctx.fillRect(0, 0, width, height);
  if (image) {
    const crop = imageFrame(image.width, image.height, width, height, frame);
    ctx.save(); ctx.filter = photoFilter(state); ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height); ctx.restore();
    if (state.coverFilter !== 'none') drawCoverImageTreatment(ctx, state, width, height);
  }
  const depth = state.auraStrength / 100;
  const vignette = ctx.createRadialGradient(width / 2, height * .4, Math.min(width, height) * .12, width / 2, height * .4, Math.hypot(width, height) * .56);
  vignette.addColorStop(0, 'rgba(8,6,16,0)'); vignette.addColorStop(.42, 'rgba(8,6,16,0)');
  vignette.addColorStop(1, `rgba(8,6,16,${.4 + depth * .4})`);
  ctx.fillStyle = vignette; ctx.fillRect(0, 0, width, height);
  const shadeTop = Math.min(height * .65, cleanGlassLayout(state, width, height).title.y);
  const shade = ctx.createLinearGradient(0, shadeTop, 0, height);
  shade.addColorStop(0, 'rgba(8,6,16,0)'); shade.addColorStop(.48, 'rgba(8,6,16,.68)');
  shade.addColorStop(.88, '#080610'); shade.addColorStop(1, '#080610');
  ctx.fillStyle = shade; ctx.fillRect(0, shadeTop, width, height - shadeTop);
}

export function noteText(ctx, state, box, size) {
  if (!state.note) return;
  ctx.save(); ctx.font = graphicCanvasFont('inter', size, '500'); ctx.letterSpacing = '0px';
  let line = ''; const lines = [];
  for (const word of state.note.split(/\s+/)) {
    if (line && ctx.measureText(`${line} ${word}`).width > box.width) {lines.push(line);line = word;}
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line); ctx.restore();
  const lineHeight = Math.min(size * 1.25, box.height / Math.max(1, lines.length));
  lines.forEach((value, i) => fittedText(ctx, value, {...box, y: box.y + i * lineHeight, height: lineHeight}, {size: Math.min(size, lineHeight / 1.25)}));
}

export function drawCleanGlass(ctx, image, state, frame, inset, {width, height, sections, imageFrame, insetFrame}) {
  const layout = cleanGlassLayout(state, width, height), {margin, fit, panel, title, metadata, note, columns} = layout;
  ctx.save(); background(ctx, image, state, frame, width, height, imageFrame);
  if (image && inset && insetFrame) {
    ctx.save(); rounded(ctx, insetFrame, insetFrame.radius); ctx.clip(); ctx.filter = photoFilter(state);
    const crop = imageFrame(inset.width, inset.height, insetFrame.width, insetFrame.height);
    ctx.drawImage(inset, insetFrame.x + crop.x, insetFrame.y + crop.y, crop.width, crop.height); ctx.restore();
  }
  if (state.showCounter) fittedText(ctx, `PEAK ${state.peak} / ${state.total}`, {x: margin, y: margin, width: width - 2 * margin, height: .03 * width}, {size: .02 * width, align: 'right'});
  ctx.save();
  if (state.shadow) {ctx.shadowColor = 'rgba(0,0,0,.45)';ctx.shadowOffsetY = .004 * width;ctx.shadowBlur = .03 * width;}
  fittedText(ctx, state.name || 'Storm', title, {font: state.font, face: 'italic 600', size: .15 * width * fit * state.textScale / 100, color: state.color});
  ctx.restore();
  fittedText(ctx, [state.year, state.identifier || state.subtitle].filter(Boolean).join('  ·  '), metadata, {size: .024 * width * fit * state.subtitleScale / 135, color: 'rgba(255,255,255,.8)'});
  noteText(ctx, state, note, .02 * width * fit * state.noteScale / 170);
  const labelSize = .02 * width, labelHeight = .03 * width;
  const labels = (value, x, baseline) => fittedText(ctx, value, {x, y: baseline - labelHeight, width: layout.labelWidth, height: labelHeight}, {size: labelSize, baseline, tracking: .08});
  labels('Wind', layout.labelX, layout.windBaseline - .012 * width * fit);
  labels('Pressure', layout.labelX, layout.pressureBaseline - .012 * width * fit);
  ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.lineWidth = width / 1024;
  ctx.beginPath(); ctx.moveTo(columns[0].x + columns[0].width + .02 * width, panel.y + .035 * width * fit); ctx.lineTo(columns[0].x + columns[0].width + .02 * width, panel.y + panel.height - .035 * width * fit); ctx.stroke();
  const numberSize = .065 * width * fit, unitSize = numberSize * .38, gap = .008 * width;
  ctx.save(); ctx.font = graphicCanvasFont('inter', unitSize, '500'); ctx.letterSpacing = '0px';
  const unitWidth = Math.max(ctx.measureText('mph').width, ctx.measureText(state.pressureUnit).width); ctx.restore();
  sections.forEach((section, i) => {
    const col = columns[i], color = i ? state.ownerAccent : state.accent, numberRight = col.x + col.width - unitWidth - gap;
    fittedText(ctx, i ? 'My estimate' : 'Official estimate', {x: col.x, y: layout.headerBaseline - labelHeight, width: col.width, height: labelHeight}, {size: labelSize, baseline: layout.headerBaseline, align: 'right', tracking: .08, color: i ? state.ownerAccent : MUTED});
    for (const [value, unit, baseline] of [[section.wind ? section.wind.mph.toFixed(1) : '—', 'mph', layout.windBaseline], [section.pressure === null ? '—' : section.pressure.toFixed(1), state.pressureUnit, layout.pressureBaseline]]) {
      fittedText(ctx, value, {x: col.x, y: baseline - numberSize, width: numberRight - col.x, height: numberSize * 1.2}, {size: numberSize, color, baseline, align: 'right'});
      fittedText(ctx, unit, {x: numberRight + gap, y: baseline - unitSize, width: unitWidth, height: unitSize * 1.3}, {size: unitSize, baseline});
    }
    fittedText(ctx, section.wind ? `${section.wind.knots.toFixed(1)} kt` : 'Not provided', {x: col.x, y: layout.ktBaseline - labelHeight, width: numberRight - col.x, height: labelHeight}, {size: labelSize, baseline: layout.ktBaseline, align: 'right'});
    if (section.pressure === null) fittedText(ctx, 'Not provided', {x: col.x, y: layout.pressureBaseline + .008 * width, width: numberRight - col.x, height: labelHeight}, {size: labelSize, align: 'right'});
  });
  ctx.restore(); return layout;
}
