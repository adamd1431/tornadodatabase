const singleLine = value => String(value ?? '').replace(/\s+/g, ' ').trim();

export function formatRankedListText(entries) {
  return entries.map((entry, index) => {
    const name = singleLine(entry.name) || 'Unavailable record';
    const estimate = singleLine(entry.estimate);
    const wind = /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(estimate)
      ? `${estimate}MPH` : estimate.replace(/\s*mph$/i, 'MPH');
    return `#${entry.rank ?? index + 1}. ${name}${wind ? `: ${wind}` : ''}`;
  }).join('\n');
}

export async function copyRankedList(entries) {
  const text = formatRankedListText(entries);
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    window.prompt('Copy this list:', text);
    return false;
  }
}
