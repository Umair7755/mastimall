"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Banknote, Check, Coins, Copy, Gamepad2, ImagePlus, Loader2, Sparkles, X } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { useCheckoutSettings } from "@/hooks/useCheckoutSettings";
import { useCartReady } from "@/hooks/useStoreReady";
import { useQuote } from "@/hooks/useQuote";
import { FreeDeliveryMeter } from "@/components/cart/FreeDeliveryMeter";
import { signalBlacklisted } from "@/components/access/AccessGate";
import { apiFetch, isBlacklistedError } from "@/lib/browser";
import { ADVANCE_PLANS, advancePlanMeta } from "@/lib/advancePlans";
import { PAYMENT_METHODS } from "@/lib/constants";
import { readDraft, writeDraft } from "@/lib/draft";
import { CHECKOUT_CONTACT_EVENT } from "@/components/analytics/StoreAnalytics";
import { formatPkr } from "@/lib/format";
import { isPkMobile, normalizePhone } from "@/lib/phone";
import { useCart } from "@/store/cart";
import { cn } from "@/lib/cn";
import { scrollToFirstError } from "@/lib/scrollToError";
import { trackInitiateCheckout, trackPurchase } from "@/lib/metaPixel";

const MAX_RECEIPT_BYTES = 2.5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const WALLET_METHODS = new Set(["jazzcash", "easypaisa"]);
const ALLOWED_PAYMENTS = new Set(["cod", "jazzcash", "easypaisa"]);
const ALLOWED_ADVANCE = new Set(["none", "25", "50", "100"]);

const schema = z.object({
  name: z.string().trim().min(2, "Please enter the name for the parcel."),
  phone: z.string().trim().refine((value) => isPkMobile(value), "Phone number should look like 03XX-XXXXXXX."),
  email: z
    .string()
    .trim()
    .max(120)
    .refine((value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "Enter a valid email."),
  whatsapp: z
    .string()
    .trim()
    .refine((value) => !value || isPkMobile(value), "WhatsApp should look like 03XX-XXXXXXX."),
  city: z.string().trim().min(2, "Enter your city."),
  address: z.string().trim().min(6, "Add the house number, street and area."),
  notes: z.string().trim().max(300).optional(),
  paymentMethod: z.enum(["cod", "jazzcash", "easypaisa"]),
  advancePlan: z.enum(["none", "25", "50", "100"]),
  acceptTerms: z.boolean().refine((value) => value === true, {
    message: "Please accept the Terms of Service to place your order.",
  }),
});

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read that image. Try another file."));
    reader.readAsDataURL(file);
  });
}

function PaymentLogo({ method }) {
  if (method === "cod") {
    return (
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
        <Banknote className="h-5 w-5" aria-hidden />
      </span>
    );
  }

  if (method === "jazzcash") {
    return (
      <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-xl bg-black ring-1 ring-black/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/trust/jazzcash.png" alt="" width={40} height={40} className="h-full w-full object-cover" />
      </span>
    );
  }

  return (
    <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-xl bg-white ring-1 ring-black/10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/trust/easypaisa.jpg" alt="" width={40} height={40} className="h-8 w-8 object-contain" />
    </span>
  );
}

