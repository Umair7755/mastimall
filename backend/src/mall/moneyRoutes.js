import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { validate } from '../middleware/validate.js';
import { requireMallAdmin } from './middleware/mallAuth.js';
import { MoneyEntry, MONEY_ACCOUNTS, MONEY_KINDS } from './models/MoneyEntry.js';
import { CourierSettlement } from './models/CourierSettlement.js';
import {
  accountBalances,
  cashBook,
  courierPending,
  createSettlement,
  deleteSettlement,
  loadMoneySettings,
  moneySummary,
  presentEntry,
  presentSettlement,
  saveMoneySettings,
  todayKey,
} from './lib/money.js';

/** Admin → Money: couriers' payments, cash book, capital and expenses. Owner only (admin token). */
const router = Router();
router.use('/admin/money', requireMallAdmin, (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

const DAY = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date.');
const ACCOUNT = z.enum(MONEY_ACCOUNTS);

const entrySchema = z
  .object({
    date: DAY,
    kind: z.enum(MONEY_KINDS),
    category: z.string().trim().max(60).optional().default(''),
    amount: z.number().int('Use whole rupees.').min(1, 'Enter the amount.').max(100_000_000),
    account: ACCOUNT,
    toAccount: z.union([ACCOUNT, z.literal('')]).optional().default(''),
    note: z.string().trim().max(300).optional().default(''),
  })
  .superRefine((value, ctx) => {
    if (value.kind === 'transfer' && (!value.toAccount || value.toAccount === value.account)) {
      ctx.addIssue({ code: 'custom', path: ['toAccount'], message: 'Pick a different account to move the money to.' });
    }
    if (value.kind === 'expense' && !value.category) {
      ctx.addIssue({ code: 'custom', path: ['category'], message: 'Pick the expense type.' });
    }
  });

const settlementSchema = z.object({
  courier: z.string().trim().min(1).max(60),
  date: DAY,
  received: z.number().int('Use whole rupees.').min(0).max(100_000_000),
  account: ACCOUNT.optional().default('bank'),
  reference: z.string().trim().max(120).optional().default(''),
  note: z.string().trim().max(300).optional().default(''),
  orderIds: z.array(z.string().min(1)).min(1, 'Tick the parcels this payment is for.').max(500),
});

const settingsSchema = z.object({
  couriers: z
    .array(z.object({ name: z.string().trim().min(1).max(40), trackUrl: z.string().trim().max(300).optional().default('') }))
    .min(1)
    .max(20),
  expenseTypes: z.array(z.string().trim().min(1).max(40)).min(1).max(40),
});

function range(query) {
  const today = todayKey();
  const ok = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const to = ok(query.to) ? query.to : today;
  const from = ok(query.from) ? query.from : `${to.slice(0, 7)}-01`;
  if (from > to) throw new HttpError(400, 'The start date is after the end date.');
  return { from, to };
}

router.get(
  '/admin/money/settings',
  asyncHandler(async (_req, res) => res.json({ settings: await loadMoneySettings() }))
);

router.put(
  '/admin/money/settings',
  validate(settingsSchema),
  asyncHandler(async (req, res) => res.json({ settings: await saveMoneySettings(req.body) }))
);

router.get(
  '/admin/money/summary',
  asyncHandler(async (req, res) => res.json({ summary: await moneySummary(range(req.query)) }))
);

router.get(
  '/admin/money/pending',
  asyncHandler(async (_req, res) => res.json(await courierPending()))
);

router.get(
  '/admin/money/balances',
  asyncHandler(async (_req, res) => res.json({ balances: await accountBalances() }))
);

router.get(
  '/admin/money/settlements',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const query = req.query.courier ? { courier: String(req.query.courier) } : {};
    const [total, rows] = await Promise.all([
      CourierSettlement.countDocuments(query),
      CourierSettlement.find(query).sort({ date: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ]);
    res.json({ items: rows.map(presentSettlement), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

router.post(
  '/admin/money/settlements',
  validate(settlementSchema),
  asyncHandler(async (req, res) => res.status(201).json({ settlement: await createSettlement(req.body) }))
);

router.delete(
  '/admin/money/settlements/:id',
  asyncHandler(async (req, res) => {
    await deleteSettlement(req.params.id);
    res.json({ ok: true });
  })
);

router.get(
  '/admin/money/book',
  asyncHandler(async (req, res) => {
    const dates = range(req.query);
    res.json({ ...dates, rows: await cashBook(dates) });
  })
);

router.post(
  '/admin/money/entries',
  validate(entrySchema),
  asyncHandler(async (req, res) => {
    const body = { ...req.body, toAccount: req.body.kind === 'transfer' ? req.body.toAccount : '' };
    const entry = await MoneyEntry.create(body);
    res.status(201).json({ entry: presentEntry(entry.toObject()) });
  })
);

router.put(
  '/admin/money/entries/:id',
  validate(entrySchema),
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Entry not found.');
    const body = { ...req.body, toAccount: req.body.kind === 'transfer' ? req.body.toAccount : '' };
    const entry = await MoneyEntry.findByIdAndUpdate(req.params.id, { $set: body }, { new: true }).lean();
    if (!entry) throw new HttpError(404, 'Entry not found.');
    res.json({ entry: presentEntry(entry) });
  })
);

router.delete(
  '/admin/money/entries/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Entry not found.');
    const gone = await MoneyEntry.findByIdAndDelete(req.params.id);
    if (!gone) throw new HttpError(404, 'Entry not found.');
    res.json({ ok: true });
  })
);

/** Spreadsheet (CSV, opens in Excel) of every money movement in the dates. */
router.get(
  '/admin/money/export',
  asyncHandler(async (req, res) => {
    const dates = range(req.query);
    const rows = await cashBook(dates);
    const cell = (v) => {
      const text = String(v ?? '');
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const lines = [
      ['Date', 'Type', 'Details', 'Note', 'Account', 'Money in', 'Money out'].join(','),
      ...rows
        .slice()
        .reverse()
        .map((r) =>
          [r.date, r.kind, r.label, r.note, r.kind === 'transfer' ? `${r.account} → ${r.toAccount}` : r.account, r.in || '', r.out || '']
            .map(cell)
            .join(',')
        ),
    ];
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="masti-mall-money-${dates.from}-to-${dates.to}.csv"`);
    res.send(`﻿${lines.join('\r\n')}`);
  })
);

export default router;
