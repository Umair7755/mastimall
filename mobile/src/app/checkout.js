import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp } from "../components/glyphs";
import { iconFor } from "../components/icons";
import { useTheme } from "../theme/ThemeProvider";
import { type } from "../theme/tokens";
import { useCart } from "../store/cart";
import { useAuth } from "../store/auth";
import { SITE_URL } from "../lib/api";
import { formatPkr } from "../lib/format";
import {
  ALLOWED_ADVANCE,
  ALLOWED_PAYMENTS,
  FALLBACK_CITIES,
  FALLBACK_METHODS,
  WALLET_METHODS,
  adoptSession,
  advancePlanMeta,
  formatPhoneInput,
  isPkMobile,
  normalizePhone,
  orderedPlans,
  pickReceipt,
  placeOrder,
  useAccountPrefill,
  useCheckoutDraft,
  useCheckoutSettings,
  useLastOrder,
  useQuote,
  validateDelivery,
} from "../lib/checkout";
import { EmptyState, IconButton, T, Tap, tapFeedback } from "../components/ui";
import { CheckBox, Field, Notice, Section, StepBar } from "../components/checkout/parts";
import { MethodPicker, PlanPicker, WalletPanel, methodAccent } from "../components/checkout/payment";
import { CreditsCard, DeliveryMeter, GradientButton, LoyaltyBanner, OrderLines, Totals } from "../components/checkout/summary";

// Phosphor icons (duotone) with lucide-style props.
const AlertCircle = iconFor("warning");
const ArrowLeft = iconFor("arrowLeft");
const Banknote = iconFor("cash");
const CreditCard = iconFor("card");
const Lock = iconFor("lock", "fill");
const MapPin = iconFor("mapPin");
const Package = iconFor("package");
const Pencil = iconFor("pencil");
const ShieldCheck = iconFor("shield");
const Sparkles = iconFor("sparkle");
const User = iconFor("user");

const STEPS = ["Delivery", "Payment", "Review"];
const FIELD_ORDER = ["name", "phone", "email", "whatsapp", "city", "address", "notes"];
const EMPTY_FORM = { name: "", phone: "", email: "", whatsapp: "", city: "", address: "", notes: "", paymentMethod: "cod", advancePlan: "none" };

/** Wait until typing pauses before asking the server for new prices. */
function useDebounced(value, ms) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