function CopyChip({ value }) {
  const [copied, setCopied] = useState(false);

  async function copy(event) {
    event.preventDefault();
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink shadow-sm ring-1 ring-black/5"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

/** Play & Earn credits at checkout: a switch when they can be used, a hint when the order is too small. */
function GameCreditsToggle({ credits, subtotal, on, onChange }) {
  if (!credits || !credits.enabled) return null;
  if (credits.balance <= 0) {
    return (
      <Link
        href="/play"
        className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100"
      >
        <Gamepad2 size={15} aria-hidden="true" />
        Kids can play games to win credits for the next order
      </Link>
    );
  }
  if (credits.usable <= 0) {
    const more = Math.max(0, credits.minOrder - subtotal);
    return (
      <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
        <Coins size={15} className="mt-px shrink-0" aria-hidden="true" />
        <span>
          You have <b>{formatPkr(credits.balance)}</b> game credits. They work on orders of {formatPkr(credits.minOrder)} or more
          {more > 0 ? <> (add {formatPkr(more)} more)</> : null}.
        </span>
      </p>
    );
  }
  return (
    <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-xl bg-gradient-to-r from-amber-100 to-amber-50 px-3 py-2.5 ring-1 ring-amber-300">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-300 text-amber-950 shadow-[0_2px_0_#d97706]">
        <Coins size={17} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">Use my game credits</span>
        <span className="block text-xs text-amber-900">
          Save {formatPkr(credits.usable)} · you have {formatPkr(credits.balance)} (up to {credits.maxPercent}% of toys)
        </span>
      </span>
      <input type="checkbox" className="peer sr-only" checked={on} onChange={(event) => onChange(event.target.checked)} />
      <span
        aria-hidden="true"
        className="relative h-6 w-11 shrink-0 rounded-full bg-line transition peer-checked:bg-amber-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5"
      />
    </label>
  );
}

export function CheckoutForm() {
  const router = useRouter();
  const receiptInputId = useId();
  const termsId = useId();
  const fileRef = useRef(null);
  const formRef = useRef(null);
  const cartReady = useCartReady();
  const items = useCart((state) => state.items);
  const clear = useCart((state) => state.clear);
  const settings = useCheckoutSettings();
  const [serverError, setServerError] = useState("");
  const [ready, setReady] = useState(false);
  const [receiptPreview, setReceiptPreview] = useState("");
  const [receiptDataUrl, setReceiptDataUrl] = useState("");
  const [receiptError, setReceiptError] = useState("");
  const [receiptName, setReceiptName] = useState("");

  const paymentMethods = (
    Array.isArray(settings.paymentMethods) && settings.paymentMethods.length
      ? settings.paymentMethods
      : PAYMENT_METHODS
  ).filter((method) => method?.id && ALLOWED_PAYMENTS.has(method.id));

  const cities = Array.isArray(settings.cities) ? settings.cities : [];

  const form = useForm({
    resolver: zodResolver(schema),
    // We scroll to the first error ourselves (centered, clear of the sticky header).
    shouldFocusError: false,
    defaultValues: {
      name: "",
      phone: "",
      email: "",
      whatsapp: "",
      city: "",
      address: "",
      notes: "",
      paymentMethod: "cod",
      advancePlan: "none",
      acceptTerms: false,
    },
  });

  const { register, setValue, watch, handleSubmit, reset, formState } = form;
  const city = watch("city");
  const paymentMethod = watch("paymentMethod") || "cod";
  const advancePlan = watch("advancePlan") || "none";
  const acceptTerms = watch("acceptTerms");
  const wantsAdvance = advancePlan !== "none";
  const needsReceipt = wantsAdvance || WALLET_METHODS.has(paymentMethod);
  // Ask for new prices once typing pauses, not on every letter of the city.
  const [quoteCity, setQuoteCity] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setQuoteCity(String(city || "").trim()), 500);
    return () => window.clearTimeout(timer);
  }, [city]);
  // Play & Earn credits: on by default; only used when the server says this order can take them.
  const [useCredits, setUseCredits] = useState(true);
  // Returning customers: once a full mobile number is typed, the quote checks for their 10% reward.
  const phoneValue = watch("phone");
  const [quotePhone, setQuotePhone] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const value = normalizePhone(phoneValue || "");
      setQuotePhone(isPkMobile(value) ? value : "");
    }, 400);
    return () => window.clearTimeout(timer);
  }, [phoneValue]);
  const { quote, loading, error } = useQuote(items, quoteCity || "Other", advancePlan, useCredits, quotePhone);

  // Meta Pixel: once per checkout visit, as soon as the cart total is known.
  const checkoutTracked = useRef(false);
  useEffect(() => {
    if (checkoutTracked.current || !quote || !items.length) return;
    checkoutTracked.current = true;
    trackInitiateCheckout(items, quote.total);
  }, [quote, items]);
  const loyalty = quote?.loyalty || null;
  const credits = quote?.credits || null;
  const creditAmount = quote?.creditAmount ?? 0;

  const selectedMethod = paymentMethods.find((method) => method.id === paymentMethod) || null;
  const planCards = quote?.plans?.length
    ? quote.plans
    : ADVANCE_PLANS.map((plan) => ({
        ...plan,
        planId: plan.id,
        discountAmount: 0,
        total: quote?.total || 0,
        advanceAmount: 0,
        balanceAmount: quote?.total || 0,
      }));

  const payNow = quote?.advanceAmount ?? 0;
  const balanceDue = quote?.balanceAmount ?? quote?.total ?? 0;
  const discountAmount = quote?.discountAmount ?? 0;

  useEffect(() => {
    const draft = readDraft();
    reset({
      name: draft.name || "",
      phone: draft.phone || "",
      email: draft.email || "",
      whatsapp: draft.whatsapp || "",
      city: draft.city || "",
      address: draft.address || "",
      notes: draft.notes || "",
      paymentMethod: ALLOWED_PAYMENTS.has(draft.paymentMethod) ? draft.paymentMethod : "cod",
      advancePlan: ALLOWED_ADVANCE.has(draft.advancePlan) ? draft.advancePlan : "none",
      acceptTerms: false,
    });
    setReady(true);

    // Signed-in shopper: fill any field the draft left empty from their account and last order.
    let cancelled = false;
    apiFetch("/auth/me")
      .then((data) => {
        if (cancelled || !data?.customer) return;
        const fromAccount = {
          name: data.customer.name || "",
          phone: data.customer.phone || "",
          email: data.customer.email || "",
          whatsapp: data.lastDelivery?.whatsapp || "",
          city: data.lastDelivery?.city || "",
          address: data.lastDelivery?.address || "",
        };
        for (const [key, value] of Object.entries(fromAccount)) {
          if (value && !String(form.getValues(key) || "").trim()) {
            setValue(key, value, { shouldDirty: true });
          }
        }
      })
      .catch(() => null); // guest checkout: nothing to fill
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reset]);

  useEffect(() => {
    if (!ready) return undefined;
    // Once a full phone number is in, tell the cart record (Admin → Guest shoppers) so the team can call
    // shoppers who leave checkout without ordering. Debounced; sent again only when name, phone or city change.
    let timer = 0;
    let lastSent = "";
    const subscription = watch((values) => {
      writeDraft(values);
      window.clearTimeout(timer);
      if (!isPkMobile(values.phone)) return;
      const key = [normalizePhone(values.phone), values.name?.trim(), values.city?.trim()].join("|");
      if (key === lastSent) return;
      timer = window.setTimeout(() => {
        lastSent = key;
        window.dispatchEvent(new Event(CHECKOUT_CONTACT_EVENT));
      }, 1200);
    });
    return () => {
      window.clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [watch, ready]);

  useEffect(() => {
    return () => {
      if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    };
  }, [receiptPreview]);

  useEffect(() => {
    if (!needsReceipt) setReceiptError("");
  }, [needsReceipt]);

  useEffect(() => {
    if (wantsAdvance && paymentMethod === "cod") {
      setValue("paymentMethod", "jazzcash", { shouldDirty: true, shouldValidate: true });
    }
  }, [wantsAdvance, paymentMethod, setValue]);

  function selectPayment(methodId) {
    if (!ALLOWED_PAYMENTS.has(methodId)) return;
    if (wantsAdvance && methodId === "cod") return;
    setValue("paymentMethod", methodId, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
  }

  function selectAdvance(planId) {
    if (!ALLOWED_ADVANCE.has(planId)) return;
    setValue("advancePlan", planId, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
    if (planId === "none") {
      // Pay on delivery → Cash on delivery
      setValue("paymentMethod", "cod", { shouldDirty: true, shouldValidate: true });
      return;
    }
    if (paymentMethod === "cod") {
      setValue("paymentMethod", "jazzcash", { shouldDirty: true, shouldValidate: true });
    }
  }

  async function onReceiptChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    setReceiptError("");
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      setReceiptError("Please attach a JPG, PNG, or WebP screenshot of your receipt.");
      return;
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      setReceiptError("Receipt is too large. Keep it under 2.5 MB.");
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (receiptPreview) URL.revokeObjectURL(receiptPreview);
      setReceiptPreview(URL.createObjectURL(file));
      setReceiptDataUrl(dataUrl);
      setReceiptName(file.name);
    } catch (err) {
      setReceiptError(err.message || "Could not read that image.");
    }
  }

  function clearReceipt() {
    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    setReceiptPreview("");
    setReceiptDataUrl("");
    setReceiptName("");
    setReceiptError("");
  }

  if (!cartReady) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-center justify-center gap-3 px-4 py-24 text-ink-muted" role="status">
        <Loader2 className="h-8 w-8 animate-spin text-brand" aria-hidden="true" />
        <p className="text-sm font-medium">Loading checkout…</p>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-display text-[32px] font-semibold">Checkout</h1>
        <p className="mt-3 font-display text-2xl">Your cart is empty. Pick a toy to start.</p>
      </div>
    );
  }

  async function onSubmit(values) {
    setServerError("");
    setReceiptError("");
    const advance = values.advancePlan !== "none";
    if ((advance || WALLET_METHODS.has(values.paymentMethod)) && !receiptDataUrl) {
      setReceiptError(
        advance
          ? "Please attach your advance payment receipt (JazzCash or EasyPaisa)."
          : "Please attach your JazzCash or EasyPaisa payment receipt."
      );
      scrollToFirstError(formRef.current);
      return;
    }
    if (advance && values.paymentMethod === "cod") {
      setServerError("Choose JazzCash or EasyPaisa to send your advance payment.");
      return;
    }

    const phone = normalizePhone(values.phone);
    const whatsapp = values.whatsapp ? normalizePhone(values.whatsapp) : "";
    const email = String(values.email || "").trim().toLowerCase();
    writeDraft({ ...values, phone, email, whatsapp });
    try {
      const data = await apiFetch("/orders", {
        method: "POST",
        body: JSON.stringify({
          items: items.map((item) => ({ productId: item.productId, qty: item.qty })),
          customer: {
            name: values.name,
            phone,
            email,
            whatsapp,
            city: values.city,
            address: values.address,
            notes: values.notes || "",
          },
          paymentMethod: values.paymentMethod,
          advancePlan: values.advancePlan,
          useCredits: useCredits && creditAmount > 0,
          paymentReceipt: advance || WALLET_METHODS.has(values.paymentMethod) ? receiptDataUrl : "",
          source: "web",
        }),
      });
      try {
        // Keep the checkout phone with it (this tab only) so "Track order" can pre-fill the form.
        sessionStorage.setItem(
          "mastimall-last-order",
          JSON.stringify({ ...data.order, customer: { ...data.order?.customer, phone } })
        );
      } catch {
        // ignore
      }
      // The placed order has no product ids, so take them from the cart (prices from the order).
      const placedItems = data.order?.items || [];
      trackPurchase({
        orderNumber: data.orderNumber,
        total: data.order?.total,
        items: items.map((item) => ({
          productId: item.productId,
          qty: item.qty,
          unitPrice: placedItems.find((line) => line.slug === item.slug)?.unitPrice,
        })),
      });
      clear();
      clearReceipt();
      router.push(`/order/${data.orderNumber}?placed=1`);
    } catch (err) {
      if (isBlacklistedError(err)) {
        signalBlacklisted(err.message);
        return;
      }
      setServerError(err.message || "Could not place the order. Please try again.");
      scrollToFirstError(formRef.current);
    }
  }

  const missingReceipt = needsReceipt && !receiptDataUrl;
  const blocked =
    Boolean(quote?.problems?.length) ||
    loading ||
    formState.isSubmitting ||
    !acceptTerms ||
    missingReceipt;
  const walletMethodsOnly = paymentMethods.filter((method) => WALLET_METHODS.has(method.id));
  const visiblePaymentMethods = wantsAdvance ? walletMethodsOnly : paymentMethods;

  return (
    <div className="mx-auto max-w-4xl px-4 py-5 pb-[calc(var(--mobile-chrome-bottom)+1.5rem)] lg:py-7 lg:pb-10">
      <div className="flex items-start justify-between gap-3 sm:items-end">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[28px] font-semibold tracking-tight lg:text-[34px]">Checkout</h1>
          <p className="mt-0.5 text-sm text-ink-muted">Pay some now &amp; save — or pay the rider later.</p>
        </div>
        {quote ? (
          <p className="mt-1.5 shrink-0 whitespace-nowrap rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand sm:mt-0">
            {formatPkr(quote.total)}
          </p>
        ) : null}
      </div>
      <LoyaltyBanner loyalty={loyalty} />

      <form
        ref={formRef}
        onSubmit={handleSubmit(onSubmit, () => scrollToFirstError(formRef.current))} className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <div className="min-w-0 space-y-4">
          <div className="rounded-2xl border border-line/70 bg-white p-3.5 shadow-soft sm:p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field compact label="Name" error={formState.errors.name?.message}>
                <Input className="h-11" autoComplete="name" {...register("name")} />
              </Field>
              <Field compact label="Phone" hint="03XX-XXXXXXX" error={formState.errors.phone?.message}>
                <Input className="h-11" inputMode="tel" autoComplete="tel" {...register("phone")} />
              </Field>
              <Field compact label="City" error={formState.errors.city?.message}>
                {/* Typed, any city in Pakistan. The list only suggests; the server prices delivery from the name. */}
                <Input
                  className="h-11"
                  autoComplete="address-level2"
                  autoCapitalize="words"
                  list="checkout-city-list"
                  maxLength={60}
                  {...register("city")}
                />
                <datalist id="checkout-city-list">
                  {cities.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </Field>
            </div>
            <div className="mt-3 rounded-xl border border-dashed border-brand/25 bg-brand-soft/40 p-3">
              <p className="font-display text-sm font-semibold text-ink">Stay in touch</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Optional — add email or WhatsApp if you want order updates this way.
              </p>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                <Field compact label="Email" hint="Optional" error={formState.errors.email?.message}>
                  <Input
                    className="h-11"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="you@email.com"
                    {...register("email")}
                  />
                </Field>
                <Field
                  compact
                  label="WhatsApp"
                  hint="Optional · 03XX-XXXXXXX"
                  error={formState.errors.whatsapp?.message}
                >
                  <Input
                    className="h-11"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="03XX-XXXXXXX"
                    {...register("whatsapp")}
                  />
                </Field>
              </div>
              <button
                type="button"
                className="mt-2 text-xs font-semibold text-brand hover:underline"
                onClick={() => {
                  const currentPhone = watch("phone");
                  if (!currentPhone) return;
                  setValue("whatsapp", normalizePhone(currentPhone), {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                }}
              >
                Use phone number for WhatsApp
              </button>
            </div>
            <div className="mt-3">
              <Field
                compact
                label="Address"
                hint="House/flat no., street, society or area"
                error={formState.errors.address?.message}
              >
                <textarea
                  rows={3}
                  autoComplete="street-address"
                  placeholder="e.g. House 12, Street 4, DHA Phase 5"
                  className="min-h-[5.5rem] w-full resize-y rounded-field border-2 border-line bg-surface px-4 py-3 text-base text-ink outline-none focus:border-brand"
                  {...register("address")}
                />
              </Field>
            </div>
          </div>

          <div className="rounded-2xl border border-[#f59e0b]/35 bg-gradient-to-br from-[#fff7ed] via-white to-[#ecfdf5] p-3.5 shadow-soft sm:p-4">
            <div className="mb-3 flex items-start gap-2">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-sun">
                <Sparkles size={16} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-base font-semibold text-ink">Pay some now &amp; save</h2>
                <p className="text-xs text-ink-muted sm:text-sm">
                  Bigger advance = bigger discount on products.
                </p>
              </div>
            </div>

            <div
              role="radiogroup"
              aria-label="Advance payment plan"
              className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
            >
              {planCards.map((plan) => {
                const id = plan.planId || plan.id;
                const meta = advancePlanMeta(id);
                const selected = advancePlan === id;
                const save = plan.discountAmount || 0;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => selectAdvance(id)}
                    className={cn(
                      "flex cursor-pointer flex-col gap-2 rounded-2xl border-2 px-3 py-2.5 text-left transition lg:min-h-0",
                      selected
                        ? "border-emerald-600 bg-white ring-2 ring-emerald-100"
                        : "border-line/70 bg-white/80 hover:border-emerald-300"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display text-[13px] font-bold leading-tight text-ink lg:text-sm">
                        {meta.label}
                      </p>
                      {meta.discountPercent > 0 ? (
                        <span className="shrink-0 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          −{meta.discountPercent}%
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          COD
                        </span>
                      )}
                    </div>

                    <div className="mt-0.5 flex flex-col gap-1 sm:gap-1.5">
                      {save > 0 ? (
                        <span className="inline-flex w-fit items-center whitespace-nowrap rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold tracking-tight text-emerald-700 ring-1 ring-inset ring-emerald-200/80">
                          Save {formatPkr(save)}
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium text-ink-muted">—</span>
                      )}
                      <span className="whitespace-nowrap text-[10px] text-ink-muted lg:text-[11px]">
                        Pay{" "}
                        <span className="font-display font-bold tabular-nums text-ink">
                          {formatPkr(plan.advanceAmount || 0)}
                        </span>
                      </span>
                    </div>

                    <p className="text-[10px] leading-snug text-ink-muted lg:hidden">
                      {meta.blurb}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-line/70 bg-white p-3.5 shadow-soft sm:p-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold">
                {wantsAdvance ? "Send advance via" : "Payment method"}
              </h2>
              <p className="text-[11px] text-ink-muted">
                {wantsAdvance ? "Receipt required" : "Tap one to select"}
              </p>
            </div>

            <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {visiblePaymentMethods.map((method) => {
                const selected = paymentMethod === method.id;
                const accent =
                  method.accent ||
                  (method.id === "jazzcash" ? "#EE2724" : method.id === "easypaisa" ? "#00B140" : "#0F766E");
                return (
                  <button
                    key={method.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => selectPayment(method.id)}
                    className={cn(
                      "flex min-w-0 cursor-pointer items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left transition",
                      selected ? "bg-white shadow-sm" : "border-line/80 bg-[#faf8f4] hover:bg-white"
                    )}
                    style={{ borderColor: selected ? accent : undefined }}
                  >
                    <PaymentLogo method={method.id} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-1">
                        <span className="truncate font-display text-sm font-semibold">{method.label}</span>
                        <span
                          className="grid h-4 w-4 shrink-0 place-items-center rounded-full border-2"
                          style={{
                            borderColor: selected ? accent : "rgba(15,23,42,0.2)",
                            background: selected ? accent : "transparent",
                          }}
                          aria-hidden
                        >
                          {selected ? <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} /> : null}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-ink-muted">
                        {method.id === "cod" ? "Pay on delivery" : "Transfer + receipt"}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {needsReceipt && selectedMethod && WALLET_METHODS.has(selectedMethod.id) ? (
              <div className="mt-3 rounded-xl border border-dashed border-ink/15 bg-[#faf8f4] p-3">
                <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                      Send {selectedMethod.label} {wantsAdvance ? "advance" : "payment"} to
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">{selectedMethod.accountName || "Masti Mall"}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <p className="font-display text-lg font-semibold tabular-nums tracking-wide">
                        {selectedMethod.accountNumber || "—"}
                      </p>
                      {selectedMethod.accountNumber ? <CopyChip value={selectedMethod.accountNumber} /> : null}
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">
                      Amount to send now:{" "}
                      <span className="font-semibold text-ink">
                        {quote ? formatPkr(wantsAdvance ? payNow : quote.total) : "…"}
                      </span>
                    </p>
                    {wantsAdvance && balanceDue > 0 ? (
                      <p className="mt-0.5 text-xs text-emerald-800">
                        Rest on delivery: <span className="font-semibold">{formatPkr(balanceDue)}</span>
                      </p>
                    ) : null}
                  </div>

                  <div className="min-w-0 sm:w-[200px]">
                    <input
                      ref={fileRef}
                      id={receiptInputId}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={onReceiptChange}
                    />
                    {receiptPreview ? (
                      <div className="overflow-hidden rounded-xl border border-line bg-white">
                        <div className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={receiptPreview}
                            alt="Receipt preview"
                            className="h-24 w-full bg-white object-contain"
                          />
                          <button
                            type="button"
                            onClick={clearReceipt}
                            className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-ink/85 text-white"
                            aria-label="Remove receipt"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="w-full cursor-pointer border-t border-line px-2 py-1.5 text-xs font-semibold text-ink"
                          onClick={() => fileRef.current?.click()}
                        >
                          Replace · {receiptName || "receipt"}
                        </button>
                      </div>
                    ) : (
                      <label
                        htmlFor={receiptInputId}
                        className="flex h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-ink/20 bg-white px-2 text-center transition hover:border-ink/40"
                      >
                        <ImagePlus className="h-4 w-4 text-ink" />
                        <span className="text-xs font-semibold">
                          {wantsAdvance ? "Attach advance receipt" : "Attach receipt"}
                        </span>
                        <span className="text-[10px] text-ink-muted">Required · Max 2.5 MB</span>
                      </label>
                    )}
                  </div>
                </div>
                {receiptError ? (
                  <p role="alert" className="mt-2 text-xs text-danger">
                    {receiptError}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 rounded-lg bg-teal-50 px-3 py-2 text-xs text-teal-800">
                COD selected — pay cash to the rider. No receipt needed.
              </p>
            )}
          </div>
        </div>

        <aside className="min-w-0 rounded-2xl border border-line/70 bg-surface p-3.5 shadow-soft lg:sticky lg:top-24">
          <h2 className="font-display text-base font-semibold">Order summary</h2>
          <div className="mt-2 max-h-40 space-y-1.5 overflow-auto text-sm">
            {items.map((item) => {
              const line = quote?.lines?.find((entry) => entry.productId === item.productId);
              return (
                <p key={item.productId} className="flex justify-between gap-2">
                  <span className="min-w-0 truncate">
                    {item.title} × {item.qty}
                  </span>
                  <span className="shrink-0 tabular-nums">{line ? formatPkr(line.lineTotal) : ""}</span>
                </p>
              );
            })}
          </div>
          {quote ? (
            <FreeDeliveryMeter size="sm" subtotal={quote.subtotal} freeAt={quote.freeShippingAt} className="mt-3" />
          ) : null}
          <GameCreditsToggle credits={credits} subtotal={quote?.subtotal || 0} on={useCredits} onChange={setUseCredits} />
          <p className="mt-3 flex justify-between border-t border-line/70 pt-2 text-sm">
            <span>Subtotal</span>
            <span>{quote ? formatPkr(quote.subtotal) : "…"}</span>
          </p>
          {discountAmount > 0 ? (
            <p className="mt-1 flex justify-between text-sm text-emerald-700">
              <span>{loyalty?.applied ? `Welcome back (${loyalty.percent}% off)` : "Advance discount"}</span>
              <span>−{formatPkr(discountAmount)}</span>
            </p>
          ) : null}
          {creditAmount > 0 ? (
            <p className="mt-1 flex justify-between text-sm text-amber-700">
              <span>Game credits</span>
              <span>−{formatPkr(creditAmount)}</span>
            </p>
          ) : null}
          <p className="mt-1 flex justify-between text-sm">
            <span>Delivery</span>
            <span>{quote ? (quote.fee === 0 ? "Free" : formatPkr(quote.fee)) : "…"}</span>
          </p>
          <p className="mt-1 flex items-baseline justify-between gap-2">
            <span className="font-display font-semibold">Total</span>
            <span className="font-display text-2xl font-semibold tabular-nums">
              {quote ? formatPkr(quote.total) : "…"}
            </span>
          </p>
          {wantsAdvance ? (
            <div className="mt-2 space-y-1 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
              <p className="flex justify-between gap-2">
                <span>Pay now</span>
                <span className="font-semibold tabular-nums">{formatPkr(payNow)}</span>
              </p>
              <p className="flex justify-between gap-2">
                <span>On delivery</span>
                <span className="font-semibold tabular-nums">{formatPkr(balanceDue)}</span>
              </p>
            </div>
          ) : null}

          <label htmlFor={termsId} className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl bg-white/70 p-2.5">
            <input
              id={termsId}
              type="checkbox"
              className="mt-0.5 h-5 w-5 rounded border-line text-brand focus:ring-brand"
              {...register("acceptTerms")}
            />
            <span className="text-xs leading-relaxed text-ink sm:text-sm">
              I agree to the{" "}
              <Link href="/terms" target="_blank" className="font-semibold text-brand underline-offset-2 hover:underline">
                Terms of Service
              </Link>
              .
            </span>
          </label>
          {formState.errors.acceptTerms?.message ? (
            <p className="mt-1.5 text-xs text-danger">{formState.errors.acceptTerms.message}</p>
          ) : null}

          {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
          {quote?.problems?.map((problem) => (
            <p key={problem} className="mt-1 text-sm text-danger">
              {problem}
            </p>
          ))}
          {serverError ? (
            <p role="alert" className="mt-2 text-sm text-danger">
              {serverError}
            </p>
          ) : null}

          {missingReceipt ? (
            <p className="mt-2 text-xs font-semibold text-amber-700">
              Attach your {wantsAdvance ? "advance " : ""}payment receipt to place the order.
            </p>
          ) : null}

          <Button type="submit" className="mt-3 w-full" disabled={blocked}>
            {formState.isSubmitting
              ? "Placing order…"
              : missingReceipt
                ? "Attach receipt to continue"
                : wantsAdvance
                  ? "Place order · send advance"
                  : "Place order"}
          </Button>
        </aside>
      </form>
    </div>
  );
}

/** Returning customer: their 10% reward, or why it is kept for later. */
function LoyaltyBanner({ loyalty }) {
  if (!loyalty) return null;
  const until = new Date(loyalty.expiresAt).toLocaleDateString("en-PK", { day: "numeric", month: "short", timeZone: "Asia/Karachi" });
  if (!(loyalty.amount > 0)) return null;
  return (
    <div
      className={cn(
        "mt-3 flex items-start gap-3 rounded-2xl border p-3 sm:p-3.5",
        loyalty.applied ? "border-emerald-200 bg-gradient-to-r from-emerald-50 to-[#fff8e6]" : "border-line/70 bg-white"
      )}
      role="status"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-xl shadow-sm ring-1 ring-emerald-100" aria-hidden="true">
        🎉
      </span>
      <div className="min-w-0">
        {loyalty.applied ? (
          <>
            <p className="font-display text-[15px] font-semibold text-emerald-800">
              Welcome back! {loyalty.percent}% off: you save {formatPkr(loyalty.amount)}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-emerald-900/75">
              Thank you for shopping with us again. Up to {formatPkr(loyalty.maxAmount)} off, already in your total.
            </p>
          </>
        ) : (
          <>
            <p className="font-display text-[15px] font-semibold text-ink">Your {loyalty.percent}% welcome-back reward is saved</p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
              The advance-payment discount saves you more on this order, so we used that. Your reward stays for your next order (until {until}).
            </p>
          </>
        )}
      </div>
    </div>
  );
}

