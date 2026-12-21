// Product pricing calculator: one pure function, used by the admin form and the server.
// The same file lives at frontend/src/lib/pricingMath.js. Keep both copies identical.
// Money is kept with full decimals here. Round only when showing it.

export const DEFAULT_PRICING_SETTINGS = {
  packagingCost: 36,
  courierFee: 350,
  shippingChargedToCustomer: 250,
  returnFee: 0,
  returnRate: 0.2,
  taxRate: 0.04,
  adCostPerOrder: 400,
  organicAdShare: 150,
  defaultProfitTarget: 266,
  roundingStep: true,
  currency: 'PKR',
};

export const DEFAULT_INBOUND_COST = 300;

function num(value, fallback = 0) {
  if (value === '' || value === null || value === undefined) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function hasValue(value) {
  return value !== '' && value !== null && value !== undefined && Number.isFinite(Number(value));
}

/** Fill missing settings with the defaults and say what is wrong, if anything. */
export function normalizePricingSettings(raw = {}) {
  const d = DEFAULT_PRICING_SETTINGS;
  const settings = {
    packagingCost: num(raw.packagingCost, d.packagingCost),
    courierFee: num(raw.courierFee, d.courierFee),
    shippingChargedToCustomer: num(raw.shippingChargedToCustomer, d.shippingChargedToCustomer),
    returnFee: num(raw.returnFee, d.returnFee),
    returnRate: num(raw.returnRate, d.returnRate),
    taxRate: num(raw.taxRate, d.taxRate),
    adCostPerOrder: num(raw.adCostPerOrder, d.adCostPerOrder),
    organicAdShare: num(raw.organicAdShare, d.organicAdShare),
    defaultProfitTarget: num(raw.defaultProfitTarget, d.defaultProfitTarget),
    roundingStep: raw.roundingStep === undefined ? d.roundingStep : Boolean(raw.roundingStep),
    currency: raw.currency || d.currency,
  };
  return settings;
}

export function pricingSettingsError(settings) {
  const s = settings || {};
  if (!(s.returnRate >= 0 && s.returnRate < 0.9)) {
    return 'Return rate must be at least 0% and below 90%.';
  }
  if (!(s.taxRate >= 0 && s.taxRate < 0.5)) {
    return 'Govt tax must be at least 0% and below 50%.';
  }
  const money = [
    'packagingCost',
    'courierFee',
    'shippingChargedToCustomer',
    'returnFee',
    'adCostPerOrder',
    'organicAdShare',
    'defaultProfitTarget',
  ];
  for (const key of money) {
    if (!(Number.isFinite(s[key]) && s[key] >= 0)) return `${key} must be 0 or more.`;
  }
  return null;
}

/** Smallest price at or above value that ends in 99 (e.g. 2,298.50 -> 2,299). */
export function roundUpTo99(value) {
  return Math.ceil((value + 1) / 100) * 100 - 1;
}

/**
 * input: { buyingPrice, inboundCost, isAdvertised, adCostOverride, profitTarget, sellingPrice }
 * Returns { ok: false, reason } until there is enough to calculate.
 */
export function calculatePricing(input = {}, rawSettings = {}) {
  const settings = normalizePricingSettings(rawSettings);
  const settingsError = pricingSettingsError(settings);
  if (settingsError) return { ok: false, reason: 'settings', error: settingsError };

  const buyingPrice = num(input.buyingPrice, 0);
  if (!(buyingPrice > 0)) return { ok: false, reason: 'buyingPrice' };

  const inboundCost = Math.max(0, num(input.inboundCost, DEFAULT_INBOUND_COST));
  const isAdvertised = Boolean(input.isAdvertised);
  const adCostOverride = hasValue(input.adCostOverride) ? Math.max(0, Number(input.adCostOverride)) : null;
  const profitTarget = hasValue(input.profitTarget)
    ? Number(input.profitTarget)
    : settings.defaultProfitTarget;

  const r = settings.returnRate;
  const k = r / (1 - r);
  const adCost = adCostOverride != null ? adCostOverride : isAdvertised ? settings.adCostPerOrder : settings.organicAdShare;
  const adSource = adCostOverride != null ? 'override' : isAdvertised ? 'advertised' : 'organic';

  const courierPerDelivered = settings.courierFee * (1 + k);
  const packagingPerDelivered = settings.packagingCost * (1 + k);
  const returnFeePerDelivered = settings.returnFee * k;
  const baseCost = buyingPrice + inboundCost + courierPerDelivered + packagingPerDelivered + returnFeePerDelivered;
  const adCostPerDelivered = adCost * (1 + k);
  const totalCost = baseCost + adCostPerDelivered;
  // Govt tax is a share of what the customer pays (price + delivery) on a delivered order,
  // so the customer must pay cost / (1 - tax) for the order to cover its cost.
  const t = settings.taxRate;
  const breakEvenPrice = totalCost / (1 - t) - settings.shippingChargedToCustomer;
  const target = (totalCost + profitTarget) / (1 - t) - settings.shippingChargedToCustomer;
  const suggestedPrice = settings.roundingStep ? roundUpTo99(target) : Math.ceil(target);

  const result = {
    ok: true,
    settings,
    buyingPrice,
    inboundCost,
    isAdvertised,
    adCost,
    adSource,
    profitTarget,
    returnRate: r,
    taxRate: t,
    k,
    courierPerDelivered,
    packagingPerDelivered,
    returnFeePerDelivered,
    baseCost,
    adCostPerDelivered,
    totalCost,
    breakEvenPrice,
    suggestedPrice,
    sellingPrice: null,
    customerPays: null,
    taxAmount: null,
    profit: null,
    margin: null,
    maxAdCostPerOrder: null,
    status: null,
    lossAmount: 0,
  };

  const sellingPrice = num(input.sellingPrice, 0);
  if (sellingPrice > 0) {
    const customerPays = sellingPrice + settings.shippingChargedToCustomer;
    const taxAmount = customerPays * t;
    const profit = customerPays - taxAmount - totalCost;
    result.sellingPrice = sellingPrice;
    result.customerPays = customerPays;
    result.taxAmount = taxAmount;
    result.profit = profit;
    result.margin = (profit / customerPays) * 100;
    result.maxAdCostPerOrder = (customerPays - taxAmount - baseCost) / (1 + k);
    result.status = profit >= profitTarget ? 'good' : profit > 0 ? 'low' : 'loss';
    result.lossAmount = profit < 0 ? Math.round(-profit) : 0;
  }
  return result;
}
