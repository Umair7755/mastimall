import { MallSetting } from '../models/Setting.js';
import { Product } from '../models/Product.js';
import { calculatePricing, normalizePricingSettings } from './pricingMath.js';

export async function loadPricingSettings() {
  const doc = await MallSetting.findOne({ key: 'pricing' }).lean();
  return {
    settings: normalizePricingSettings(doc?.value || {}),
    updatedAt: doc?.updatedAt || null,
  };
}

export async function savePricingSettings(input) {
  const value = normalizePricingSettings(input);
  const doc = await MallSetting.findOneAndUpdate(
    { key: 'pricing' },
    { value },
    { upsert: true, new: true }
  ).lean();
  return { settings: value, updatedAt: doc?.updatedAt || new Date() };
}

/** The price the customer is actually charged: the sale price when one is set. */
export function sellingPriceOf(product) {
  const price = Number(product?.price) || 0;
  const sale = Number(product?.salePrice) || 0;
  return sale > 0 && sale < price ? sale : price;
}

export function pricingInputOf(product) {
  const p = product?.pricing || {};
  return {
    buyingPrice: p.buyingPrice,
    inboundCost: p.inboundCost,
    isAdvertised: p.isAdvertised,
    adCostOverride: p.adCostOverride,
    profitTarget: p.profitTarget,
    sellingPrice: sellingPriceOf(product),
  };
}

/** Clean the admin's inputs and add a fresh snapshot, or return undefined if there is nothing to store. */
export function buildPricingSnapshot(rawPricing, product, settings) {
  if (!rawPricing) return undefined;
  const clean = {
    buyingPrice: rawPricing.buyingPrice ?? null,
    inboundCost: rawPricing.inboundCost ?? null,
    isAdvertised: Boolean(rawPricing.isAdvertised),
    adCostOverride: rawPricing.adCostOverride ?? null,
    profitTarget: rawPricing.profitTarget ?? null,
  };
  const result = calculatePricing(
    { ...clean, sellingPrice: sellingPriceOf(product) },
    settings
  );
  return {
    ...clean,
    breakEvenPrice: result.ok ? result.breakEvenPrice : null,
    suggestedPrice: result.ok ? result.suggestedPrice : null,
    profitAtPrice: result.ok ? result.profit : null,
    calculatedAt: new Date(),
  };
}

/** Live profit for a product with today's settings, for the products list. */
export function liveProfitOf(product, settings) {
  const result = calculatePricing(pricingInputOf(product), settings);
  if (!result.ok || result.profit == null) return null;
  return {
    profit: result.profit,
    margin: result.margin,
    status: result.status,
    profitTarget: result.profitTarget,
    suggestedPrice: result.suggestedPrice,
  };
}

/** How many costed products miss their profit target with today's settings. */
export async function pricingSummary() {
  const { settings, updatedAt } = await loadPricingSettings();
  const products = await Product.find({ 'pricing.buyingPrice': { $gt: 0 }, status: { $ne: 'archived' } })
    .select('title price salePrice pricing')
    .lean();
  let belowTarget = 0;
  let losing = 0;
  let staleBelowTarget = 0;
  for (const product of products) {
    const live = liveProfitOf(product, settings);
    if (!live) continue;
    if (live.status !== 'good') {
      belowTarget += 1;
      const calculatedAt = product.pricing?.calculatedAt;
      if (updatedAt && calculatedAt && new Date(calculatedAt) < new Date(updatedAt)) staleBelowTarget += 1;
    }
    if (live.status === 'loss') losing += 1;
  }
  return {
    costed: products.length,
    belowTarget,
    losing,
    settingsChangedBelowTarget: staleBelowTarget,
    settingsUpdatedAt: updatedAt,
  };
}
