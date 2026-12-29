import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { validate } from '../middleware/validate.js';
import { requireMallAdmin } from './middleware/mallAuth.js';
import { postexConfigured } from './lib/postexApi.js';
import {
  accountAddresses,
  bookOrder,
  bookingQuote,
  cancelBooking,
  labelsPdf,
  listAdvice,
  loadPostexSettings,
  loadSheetPdf,
  parcelList,
  refreshNow,
  savePostexSettings,
  sendAdvice,
  syncAll,
} from './lib/postex.js';

/** Admin → PostEx: booking, live tracking, labels, load sheets and delivery advice. Admin only. */
const router = Router();
router.use(['/admin/postex', '/admin/orders/:id/postex'], requireMallAdmin, (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
router.param('id', (_req, _res, next, id) => next(mongoose.isValidObjectId(id) ? undefined : new HttpError(404, 'Order not found')));

const orderIds = z.array(z.string().regex(/^[a-f0-9]{24}$/i)).min(1, 'Tick at least one parcel.').max(200);

const bookSchema = z.object({
  city: z.string().trim().min(1, 'Pick the city.').max(80),
  /** The amount the admin saw. Booking stops if it changed. */
  codAmount: z.number().int().min(0),
  pieces: z.number().int().min(1).max(500),
  parcels: z.number().int().min(1).max(20),
  /** Kilograms. */
  weight: z.number().min(0.1, 'Enter the parcel weight in kg.').max(100),
  notes: z.string().trim().max(200).optional().default(''),
});

const adviceSchema = z.object({
  action: z.enum(['retry', 'return']),
  remarks: z.string().trim().min(3, 'Write a short note for PostEx.').max(200),
});

function sendPdf(res, pdf, name) {
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${name}.pdf"` });
  res.send(pdf);
}

router.get(
  '/admin/postex',
  asyncHandler(async (_req, res) => {
    const configured = postexConfigured();
    const [settings, parcels] = await Promise.all([loadPostexSettings(), parcelList()]);
    let addresses = [];
    let error = '';
    if (configured) {
      try {
        addresses = await accountAddresses();
      } catch (err) {
        error = err.message;
      }
    }
    res.json({ configured, connected: configured && !error, error, settings, addresses, parcels });
  })
);

router.put(
  '/admin/postex/settings',
  validate(z.object({ pickupAddressCode: z.string().trim().max(60).optional(), returnAddressCode: z.string().trim().max(60).optional() })),
  asyncHandler(async (req, res) => res.json({ settings: await savePostexSettings(req.body) }))
);

router.post(
  '/admin/postex/sync',
  asyncHandler(async (_req, res) => res.json({ result: await syncAll({ maxAgeMs: 60 * 1000 }) }))
);

router.post(
  '/admin/postex/labels',
  validate(z.object({ orderIds: orderIds.max(10, 'PostEx prints at most 10 labels at a time.') })),
  asyncHandler(async (req, res) => sendPdf(res, await labelsPdf(req.body.orderIds), 'postex-labels'))
);

router.post(
  '/admin/postex/load-sheet',
  validate(z.object({ orderIds })),
  asyncHandler(async (req, res) => sendPdf(res, await loadSheetPdf(req.body.orderIds), 'postex-load-sheet'))
);

/** Order changes answer with { ok }: the screen then reloads the order the usual way. */
router.get(
  '/admin/orders/:id/postex/quote',
  asyncHandler(async (req, res) => res.json({ quote: await bookingQuote(req.params.id) }))
);

router.post(
  '/admin/orders/:id/postex/book',
  validate(bookSchema),
  asyncHandler(async (req, res) => {
    const { order, recovered } = await bookOrder(req.params.id, req.body);
    res.json({ ok: true, trackingNumber: order.shipping.trackingNumber, recovered });
  })
);

router.post(
  '/admin/orders/:id/postex/refresh',
  asyncHandler(async (req, res) => {
    await refreshNow(req.params.id);
    res.json({ ok: true });
  })
);

router.post(
  '/admin/orders/:id/postex/cancel',
  asyncHandler(async (req, res) => {
    await cancelBooking(req.params.id);
    res.json({ ok: true });
  })
);

router.get(
  '/admin/orders/:id/postex/advice',
  asyncHandler(async (req, res) => res.json({ items: await listAdvice(req.params.id) }))
);

router.post(
  '/admin/orders/:id/postex/advice',
  validate(adviceSchema),
  asyncHandler(async (req, res) => {
    await sendAdvice(req.params.id, req.body.action, req.body.remarks);
    res.json({ ok: true });
  })
);

export default router;
