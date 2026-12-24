"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, MessageCircle, Phone, RefreshCw, SkipForward, X } from "@/components/icons";
import {
  AdminButton,
  Badge,
  Card,
  FilterBar,
  PageHeader,
  StatCard,
} from "@/components/admin/ui";
import { adminFetch } from "@/lib/admin";
import { CustomerAvatar, CustomerLink } from "@/components/admin/CustomerAvatar";
import { ALL_TIME, DateRangeFilter, applyRange } from "@/components/admin/DateRangeFilter";
import { cn } from "@/lib/cn";
import { whatsappChatUrl } from "@/lib/phone";

const DEFAULT_MESSAGE =
  "Assalam o Alaikum! Yeh message Masti Mall se hai. Kya aap ko hamari latest toys / deals ke baare mein update chahiye?";

/** Always reuse one WhatsApp tab — never open a pile of tabs. */
const WA_WINDOW_NAME = "mastimall-wa-broadcast";

export default function AdminContactsPage() {
  const [q, setQ] = useState("");
  const [range, setRange] = useState(ALL_TIME);
  /** Card filter: "" everyone, "wa" can get WhatsApp, "email" has an email. */
  const [show, setShow] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(() => new Set());
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [queue, setQueue] = useState([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [queueDone, setQueueDone] = useState(0);
  const waWindowRef = useRef(null);

  async function load(nextQ = q, nextRange = range) {
    setLoading(true);
    const params = new URLSearchParams({ _t: String(Date.now()) });
    if (nextQ) params.set("q", nextQ);
    applyRange(params, nextRange);
    try {
      setData(await adminFetch(`/admin/contacts?${params}`));
      setError("");
    } catch (err) {
      setError(err.message || "Could not load contacts");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allItems = data?.items;
  const items = useMemo(() => {
    const list = allItems || [];
    if (show === "wa") return list.filter((item) => item.canWhatsApp);
    if (show === "email") return list.filter((item) => item.email);
    return list;
  }, [allItems, show]);
  const waItems = useMemo(() => items.filter((item) => item.canWhatsApp), [items]);

  const selectedList = useMemo(
    () => waItems.filter((item) => selected.has(item.id)),
    [waItems, selected]
  );

  const active = queue.length > 0 ? queue[queueIndex] || null : null;
  const queueActive = queue.length > 0 && queueIndex < queue.length;
  const queueFinished = queue.length > 0 && queueIndex >= queue.length;

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAllWhatsApp() {
    setSelected(new Set(waItems.map((item) => item.id)));
  }

  function clearSelection() {
    setSelected(new Set());
  }

  function openInSingleTab(url) {
    if (!url) return false;
    try {
      const existing = waWindowRef.current;
      if (existing && !existing.closed) {
        existing.location.href = url;
        existing.focus();
        return true;
      }
    } catch {
      /* cross-origin after WA loads — fall through to named open */
    }
    const win = window.open(url, WA_WINDOW_NAME);
    if (!win) return false;
    waWindowRef.current = win;
    try {
      win.focus();
    } catch {
      /* ignore */
    }
    return true;
  }

  function openContactAt(list, index, text) {
    const contact = list[index];
    if (!contact) return false;
    const url = whatsappChatUrl(contact.whatsapp, text);
    return openInSingleTab(url);
  }

  function startBroadcast() {
    if (!selectedList.length) {
      setError("Select at least one contact with WhatsApp.");
      return;
    }
    const text = String(message || "").trim();
    if (!text) {
      setError("Write a message before sending.");
      return;
    }

    setError("");
    setQueue(selectedList);
    setQueueIndex(0);
    setQueueDone(0);

    const opened = openContactAt(selectedList, 0, text);
    if (!opened) {
      setError("Browser blocked the WhatsApp window. Allow pop-ups for this site, then try again.");
      setQueue([]);
    }
  }

  function goNext({ skip = false } = {}) {
    const text = String(message || "").trim();
    if (!queue.length) return;

    const nextIndex = queueIndex + 1;
    if (!skip) setQueueDone((n) => n + 1);

    if (nextIndex >= queue.length) {
      setQueueIndex(nextIndex);
      return;
    }

    setQueueIndex(nextIndex);
    const opened = openContactAt(queue, nextIndex, text);
    if (!opened) {
      setError("Could not open the next chat. Allow pop-ups, then click Next again.");
    }
  }

  function stopBroadcast() {
    setQueue([]);
    setQueueIndex(0);
    setQueueDone(0);
  }

  function search(event) {
    event.preventDefault();
    load(q);
  }

  return (
    <div className={cn(queueActive || queueFinished ? "pb-36 lg:pb-28" : undefined)}>
      <PageHeader
        title="Contacts"
        description="Select people, write one message, then send one-by-one in a single WhatsApp tab."
        actions={
          <>
            <DateRangeFilter
              value={range}
              label="Ordered"
              onChange={(next) => {
                setRange(next);
                setSelected(new Set());
                load(q, next);
              }}
              className="min-w-0 flex-1 min-[420px]:w-52 min-[420px]:flex-none"
            />
            <AdminButton type="button" variant="secondary" onClick={() => load()} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
              Refresh
            </AdminButton>
          </>
        }
      />

      {range.from ? <p className="-mt-2 mb-3 text-sm text-slate-500">People who placed an order in these dates.</p> : null}

      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
        <StatCard label="Contacts" value={data?.total ?? "—"} tone="indigo" active={show === ""} onClick={() => setShow("")} />
        <StatCard
          label="With WhatsApp"
          value={data?.withWhatsApp ?? "—"}
          tone="emerald"
          active={show === "wa"}
          onClick={() => setShow(show === "wa" ? "" : "wa")}
        />
        <StatCard
          label="With email"
          value={data?.withEmail ?? "—"}
          tone="sky"
          active={show === "email"}
          onClick={() => setShow(show === "email" ? "" : "email")}
        />
      </div>

      <Card className="mb-4 p-3">
        <FilterBar value={q} onChange={setQ} onSubmit={search} placeholder="Search name, phone, city…" />
      </Card>

      <Card className="mb-4 p-3 sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">WhatsApp broadcast</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Easy flow: 1 tab only → tap Send in WhatsApp → click <strong>Next person</strong> here.
            </p>
          </div>
          <div className="grid w-full grid-cols-[1fr_auto] gap-2 sm:flex sm:w-auto">
            <AdminButton type="button" variant="secondary" onClick={selectAllWhatsApp} disabled={!waItems.length}>
              Select all WhatsApp
            </AdminButton>
            <AdminButton type="button" variant="secondary" onClick={clearSelection} disabled={!selected.size}>
              Clear
            </AdminButton>
          </div>
        </div>

        <label className="mt-3 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Message
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            disabled={queueActive}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50"
            placeholder="Type the message that will open in each WhatsApp chat…"
          />
        </label>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <AdminButton
            type="button"
            onClick={startBroadcast}
            disabled={queueActive || !selectedList.length}
            className="w-full sm:w-auto"
          >
            <MessageCircle className="h-4 w-4" />
            Start sending ({selectedList.length})
          </AdminButton>
          <p className="text-xs text-slate-500">
            Opens <span className="font-semibold text-slate-700">one WhatsApp tab</span>. After you send, press Next
            for the next customer — no extra tabs.
          </p>
        </div>
      </Card>

      {error ? <p className="mb-3 text-sm text-rose-600">{error}</p> : null}

      <Card className="overflow-hidden p-0 xl:hidden">
        {!items.length ? (
          <p className="px-4 py-8 text-center text-sm text-slate-500">
            {loading ? "Loading contacts…" : "No checkout contacts yet. New orders with email / WhatsApp will appear here."}
          </p>
        ) : null}
        <ul className="grid grid-cols-1 divide-y divide-slate-100">
          {items.map((row) => {
            const isCurrent = active?.id === row.id;
            const checked = selected.has(row.id);
            const chat = row.canWhatsApp ? whatsappChatUrl(row.whatsapp) : "";
            return (
              <li
                key={row.id}
                className={cn("flex items-start gap-1 pr-3", isCurrent ? "bg-emerald-50" : checked && "bg-indigo-50/60")}
              >
                {/* The whole left side picks the person, not just the small box. */}
                <label className={cn("flex min-w-0 flex-1 items-start gap-3 py-3 pl-3", row.canWhatsApp && "cursor-pointer")}>
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={checked}
                    disabled={!row.canWhatsApp || queueActive}
                    onChange={() => toggle(row.id)}
                    aria-label={`Select ${row.name || row.whatsapp || row.email}`}
                  />
                  <CustomerAvatar src={row.avatarUrl} name={row.name} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                      <span className="min-w-0 break-words">{row.name || "No name"}</span>
                      {isCurrent ? <Badge tone="green">Now</Badge> : null}
                    </span>
                    <span className="block text-sm tabular-nums text-slate-600">{row.whatsapp || row.phone || "No phone"}</span>
                    {row.email ? <span className="block break-all text-xs text-slate-500">{row.email}</span> : null}
                    <span className="block text-xs text-slate-500">
                      {[
                        row.city,
                        `${row.orderCount} order${row.orderCount === 1 ? "" : "s"}`,
                        row.lastOrderAt &&
                          `last ${new Date(row.lastOrderAt).toLocaleDateString("en-PK", { day: "numeric", month: "short" })}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </label>
                <span className="flex shrink-0 gap-2 py-3">
                  {row.phone || row.whatsapp ? (
                    <a
                      href={`tel:${String(row.phone || row.whatsapp).replace(/[^\d+]/g, "")}`}
                      aria-label={`Call ${row.name || "contact"}`}
                      className="grid h-11 w-11 place-items-center rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700"
                    >
                      <Phone size={18} aria-hidden="true" />
                    </a>
                  ) : null}
                  {chat ? (
                    <a
                      href={chat}
                      target={WA_WINDOW_NAME}
                      rel="noreferrer"
                      aria-label={`WhatsApp ${row.name || "contact"}`}
                      className="grid h-11 w-11 place-items-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700"
                    >
                      <MessageCircle size={18} aria-hidden="true" />
                    </a>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>

      {/* Phone: start right after picking people, without going back up to the message box. */}
      {selectedList.length && !queue.length ? (
        <div className="hide-on-keyboard sticky bottom-[calc(var(--admin-bar)+0.5rem)] z-10 mt-3 lg:hidden">
          <AdminButton type="button" onClick={startBroadcast} className="h-12 w-full rounded-xl shadow-lg">
            <MessageCircle className="h-4 w-4" />
            Start sending ({selectedList.length})
          </AdminButton>
        </div>
      ) : null}

      <Card className="hidden overflow-hidden p-0 xl:block">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Pick</th>
                <th className="px-3 py-2.5 font-semibold">Name</th>
                <th className="px-3 py-2.5 font-semibold">WhatsApp</th>
                <th className="px-3 py-2.5 font-semibold">Email</th>
                <th className="px-3 py-2.5 font-semibold">Phone</th>
                <th className="px-3 py-2.5 font-semibold">City</th>
                <th className="px-3 py-2.5 font-semibold">Orders</th>
                <th className="px-3 py-2.5 font-semibold">Last order</th>
              </tr>
            </thead>
            <tbody>
              {loading && !items.length ? (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                    Loading contacts…
                  </td>
                </tr>
              ) : null}
              {!loading && !items.length ? (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                    No checkout contacts yet. New orders with email / WhatsApp will appear here.
                  </td>
                </tr>
              ) : null}
              {items.map((row) => {
                const checked = selected.has(row.id);
                const inQueue = queue.some((item) => item.id === row.id);
                const isCurrent = active?.id === row.id;
                return (
                  <tr
                    key={row.id}
                    className={cn(
                      "border-b border-slate-100 last:border-0",
                      isCurrent && "bg-emerald-50",
                      inQueue && !isCurrent && "bg-slate-50/80"
                    )}
                  >
                    <td className="px-3 py-2.5">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        checked={checked}
                        disabled={!row.canWhatsApp || queueActive}
                        onChange={() => toggle(row.id)}
                        aria-label={`Select ${row.name || row.whatsapp || row.email}`}
                      />
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">
                      <span className="inline-flex flex-wrap items-center gap-2">
                        <CustomerLink id={row.accountId} className="inline-flex items-center gap-2">
                          <CustomerAvatar src={row.avatarUrl} name={row.name} size={30} />
                          {row.name || "—"}
                        </CustomerLink>
                        {isCurrent ? <Badge tone="green">Now</Badge> : null}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      {row.canWhatsApp ? (
                        <a
                          href={whatsappChatUrl(row.whatsapp)}
                          target={WA_WINDOW_NAME}
                          rel="noreferrer"
                          className="font-semibold text-emerald-700 hover:underline"
                        >
                          {row.whatsapp}
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {row.email ? (
                        <a href={`mailto:${row.email}`} className="text-indigo-600 hover:underline">
                          {row.email}
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-slate-600">{row.phone || "—"}</td>
                    <td className="px-3 py-2.5 text-slate-600">{row.city || "—"}</td>
                    <td className="px-3 py-2.5">
                      <Badge tone="slate">{row.orderCount}</Badge>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-500">
                      <div>{row.lastOrderNumber || "—"}</div>
                      <div>
                        {row.lastOrderAt
                          ? new Date(row.lastOrderAt).toLocaleString(undefined, {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })
                          : ""}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {queueActive || queueFinished ? (
        <div className="fixed inset-x-0 bottom-[var(--admin-bar)] z-20 border-t border-emerald-200 bg-white px-3 py-3 sm:px-4 lg:z-40 lg:bg-white/95 shadow-[0_-12px_40px_-20px_rgba(15,23,42,0.35)] backdrop-blur">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            {queueFinished ? (
              <>
                <div className="flex items-center gap-2 text-sm text-emerald-800">
                  <Check className="h-5 w-5" />
                  <span>
                    Done — opened {queue.length} chat{queue.length === 1 ? "" : "s"} in one WhatsApp tab
                    {queueDone ? ` · sent/marked ${queueDone}` : ""}.
                  </span>
                </div>
                <AdminButton type="button" variant="secondary" onClick={stopBroadcast}>
                  Close
                </AdminButton>
              </>
            ) : (
              <>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                    Person {queueIndex + 1} of {queue.length}
                  </p>
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {active?.name || "Customer"} · {active?.whatsapp}
                  </p>
                  <p className="text-xs text-slate-500">
                    Tap <span className="font-semibold">Send</span> in WhatsApp, then come back and press Next.
                  </p>
                </div>
                <div className="grid w-full grid-cols-[auto_auto_1fr] gap-2 sm:flex sm:w-auto">
                  <AdminButton type="button" variant="secondary" onClick={stopBroadcast}>
                    <X className="h-4 w-4" />
                    Stop
                  </AdminButton>
                  <AdminButton type="button" variant="secondary" onClick={() => goNext({ skip: true })}>
                    <SkipForward className="h-4 w-4" />
                    Skip
                  </AdminButton>
                  <AdminButton type="button" onClick={() => goNext()}>
                    Next person
                    <ChevronRight className="h-4 w-4" />
                  </AdminButton>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