export default function CheckoutScreen() {
  const { c, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const items = useCart((state) => state.items);
  const clearCart = useCart((state) => state.clear);
  const token = useAuth((state) => state.token);
  const user = useAuth((state) => state.user);
  const saveDraft = useCheckoutDraft((state) => state.saveDraft);
  const setLast = useLastOrder((state) => state.setLast);
  const settingsQuery = useCheckoutSettings();
  const settings = settingsQuery.data;
  const prefill = useAccountPrefill(token);

  const [form, setForm] = useState(EMPTY_FORM);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [showContact, setShowContact] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [receiptError, setReceiptError] = useState("");
  const [picking, setPicking] = useState(false);
  const [useCredits, setUseCredits] = useState(true);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [termsError, setTermsError] = useState("");
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const submittingRef = useRef(false);
  const scrollRef = useRef(null);
  const contentRef = useRef(null);
  const fieldRefs = useRef({});

  const set = useCallback((key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  }, []);

  // Saved details on this phone first, then the account fills anything still empty (website behaviour).
  useEffect(() => {
    const apply = () => {
      const draft = useCheckoutDraft.getState().draft || {};
      setForm((current) => {
        const next = { ...current };
        for (const key of FIELD_ORDER) if (!next[key] && draft[key]) next[key] = key === "phone" || key === "whatsapp" ? formatPhoneInput(draft[key]) : draft[key];
        if (ALLOWED_PAYMENTS.has(draft.paymentMethod)) next.paymentMethod = draft.paymentMethod;
        if (ALLOWED_ADVANCE.has(draft.advancePlan)) next.advancePlan = draft.advancePlan;
        if (next.advancePlan !== "none" && next.paymentMethod === "cod") next.paymentMethod = "jazzcash";
        return next;
      });
    };
    if (useCheckoutDraft.persist.hasHydrated()) apply();
    else return useCheckoutDraft.persist.onFinishHydration(apply);
    return undefined;
  }, []);

  const account = prefill.data?.customer || user;
  const lastDelivery = prefill.data?.lastDelivery || null;
  const prefillKey = account ? JSON.stringify([account.name, account.phone, account.email, lastDelivery]) : "";
  const [appliedPrefill, setAppliedPrefill] = useState("");
  if (prefillKey && prefillKey !== appliedPrefill) {
    setAppliedPrefill(prefillKey);
    const last = lastDelivery || {};
    const fromAccount = {
      name: account.name || "",
      phone: account.phone ? formatPhoneInput(account.phone) : "",
      email: account.email || "",
      whatsapp: last.whatsapp ? formatPhoneInput(last.whatsapp) : "",
      city: last.city || "",
      address: last.address || "",
    };
    setForm((current) => {
      const next = { ...current };
      for (const [key, value] of Object.entries(fromAccount)) if (value && !String(next[key] || "").trim()) next[key] = value;
      return next;
    });
  }

  // Keep the details on this phone for next time (like the website's draft).
  useEffect(() => {
    const timer = setTimeout(() => saveDraft(form), 500);
    return () => clearTimeout(timer);
  }, [form, saveDraft]);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const wantsAdvance = form.advancePlan !== "none";
  const needsReceipt = wantsAdvance || WALLET_METHODS.has(form.paymentMethod);

  const quoteCity = useDebounced(form.city.trim(), 500);
  const phoneDigits = useDebounced(normalizePhone(form.phone), 400);
  const quoteQuery = useQuote({
    items,
    city: quoteCity || "Other",
    advancePlan: form.advancePlan,
    useCredits,
    phone: isPkMobile(phoneDigits) ? phoneDigits : "",
    token,
  });
  const quote = quoteQuery.data || null;
  const quoteLoading = quoteQuery.isFetching;
  const quoteError = quoteQuery.error && !quote ? quoteQuery.error.message : "";
  const plans = useMemo(() => orderedPlans(quote), [quote]);

  const methods = settings?.paymentMethods?.length ? settings.paymentMethods : FALLBACK_METHODS;
  const visibleMethods = wantsAdvance ? methods.filter((method) => WALLET_METHODS.has(method.id)) : methods;
  const selectedMethod = methods.find((method) => method.id === form.paymentMethod) || null;
  const cities = settings?.cities?.length ? settings.cities : FALLBACK_CITIES;
  const typedCity = form.city.trim().toLowerCase();
  const citySuggestions = cities.filter((city) => !typedCity || (city.toLowerCase().startsWith(typedCity) && city.toLowerCase() !== typedCity));

  function selectPlan(planId) {
    if (!ALLOWED_ADVANCE.has(planId)) return;
    setForm((current) => ({
      ...current,
      advancePlan: planId,
      // Pay on delivery → cash on delivery; an advance must go by JazzCash or EasyPaisa.
      paymentMethod: planId === "none" ? "cod" : current.paymentMethod === "cod" ? "jazzcash" : current.paymentMethod,
    }));
  }

  function selectMethod(methodId) {
    if (!ALLOWED_PAYMENTS.has(methodId)) return;
    if (wantsAdvance && methodId === "cod") return;
    set("paymentMethod", methodId);
    setReceiptError("");
  }

  async function attachReceipt() {
    setReceiptError("");
    setPicking(true);
    try {
      const picked = await pickReceipt();
      if (picked) setReceipt(picked);
    } catch (err) {
      setReceiptError(err?.message || "Could not read that picture. Try another one.");
    } finally {
      setPicking(false);
    }
  }

  const scrollToField = useCallback((key) => {
    const node = fieldRefs.current[key];
    const content = contentRef.current;
    if (!node || !content || typeof node.measureLayout !== "function") return;
    try {
      node.measureLayout(content, (_x, y) => scrollRef.current?.scrollTo({ y: Math.max(0, y - 110), animated: true }), () => {});
    } catch {
      // Measuring is a nicety.
    }
  }, []);

  const goTo = useCallback((next) => {
    setStep(next);
    setServerError("");
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: false }));
  }, []);

  function back() {
    if (step > 0) goTo(step - 1);
    else router.back();
  }

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (step > 0 && !submittingRef.current) {
          goTo(step - 1);
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [step, goTo])
  );

  function checkDelivery() {
    const found = validateDelivery(form);
    setErrors(found);
    const first = FIELD_ORDER.find((key) => found[key]);
    if (first) {
      if (first === "email" || first === "whatsapp") setShowContact(true);
      if (step !== 0) goTo(0);
      setTimeout(() => scrollToField(first), 60);
      tapFeedback("medium");
      return false;
    }
    return true;
  }

  function checkPayment() {
    if (wantsAdvance && form.paymentMethod === "cod") {
      setServerError("Choose JazzCash or EasyPaisa to send your advance payment.");
      if (step !== 1) goTo(1);
      return false;
    }
    if (needsReceipt && selectedMethod && !selectedMethod.accountNumber) {
      setReceiptError("The store's account number has not loaded yet. Check your internet and try again.");
      settingsQuery.refetch();
      if (step !== 1) goTo(1);
      return false;
    }
    if (needsReceipt && !receipt) {
      setReceiptError(
        wantsAdvance
          ? "Please attach your advance payment receipt (JazzCash or EasyPaisa)."
          : "Please attach your JazzCash or EasyPaisa payment receipt."
      );
      if (step !== 1) goTo(1);
      else setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
      tapFeedback("medium");
      return false;
    }
    return true;
  }

  async function submit() {
    if (submittingRef.current) return;
    if (!checkDelivery() || !checkPayment()) return;
    if (!acceptTerms) {
      setTermsError("Please accept the Terms of Service to place your order.");
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
      tapFeedback("medium");
      return;
    }
    if (!quote || quote.problems?.length) return;

    submittingRef.current = true;
    setSubmitting(true);
    setServerError("");
    const phone = normalizePhone(form.phone);
    const whatsapp = form.whatsapp ? normalizePhone(form.whatsapp) : "";
    const email = form.email.trim().toLowerCase();
    try {
      const data = await placeOrder({
        items: items.map((item) => ({ productId: item.productId, qty: item.qty })),
        customer: {
          name: form.name.trim(),
          phone,
          email,
          whatsapp,
          city: form.city.trim(),
          address: form.address.trim(),
          notes: form.notes.trim(),
        },
        paymentMethod: form.paymentMethod,
        advancePlan: form.advancePlan,
        useCredits: Boolean(useCredits && (quote.creditAmount || 0) > 0),
        paymentReceipt: needsReceipt && receipt ? receipt.dataUrl : "",
      });
      setLast({
        orderNumber: data.orderNumber,
        order: { ...data.order, customer: { ...data.order?.customer, phone } },
        phone,
        placedAt: Date.now(),
      });
      saveDraft({ ...form, phone, whatsapp, email });
      if (data.token) adoptSession(data.token, data.customer);
      queryClient.invalidateQueries({ queryKey: ["checkout-me"] });
      tapFeedback("success");
      setPlaced(true);
      router.replace({ pathname: "/order-placed", params: { order: data.orderNumber } });
      clearCart();
      setReceipt(null);
    } catch (err) {
      submittingRef.current = false;
      setSubmitting(false);
      setServerError(err?.message || "Could not place the order. Please try again.");
      quoteQuery.refetch();
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    }
  }

  function next() {
    if (step === 0) {
      if (checkDelivery()) goTo(1);
    } else if (step === 1) {
      if (checkPayment()) goTo(2);
    } else submit();
  }

  if (placed) {
    return (
      <View style={[styles.center, { backgroundColor: c.canvas }]}>
        <ActivityIndicator color={c.brand} size="large" />
      </View>
    );
  }

  if (!items.length) {
    return (
      <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + 8 }}>
        <View style={{ paddingHorizontal: 16 }}>
          <IconButton icon={ArrowLeft} label="Back" onPress={() => router.back()} />
        </View>
        <EmptyState emoji="🛍️" title="Your cart is empty" text="Pick a toy to start." action="Start shopping" onAction={() => router.replace("/(tabs)/shop")} />
      </View>
    );
  }

  const problems = quote?.problems || [];
  const units = items.reduce((sum, item) => sum + item.qty, 0);
  const blocked = step === 2 && (!quote || problems.length > 0 || submitting || (quoteLoading && !quote));
  const ctaLabel =
    step === 0
      ? "Continue to payment"
      : step === 1
        ? "Review order"
        : submitting
          ? "Placing order…"
          : wantsAdvance
            ? "Place order · send advance"
            : "Place order";
  const feeHint =
    settings?.freeShippingAt != null
      ? settings.nearFee === settings.farFee
        ? `Delivery ${formatPkr(settings.farFee)} anywhere in Pakistan · free on orders of ${formatPkr(settings.freeShippingAt)} or more.`
        : `Delivery ${formatPkr(settings.nearFee)} to ${settings.nearCities.join(", ")}, ${formatPkr(settings.farFee)} elsewhere · free on orders of ${formatPkr(settings.freeShippingAt)} or more.`
      : "";

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: c.canvas, borderBottomColor: c.line }]}>
        <View style={styles.headerRow}>
          <IconButton icon={ArrowLeft} label={step > 0 ? "Previous step" : "Back"} onPress={back} />
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={[type.sectionTitle, { color: c.ink }]}>Checkout</Text>
            <T v="tiny" color="muted" style={{ fontFamily: type.caption.fontFamily }}>
              {units} item{units === 1 ? "" : "s"}
              {quote ? ` · ${formatPkr(quote.total)}` : ""}
            </T>
          </View>
          <View style={[styles.secure, { backgroundColor: c.successSoft }]}>
            <Lock size={12} color={c.success} strokeWidth={2.6} />
            <Text style={[type.badge, { color: c.success, letterSpacing: 0.2 }]}>Secure</Text>
          </View>
        </View>
        <View style={styles.inner}>
          <StepBar steps={STEPS} step={step} onStep={(index) => index < step && goTo(index)} />
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingTop: 16, paddingBottom: keyboardOpen ? 40 : 150 + insets.bottom }}
        >
          <View ref={contentRef} collapsable={false} style={[styles.inner, { gap: 14 }]}>
            {step === 0 ? (
              <>
                {user ? (
                  <Notice tone="success" icon={ShieldCheck}>
                    Signed in as {user.name || user.phone || "you"}. We filled in your saved details.
                  </Notice>
                ) : (
                  <Tap onPress={() => router.push("/(tabs)/account")} haptic={false} scaleTo={0.98}>
                    <Notice tone="info" icon={User}>
                      Checking out as a guest. Have an account? <Text style={{ fontFamily: type.label.fontFamily, color: c.brand }}>Sign in</Text> to use
                      game credits.
                    </Notice>
                  </Tap>
                )}

                <Section icon={User} title="Contact" subtitle="Who should we call about the parcel?">
                  <View ref={(node) => (fieldRefs.current.name = node)} collapsable={false}>
                    <Field
                      label="Full name"
                      value={form.name}
                      onChangeText={(value) => set("name", value)}
                      error={errors.name}
                      autoComplete="name"
                      textContentType="name"
                      autoCapitalize="words"
                      returnKeyType="next"
                      placeholder="e.g. Ayesha Khan"
                      maxLength={80}
                      onFocus={() => scrollToField("name")}
                    />
                  </View>
                  <View ref={(node) => (fieldRefs.current.phone = node)} collapsable={false}>
                    <Field
                      label="Mobile number"
                      hint="03XX-XXXXXXX"
                      value={form.phone}
                      onChangeText={(value) => set("phone", formatPhoneInput(value))}
                      error={errors.phone}
                      keyboardType="phone-pad"
                      autoComplete="tel"
                      textContentType="telephoneNumber"
                      placeholder="0300-1234567"
                      maxLength={16}
                      onFocus={() => scrollToField("phone")}
                    />
                  </View>

                  <Tap onPress={() => setShowContact((open) => !open)} haptic={false} scaleTo={0.98}>
                    <View style={[styles.more, { borderColor: c.line, backgroundColor: c.surfaceAlt }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[type.label, { color: c.ink }]}>Stay in touch</Text>
                        <T v="small" color="muted" style={{ fontFamily: type.body.fontFamily }}>
                          Optional — email or WhatsApp for order updates
                        </T>
                      </View>
                      {showContact ? <ChevronUp size={18} color={c.muted} /> : <ChevronDown size={18} color={c.muted} />}
                    </View>
                  </Tap>
                  {showContact ? (
                    <View style={{ gap: 14 }}>
                      <View ref={(node) => (fieldRefs.current.email = node)} collapsable={false}>
                        <Field
                          label="Email"
                          optional
                          value={form.email}
                          onChangeText={(value) => set("email", value)}
                          error={errors.email}
                          keyboardType="email-address"
                          autoCapitalize="none"
                          autoComplete="email"
                          textContentType="emailAddress"
                          placeholder="you@email.com"
                          maxLength={120}
                          onFocus={() => scrollToField("email")}
                        />
                      </View>
                      <View ref={(node) => (fieldRefs.current.whatsapp = node)} collapsable={false}>
                        <Field
                          label="WhatsApp"
                          optional
                          value={form.whatsapp}
                          onChangeText={(value) => set("whatsapp", formatPhoneInput(value))}
                          error={errors.whatsapp}
                          keyboardType="phone-pad"
                          placeholder="0300-1234567"
                          maxLength={16}
                          onFocus={() => scrollToField("whatsapp")}
                        />
                      </View>
                      {form.phone ? (
                        <Tap onPress={() => set("whatsapp", formatPhoneInput(normalizePhone(form.phone)))} haptic={false} style={{ alignSelf: "flex-start" }}>
                          <Text style={[type.label, { color: c.brand }]}>Use my mobile number for WhatsApp</Text>
                        </Tap>
                      ) : null}
                    </View>
                  ) : null}
                </Section>

                <Section icon={MapPin} title="Delivery address" subtitle="We deliver all over Pakistan">
                  <View ref={(node) => (fieldRefs.current.city = node)} collapsable={false} style={{ gap: 9 }}>
                    <Field
                      label="City"
                      value={form.city}
                      onChangeText={(value) => set("city", value)}
                      error={errors.city}
                      autoCapitalize="words"
                      autoComplete="postal-address-locality"
                      textContentType="addressCity"
                      placeholder="Type your city"
                      maxLength={60}
                      onFocus={() => scrollToField("city")}
                    />
                    {citySuggestions.length ? (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 7, paddingRight: 8 }}>
                        {citySuggestions.map((city) => (
                          <Tap key={city} onPress={() => set("city", city)} haptic="light" style={[styles.cityChip, { backgroundColor: c.sunken }]}>
                            <Text style={[type.label, { fontSize: 12.5, color: c.inkSoft }]}>{city}</Text>
                          </Tap>
                        ))}
                      </ScrollView>
                    ) : null}
                  </View>
                  <View ref={(node) => (fieldRefs.current.address = node)} collapsable={false}>
                    <Field
                      label="Address"
                      hint="House, street, area"
                      value={form.address}
                      onChangeText={(value) => set("address", value)}
                      error={errors.address}
                      multiline
                      autoComplete="street-address"
                      textContentType="fullStreetAddress"
                      placeholder="e.g. House 12, Street 4, DHA Phase 5"
                      maxLength={240}
                      onFocus={() => scrollToField("address")}
                    />
                  </View>
                  <View ref={(node) => (fieldRefs.current.notes = node)} collapsable={false}>
                    <Field
                      label="Delivery notes"
                      optional
                      value={form.notes}
                      onChangeText={(value) => set("notes", value)}
                      error={errors.notes}
                      multiline
                      placeholder="Landmark, best time to call, gift message…"
                      maxLength={300}
                      onFocus={() => scrollToField("notes")}
                    />
                  </View>
                  {feeHint ? (
                    <Notice tone="teal" icon={Package}>
                      {feeHint}
                    </Notice>
                  ) : null}
                </Section>
              </>
            ) : null}

            {step === 1 ? (
              <>
                <LoyaltyBanner loyalty={quote?.loyalty} />
                <Section
                  icon={Sparkles}
                  tone={{ bg: c.accentSoft, fg: c.scheme === "dark" ? c.sun : "#b45309" }}
                  title="Pay some now & save"
                  subtitle="Bigger advance = bigger discount on products"
                >
                  <PlanPicker plans={plans} value={form.advancePlan} onChange={selectPlan} loading={quoteLoading} />
                  <T v="small" color="muted" style={{ fontFamily: type.body.fontFamily }}>
                    {advancePlanMeta(form.advancePlan).blurb}
                  </T>
                </Section>

                <Section
                  icon={wantsAdvance ? CreditCard : Banknote}
                  title={wantsAdvance ? "Send advance via" : "Payment method"}
                  subtitle={wantsAdvance ? "JazzCash or EasyPaisa · receipt required" : "Tap one to select"}
                >
                  <MethodPicker methods={visibleMethods} value={form.paymentMethod} onChange={selectMethod} />
                  {needsReceipt && selectedMethod && WALLET_METHODS.has(selectedMethod.id) ? (
                    <WalletPanel
                      method={selectedMethod}
                      wantsAdvance={wantsAdvance}
                      amount={quote ? (wantsAdvance ? quote.advanceAmount : quote.total) : null}
                      balance={quote?.balanceAmount || 0}
                      receipt={receipt}
                      picking={picking}
                      error={receiptError}
                      onPick={attachReceipt}
                      onClear={() => setReceipt(null)}
                    />
                  ) : (
                    <Notice tone="teal" icon={Banknote}>
                      Cash on delivery — pay the rider when your parcel arrives. No receipt needed.
                    </Notice>
                  )}
                </Section>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <LoyaltyBanner loyalty={quote?.loyalty} />
                <Section icon={MapPin} title="Deliver to" right={<EditLink onPress={() => goTo(0)} />}>
                  <View style={{ gap: 3 }}>
                    <Text style={[type.cardTitle, { fontSize: 14.5, color: c.ink }]}>
                      {form.name.trim()} · {formatPhoneInput(normalizePhone(form.phone))}
                    </Text>
                    <T color="inkSoft" style={{ fontFamily: type.body.fontFamily }}>
                      {form.address.trim()}, {form.city.trim()}
                    </T>
                    {form.notes.trim() ? (
                      <T v="small" color="muted" style={{ fontFamily: type.body.fontFamily }}>
                        Note: {form.notes.trim()}
                      </T>
                    ) : null}
                  </View>
                </Section>

                <Section icon={CreditCard} title="Payment" right={<EditLink onPress={() => goTo(1)} />}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <View style={[styles.payDot, { backgroundColor: methodAccent(selectedMethod) }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={[type.cardTitle, { fontSize: 14.5, color: c.ink }]}>
                        {advancePlanMeta(form.advancePlan).label} · {selectedMethod?.label || "Cash on delivery"}
                      </Text>
                      <T v="small" color="muted" style={{ fontFamily: type.body.fontFamily }}>
                        {wantsAdvance && quote
                          ? `Send ${formatPkr(quote.advanceAmount)} now, ${formatPkr(quote.balanceAmount)} on delivery`
                          : needsReceipt
                            ? "Paid by wallet transfer"
                            : "Pay cash to the rider"}
                      </T>
                    </View>
                    {receipt ? <Image source={{ uri: receipt.uri }} style={styles.receiptMini} contentFit="cover" /> : null}
                  </View>
                </Section>

                <Section icon={Package} title={`Your order (${units})`}>
                  <OrderLines items={items} quote={quote} />
                  {quote ? <DeliveryMeter subtotal={quote.subtotal} freeAt={quote.freeShippingAt} /> : null}
                  <CreditsCard
                    credits={quote?.credits}
                    subtotal={quote?.subtotal || 0}
                    on={useCredits}
                    onChange={setUseCredits}
                    onPlay={() => router.push("/play")}
                  />
                  <Totals quote={quote} wantsAdvance={wantsAdvance} />
                </Section>

                <CheckBox
                  checked={acceptTerms}
                  error={termsError}
                  onChange={(value) => {
                    setAcceptTerms(value);
                    if (value) setTermsError("");
                  }}
                >
                  <Text style={[type.body, { fontSize: 13.5, lineHeight: 19, color: c.ink }]}>
                    I agree to the{" "}
                    <Text onPress={() => Linking.openURL(`${SITE_URL}/terms`)} style={{ fontFamily: type.label.fontFamily, color: c.brand }}>
                      Terms of Service
                    </Text>
                    .
                  </Text>
                </CheckBox>
                {termsError ? <Text style={[type.caption, { fontSize: 12, color: c.sale, marginTop: -6 }]}>{termsError}</Text> : null}
              </>
            ) : null}

            {quoteError ? (
              <Tap onPress={() => quoteQuery.refetch()} haptic={false}>
                <Notice tone="danger" icon={AlertCircle}>
                  {quoteError} Tap to try again.
                </Notice>
              </Tap>
            ) : null}
            {step > 0
              ? problems.map((problem) => (
                  <Notice key={problem} tone="danger" icon={AlertCircle}>
                    {problem} Update your cart to continue.
                  </Notice>
                ))
              : null}
            {serverError ? (
              <Notice tone="danger" icon={AlertCircle}>
                {serverError}
              </Notice>
            ) : null}
            {problems.length && step === 2 ? (
              <Tap onPress={() => router.navigate("/(tabs)/cart")} haptic={false} style={{ alignSelf: "center" }}>
                <Text style={[type.label, { color: c.brand }]}>Go to cart</Text>
              </Tap>
            ) : null}
          </View>
        </ScrollView>

        {!keyboardOpen ? (
          <View style={[styles.dock, { backgroundColor: c.surface, borderColor: c.line, paddingBottom: Math.max(insets.bottom, 12) }, shadow(3)]}>
            <View style={[styles.inner, styles.dockRow]}>
              <View style={{ minWidth: 96 }}>
                <T v="tiny" color="muted" style={{ fontFamily: type.caption.fontFamily }}>
                  {wantsAdvance && step > 0 ? "Pay now" : "Total"}
                </T>
                {quote ? (
                  <Text style={[type.priceLg, { fontSize: 21, lineHeight: 26, color: c.ink }]}>
                    {formatPkr(wantsAdvance && step > 0 ? quote.advanceAmount : quote.total)}
                  </Text>
                ) : (
                  <ActivityIndicator color={c.brand} style={{ alignSelf: "flex-start", marginTop: 4 }} />
                )}
                {quote && (quote.discountAmount > 0 || quote.creditAmount > 0) ? (
                  <Text style={[type.caption, { color: c.success }]}>You save {formatPkr((quote.discountAmount || 0) + (quote.creditAmount || 0))}</Text>
                ) : null}
              </View>
              <GradientButton
                label={ctaLabel}
                onPress={next}
                disabled={blocked && !submitting}
                loading={submitting}
                icon={step === 2 ? Lock : undefined}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

function EditLink({ onPress }) {
  const { c } = useTheme();
  return (
    <Tap onPress={onPress} haptic={false} accessibilityLabel="Edit" style={[styles.edit, { backgroundColor: c.brandSoft }]}>
      <Pencil size={12} color={c.brand} strokeWidth={2.5} />
      <Text style={[type.buttonSm, { fontSize: 12, color: c.brand }]}>Edit</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: { paddingBottom: 14, borderBottomWidth: StyleSheet.hairlineWidth, gap: 14, zIndex: 2 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, width: "100%", maxWidth: 680, alignSelf: "center" },
  inner: { width: "100%", maxWidth: 640, alignSelf: "center", paddingHorizontal: 16 },
  secure: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 9, height: 26, borderRadius: 999 },
  more: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderStyle: "dashed", borderRadius: 14, padding: 12 },
  cityChip: { paddingHorizontal: 13, height: 32, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  payDot: { width: 10, height: 40, borderRadius: 5 },
  receiptMini: { width: 44, height: 44, borderRadius: 10 },
  edit: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, height: 30, borderRadius: 999 },
  dock: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 12,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
  },
  dockRow: { flexDirection: "row", alignItems: "center", gap: 14 },
});
