import { AGE_BANDS, AUDIENCES } from '../constants.js';

/**
 * Smart categories: a category can fill itself from product details (audience, age, price, sale)
 * on top of the products placed in it by hand.
 *
 * category.rule.mode
 *   'auto' (default) the rule is read from the category name, e.g. "Toys for Boys", "Everything Under Rs 1,999"
 *   'custom'         the fields saved on category.rule are used
 *   'off'            only products placed in the category by hand
 */

const AGE_RANGES = { '0-1': [0, 1], '1-3': [1, 3], '3-6': [3, 6], '6-12': [6, 12], '12-plus': [12, 99] };

/** Words that say nothing about which products belong, so they may surround a rule. */
const FILLER = new Set(
  (
    'a all an and any at big buy by child children collection corner everything find for from gift gifts great in item items ' +
    'kid kids more of on only or our pick picks price prices priced product products rs pkr rupees shop store the things ' +
    'to toy toys under up with years year yrs yr age ages aged old best mega super hot'
  ).split(' ')
);

const number = (text) => Number(String(text).replace(/,/g, ''));

/**
 * Read a rule from a category name. Returns null unless the WHOLE name is about audience, age, price or sale:
 * "Toys for Boys" is a rule, "Boys Clothing" or "Remote Cars under 2000" is an ordinary category.
 */
export function ruleFromName(name) {
  let text = ` ${String(name || '').toLowerCase().replace(/[’']/g, '').replace(/[–—]/g, '-')} `;
  const rule = {};
  const take = (pattern, apply) => {
    const match = text.match(pattern);
    if (!match) return false;
    apply(match);
    text = text.replace(match[0], ' ');
    return true;
  };
  const money = '(?:rs\\.?|pkr)?\\s*(\\d[\\d,]*)(?:\\s*(?:rs|pkr|rupees))?(?![\\d%])';

  // Sale first, so the number in "save up to 50%" is never read as a price.
  if (/\b(sale|deals?|offers?|discounts?|discounted|clearance|savings?|save)\b/.test(text)) {
    rule.onSale = true;
    text = text
      .replace(/\b(flat|up\s?to)?\s*\d+\s*%(\s*off)?/g, ' ')
      .replace(/\b(sale|deals?|offers?|discounts?|discounted|clearance|savings?|save|off)\b/g, ' ');
  }

  const priced = (low, high) => {
    if (low != null && low >= 50) rule.minPrice = low;
    if (high != null && high >= 50) rule.maxPrice = high;
  };
  // Ages are small numbers, so a number under 50 is never treated as a price.
  take(new RegExp(`\\b(?:rs\\.?|pkr)\\s*(\\d[\\d,]{2,})\\s*(?:-|to)\\s*(?:rs\\.?|pkr)?\\s*(\\d[\\d,]{2,})`), (m) =>
    priced(number(m[1]), number(m[2]))
  ) ||
    take(new RegExp(`\\b(?:under|below|less than|up ?to|within|max)\\s*${money}`), (m) => {
      if (number(m[1]) >= 50) priced(null, number(m[1]));
      else text += ' unknown ';
    }) ||
    take(new RegExp(`\\b(?:above|over|more than|from)\\s*${money}`), (m) => {
      if (number(m[1]) >= 50) priced(number(m[1]), null);
      else text += ' unknown ';
    }) ||
    take(/\b(?:rs\.?|pkr)\s*(\d[\d,]{2,})\s*(?:\+|plus|(?:and|&)\s*(?:above|up))/, (m) => priced(number(m[1]), null));

  const ages = (from, to) => {
    const bands = AGE_BANDS.filter((band) => {
      const [low, high] = AGE_RANGES[band];
      return from < high && to > low;
    });
    if (bands.length) rule.ageBands = bands;
  };
  take(/\b(\d{1,2})\s*-\s*(\d{1,2})\s*months?\b/, (m) => ages(Number(m[1]) / 12, Number(m[2]) / 12)) ||
    take(/\b(\d{1,2})\s*(?:-|to)\s*(\d{1,2})\b/, (m) => ages(Number(m[1]), Number(m[2]))) ||
    take(/\b(\d{1,2})\s*(?:\+|plus\b|(?:years?\s*)?and (?:up|above)\b)/, (m) => ages(Number(m[1]), 99));

  const audience = [];
  if (take(/\b(baby|babies|infants?|newborns?)\b/, () => {})) audience.push('baby');
  if (take(/\bboys?\b/, () => {})) audience.push('boys');
  if (take(/\bgirls?\b/, () => {})) audience.push('girls');
  if (take(/\b(unisex|everyone)\b/, () => {})) audience.push('unisex');
  if (audience.length) rule.audience = audience;

  if (!Object.keys(rule).length) return null;
  const leftover = text.split(/[^a-z0-9]+/).filter((word) => word && !FILLER.has(word));
  return leftover.length ? null : rule;
}

function cleanRule(rule) {
  const out = {};
  const audience = (rule.audience || []).filter((item) => AUDIENCES.includes(item));
  const ageBands = (rule.ageBands || []).filter((item) => AGE_BANDS.includes(item));
  if (audience.length) out.audience = audience;
  if (ageBands.length) out.ageBands = ageBands;
  if (rule.minPrice > 0) out.minPrice = rule.minPrice;
  if (rule.maxPrice > 0) out.maxPrice = rule.maxPrice;
  if (rule.onSale) out.onSale = true;
  return Object.keys(out).length ? out : null;
}

/** The rule in force for a category, or null for an ordinary category. */
export function effectiveRule(category) {
  const mode = category?.rule?.mode || 'auto';
  if (mode === 'off') return null;
  return mode === 'custom' ? cleanRule(category.rule) : ruleFromName(category?.name);
}

export const ON_SALE = { $expr: { $and: [{ $gt: ['$salePrice', 0] }, { $lt: ['$salePrice', '$price'] }] } };

/**
 * Products for an audience, shared by /for/..., the "For" filter and smart categories so they always agree.
 * "Everyone" toys suit boys and girls; for babies only when the toy is marked for ages 0-3.
 */
export function audienceMatch(values = []) {
  const list = values.filter((value) => AUDIENCES.includes(value));
  if (!list.length) return null;
  if (list.some((value) => value !== 'baby')) return { audience: { $in: [...new Set([...list, 'unisex'])] } };
  return { $or: [{ audience: 'baby' }, { audience: 'unisex', ageBands: { $in: ['0-1', '1-3'] } }] };
}

/** Mongo conditions for a rule. Every part must match. effectivePrice is the sale price when there is one. */
export function ruleMatch(rule) {
  const parts = [];
  const audience = audienceMatch(rule.audience);
  if (audience) parts.push(audience);
  if (rule.ageBands?.length) parts.push({ ageBands: { $in: rule.ageBands } });
  if (rule.minPrice != null || rule.maxPrice != null) {
    const price = {};
    if (rule.minPrice != null) price.$gte = rule.minPrice;
    if (rule.maxPrice != null) price.$lte = rule.maxPrice;
    parts.push({ effectivePrice: price });
  }
  if (rule.onSale) parts.push(ON_SALE);
  return { $and: parts };
}

/** Products shown in a group of categories: placed there, also listed there, or matching a smart rule. */
export function categoriesMatch(categories = []) {
  const ids = categories.map((item) => item._id);
  const rules = categories.map(effectiveRule).filter(Boolean);
  return { $or: [{ category: { $in: ids } }, { extraCategories: { $in: ids } }, ...rules.map(ruleMatch)] };
}
