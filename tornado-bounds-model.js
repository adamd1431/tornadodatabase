export function calculateTornadoBounds(lower, upper, lowerConfidence, upperConfidence) {
  const values = [lower, upper, lowerConfidence, upperConfidence].map(value =>
    (typeof value === 'number' || typeof value === 'string' && value.trim() !== '') ? Number(value) : NaN);
  if (!values.every(Number.isFinite)) throw new Error('Enter both bounds and both confidence scores.');
  const [low, high, lowWeight, highWeight] = values;
  if (low < 0 || high < 0) throw new Error('Wind bounds must be zero or greater.');
  if (low > high) throw new Error('The lower bound must not exceed the upper bound.');
  if ([lowWeight, highWeight].some(value => value < 0 || value > 100)) throw new Error('Confidence scores must be between 0 and 100.');
  const total = lowWeight + highWeight;
  if (!total) throw new Error('Give at least one bound a confidence score above zero.');
  const upperShare = highWeight / total;
  return {estimate: low + (high - low) * upperShare, lower: low, upper: high,
    lowerConfidence: lowWeight, upperConfidence: highWeight, lowerShare: lowWeight / total, upperShare};
}
