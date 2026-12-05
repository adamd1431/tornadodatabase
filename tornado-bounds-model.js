export function calculateTornadoBounds(lower, upper, upperConfidence, curve = 'upward') {
  const values = [lower, upper, upperConfidence].map(value =>
    (typeof value === 'number' || typeof value === 'string' && value.trim() !== '') ? Number(value) : NaN);
  if (!values.every(Number.isFinite)) throw new Error('Enter both bounds and the upper-bound confidence.');
  const [low, high, highWeight] = values;
  if (low < 0 || high < 0) throw new Error('Wind bounds must be zero or greater.');
  if (low > high) throw new Error('The lower bound must not exceed the upper bound.');
  if (highWeight < 0 || highWeight > 100) throw new Error('Upper-bound confidence must be between 0 and 100.');
  if (!['upward', 'smooth', 'linear'].includes(curve)) throw new Error('Choose a supported confidence curve.');
  const lowWeight = 100 - highWeight, confidence = highWeight / 100;
  const blended = (confidence + confidence ** (3 / 2)) / 2;
  // Continuous saturation: 0% input gives 0% influence and 100% gives 70%.
  // There is no clamp or flat cutoff in the weighting formula.
  const upperShare = curve === 'upward' ? -Math.expm1(Math.log(0.3) * blended) : curve === 'smooth' ? confidence * confidence * (3 - 2 * confidence) : confidence;
  return {estimate: low + (high - low) * upperShare, lower: low, upper: high,
    curve, lowerConfidence: lowWeight, upperConfidence: highWeight, lowerShare: 1 - upperShare, upperShare};
}
