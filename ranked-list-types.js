import { cyclonePeak, loadCyclones, cycloneYear, cycloneIntensityValue, cycloneIntensityLabel } from './cyclones.js';

export function numericRankEstimate(value) {
  if (!['number', 'string'].includes(typeof value)) return null;
  const text = String(value).trim();
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

// Text estimates keep their slots; only numeric entries participate in sorting.
// Equal estimates retain their existing order. Never mutate the stored records.
export function sortNumericRankEstimates(items, estimate = item => item.estimate) {
  const values = items.map(item => ({ item, value: numericRankEstimate(estimate(item)) }));
  const sorted = values.filter(item => item.value !== null).sort((a, b) => b.value - a.value);
  let next = 0;
  return values.map(item => item.value === null ? item.item : sorted[next++].item);
}

export function rankTornadoEstimates(rows, estimate = row => row.wind_estimate) {
  const ranked = rows.filter(row => row.opinion_rank >= 1 && row.opinion_rank <= 100)
    .slice().sort((a, b) => a.opinion_rank - b.opinion_rank);
  const sorted = sortNumericRankEstimates(ranked, estimate);
  const ranks = new Map(sorted.map((row, index) => [String(row.id), ranked[index].opinion_rank]));
  return rows.map(row => ranks.has(String(row.id)) ? { ...row, opinion_rank: ranks.get(String(row.id)) } : row);
}

export async function resolveRankedListOwners(client, lists) {
  const owners = [...new Set(lists.filter(list => rankedListType(list) === 'cyclones').map(list => list.owner_id).filter(Boolean))];
  const flags = new Map(await Promise.all(owners.map(async id => {
    const { data, error } = await client.rpc('utwx_is_owner', { check_user_id: id });
    if (error) throw error;
    return [String(id), data === true];
  })));
  return lists.map(list => ({ ...list, _usesOwnerEstimates: flags.get(String(list.owner_id)) === true }));
}

export function rankedListUsesOwnerEstimates(list) {
  return rankedListType(list) === 'cyclones' && list?._usesOwnerEstimates === true;
}

export function rankedListRecord(row, list) {
  if (!row || !rankedListUsesOwnerEstimates(list)) return row;
  const wind = cycloneIntensityValue(row, 'owner_estimated_winds_mph');
  const pressure = cycloneIntensityValue(row, 'owner_estimated_pressure_mb');
  return { ...row, peak_winds_mph: numericRankEstimate(wind), peak_winds_mph_text: String(wind).trim() || null,
    peak_winds_kts_text: null, lowest_pressure_mb: numericRankEstimate(pressure), lowest_pressure_mb_text: String(pressure).trim() || null };
}

export function rankedListEstimate(entry, row, list) {
  return rankedListUsesOwnerEstimates(list)
    ? String(cycloneIntensityValue(row, 'owner_estimated_winds_mph')).trim()
    : String(entry?.estimate ?? '').trim();
}

export function rankedListExportEstimate(entry, row, list) {
  if (!rankedListUsesOwnerEstimates(list)) return rankedListEstimate(entry, row, list);
  return [cycloneIntensityLabel(row, 'owner_estimated_winds_mph', 'MPH', ''),
    cycloneIntensityLabel(row, 'owner_estimated_pressure_mb', 'mb', '')].filter(Boolean).join(' · ');
}

export function rankListEntries(entries, catalog, list) {
  const records = new Map(catalog.map(row => [String(row.id), row]));
  return sortNumericRankEstimates(entries, entry => rankedListEstimate(entry, records.get(String(entry.id)), list));
}

// Lists created before list types were introduced contain tornado IDs.
export function rankedListType(list) {
  return list?.list_type === 'cyclones' ? 'cyclones' : 'tornadoes';
}

export function rankedListLabel(list, plural = true) {
  return rankedListType(list) === 'cyclones'
    ? (plural ? 'tropical cyclones' : 'tropical cyclone')
    : (plural ? 'tornadoes' : 'tornado');
}

export function rankedListSearchText(row, list) {
  return (rankedListType(list) === 'cyclones'
    ? `${row.name || ''} ${cycloneYear(row)} ${row.peak_winds_mph_text || row.peak_winds_kts_text || row.peak_winds_mph || ''} ${row.lowest_pressure_mb_text || row.lowest_pressure_mb || ''}`
    : `${row.name || ''} ${row.states || ''} ${row.date || ''}`).toLowerCase();
}

export function rankedGeneratorRecord(row, list) {
  if (rankedListType(list) !== 'cyclones') return row;
  row = rankedListRecord(row, list);
  return { ...row, _recordType: 'cyclones', date: cycloneYear(row), states: [], intensity: cyclonePeak(row.peak_winds_mph).label };
}

export async function loadRankedListCatalog(client, list) {
  if (rankedListType(list) === 'cyclones') return loadCyclones(client);
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from('tornadoes').select('*').eq('status', 'approved').order('id').range(from, from + 999);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < 1000) return rows;
  }
}
