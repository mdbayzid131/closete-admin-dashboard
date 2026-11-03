"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BadgeCheck, Ban, ChevronLeft, ChevronRight, Info, Loader2, RotateCcw, Search, ShieldAlert, UserRound, UsersRound, WalletCards, X } from "lucide-react";
import { adminApi } from "@/lib/api";

interface Customer {
  _id: string; name?: string; email: string; phone?: string; location?: string;
  status: string; statusReason?: string; isSeller: boolean; isBuyer: boolean;
  firstListedAt?: string; failedAuthentications: number; counterfeitItems: number; payoutStatus: string;
}
const PAGE_SIZE = 20;
const filters = [{ value: "all", label: "All users" }, { value: "sellers", label: "Sellers" }, { value: "buyers", label: "Buyers" }];

function sellingSince(value?: string) {
  if (!value) return { date: "Not listed yet", duration: "—" };
  const first = new Date(value), now = new Date();
  const months = Math.max(0, (now.getFullYear() - first.getFullYear()) * 12 + now.getMonth() - first.getMonth() - (now.getDate() < first.getDate() ? 1 : 0));
  return {
    date: first.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    duration: months < 12 ? `${months} ${months === 1 ? "month" : "months"}` : `${Math.floor(months / 12)}y ${months % 12}m`,
  };
}
function initials(c: Customer) {
  return (c.name?.trim() || c.email).split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join("");
}
function customerType(c: Customer) {
  return c.isSeller && c.isBuyer ? "Seller / Buyer" : c.isSeller ? "Seller" : c.isBuyer ? "Buyer" : "New user";
}
function PayoutBadge({ status }: { status: string }) {
  if (status === "verified") return <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#107D2C]/30 bg-[#107D2C]/10 px-2.5 py-1 text-xs font-medium text-[#20A946]"><BadgeCheck className="h-3.5 w-3.5" />Payout Verified</span>;
  if (status === "verification_required") return <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-xs font-medium text-amber-300"><AlertTriangle className="h-3.5 w-3.5" />Payout Verification Required</span>;
  return <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-400"><WalletCards className="h-3.5 w-3.5" />{status === "unavailable" ? "Payout Status Unavailable" : "Payout Not Connected"}</span>;
}
function AccountBadge({ status }: { status: string }) {
  const active = status === "active";
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${active ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-400" : "border-red-500/25 bg-red-500/10 text-red-400"}`}><span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-emerald-400" : "bg-red-400"}`} />{status}</span>;
}

export default function CustomersPage() {
  const [items, setItems] = useState<Customer[]>([]), [kind, setKind] = useState("all"), [search, setSearch] = useState("");
  const [page, setPage] = useState(1), [total, setTotal] = useState(0), [loading, setLoading] = useState(true);
  const [error, setError] = useState(""), [selected, setSelected] = useState<Customer | null>(null), [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      const result = await adminApi.getCustomers(new URLSearchParams({ kind, search, page: String(page), limit: String(PAGE_SIZE) }));
      if (!active) return;
      if (result.success && result.data) { setItems(result.data); setTotal(result.pagination?.total ?? 0); setError(""); }
      else setError(result.message || "Could not load customers");
      setLoading(false);
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [kind, search, page]);

  const stats = useMemo(() => ({
    sellers: items.filter(i => i.isSeller).length,
    payoutReady: items.filter(i => i.payoutStatus === "verified").length,
    flagged: items.filter(i => i.failedAuthentications > 0 || i.counterfeitItems > 0).length,
  }), [items]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const openStatusAction = (c: Customer) => { setSelected(c); setReason(""); setError(""); };
  const updateStatus = async () => {
    if (!selected || saving || (selected.status !== "suspended" && reason.trim().length < 5)) return;
    const customerId = selected._id;
    const isUnsuspending = selected.status === "suspended";
    const nextStatus = isUnsuspending ? "active" : "suspended";
    const nextReason = isUnsuspending ? undefined : reason.trim();
    setSaving(true);
    const result = isUnsuspending
      ? await adminApi.unsuspendCustomer(customerId)
      : await adminApi.suspendCustomer(customerId, nextReason!);
    setSaving(false);
    if (result.success) {
      setItems(current => current.map(customer => customer._id === customerId
        ? { ...customer, status: nextStatus, statusReason: nextReason }
        : customer));
      setSelected(null);
      setReason("");
      setError("");
    } else setError(result.message || `Could not ${isUnsuspending ? "unsuspend" : "suspend"} customer`);
  };

  return <section className="min-w-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#141416] text-white shadow-[0_18px_60px_rgba(0,0,0,0.25)]">
    <header className="border-b border-white/[0.07] px-4 py-5 sm:px-6">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#FFAF2C]/20 bg-[#FFAF2C]/10 text-[#FFAF2C]"><UsersRound className="h-5 w-5" /></div>
          <div><h1 className="text-xl font-semibold tracking-tight">Customers</h1><p className="mt-0.5 text-xs text-[#8C8C8C]">Customer activity, payout readiness and account risk</p></div>
          <span className="rounded-full bg-white/[0.07] px-2.5 py-1 text-xs font-semibold text-[#C7C7CA]">{total}</span>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative block sm:w-[280px]"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77777C]" /><input aria-label="Search customers" placeholder="Search by name or email" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} className="h-11 w-full rounded-xl border border-white/10 bg-[#0D0D0F] pl-10 pr-9 text-sm outline-none placeholder:text-[#66666B] focus:border-[#FFAF2C]/60" />{search && <button aria-label="Clear search" onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#77777C]"><X className="h-4 w-4" /></button>}</label>
          <div className="flex rounded-xl border border-white/10 bg-[#0D0D0F] p-1">{filters.map(f => <button key={f.value} onClick={() => { setKind(f.value); setPage(1); }} className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium sm:flex-none ${kind === f.value ? "bg-[#2A2A2E] text-white" : "text-[#85858A] hover:text-white"}`}>{f.label}</button>)}</div>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 sm:max-w-xl sm:gap-3">{[
        { label: "Sellers", value: stats.sellers, icon: UserRound }, { label: "Payout ready", value: stats.payoutReady, icon: BadgeCheck }, { label: "Needs review", value: stats.flagged, icon: ShieldAlert },
      ].map(s => <div key={s.label} className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5"><div className="flex items-center gap-1.5 text-[11px] text-[#85858A]"><s.icon className="h-3.5 w-3.5" />{s.label}</div><p className="mt-1 text-lg font-semibold">{s.value}</p></div>)}</div>
    </header>

    {error && <div role="alert" className="mx-4 mt-4 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-300 sm:mx-6">{error}</div>}
    {loading ? <div className="flex min-h-[330px] items-center justify-center gap-3 text-sm text-[#8C8C8C]"><Loader2 className="h-5 w-5 animate-spin text-[#FFAF2C]" />Loading customers…</div> : <>
      <div className="grid gap-3 p-4 lg:hidden">{items.map(c => { const selling = sellingSince(c.firstListedAt); return <article key={c._id} className="rounded-2xl border border-white/[0.08] bg-[#1A1A1D] p-4">
        <div className="flex items-start gap-3"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#FFAF2C]/25 bg-[#FFAF2C]/10 text-sm font-semibold text-[#FFAF2C]">{initials(c)}</div><div className="min-w-0 flex-1"><p className="truncate font-semibold">{c.name || "Unnamed customer"}</p><p className="truncate text-xs text-[#8C8C8C]">{c.email}</p><p className="mt-1 truncate text-xs text-[#66666B]">{c.phone || "No phone"} · {c.location || "No location"}</p></div><AccountBadge status={c.status} /></div>
        <div className="my-4 h-px bg-white/[0.07]" /><div className="grid grid-cols-2 gap-3 text-sm"><div><p className="text-xs text-[#707075]">Type</p><p className="mt-1 font-medium">{customerType(c)}</p></div><div><p className="mb-1 text-xs text-[#707075]">Payout</p><PayoutBadge status={c.payoutStatus} /></div><div><p className="text-xs text-[#707075]">Selling since</p><p className="mt-1 font-medium">{selling.date}</p><p className="text-xs text-[#707075]">{selling.duration}</p></div><div><p className="text-xs text-[#707075]">Risk history</p><p className="mt-1 font-medium">{c.failedAuthentications} failed · {c.counterfeitItems} counterfeit</p></div></div>
        {c.statusReason && <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/15 bg-amber-400/[0.06] p-2.5 text-xs text-amber-200/80"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{c.statusReason}</span></div>}
        {["active", "restricted", "suspended"].includes(c.status) && <button onClick={() => openStatusAction(c)} className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-medium ${c.status === "suspended" ? "border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10" : "border-red-500/30 text-red-400 hover:bg-red-500/10"}`}>{c.status === "suspended" ? <><RotateCcw className="h-4 w-4" />Unsuspend account</> : <><Ban className="h-4 w-4" />Suspend account</>}</button>}
      </article>; })}</div>
      <div className="hidden overflow-x-auto lg:block"><table className="w-full min-w-[1240px] text-left text-sm"><thead><tr className="border-b border-white/[0.07] bg-white/[0.018] text-[11px] font-semibold uppercase tracking-wide text-[#77777C]">{["Customer", "Role", "Payout status", "Selling since", "Failed authentications", "Counterfeit cases", "Account", "Action"].map((h, i) => <th key={h} title={i === 4 ? "Items submitted by this seller that failed expert authentication. The account is automatically suspended at 3." : i === 5 ? "Failed authentications specifically confirmed as counterfeit or replica." : undefined} className={`${i === 0 || i === 7 ? "px-6" : "px-4"} py-4 ${[4,5].includes(i) ? "text-center" : i === 7 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
        <tbody>{items.map(c => { const selling = sellingSince(c.firstListedAt); return <tr key={c._id} className="border-b border-white/[0.06] last:border-0 hover:bg-white/[0.025]">
          <td className="px-6 py-4"><div className="flex items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#FFAF2C]/20 bg-[#FFAF2C]/10 text-xs font-semibold text-[#FFAF2C]">{initials(c)}</div><div className="min-w-0 max-w-[280px]"><p className="truncate font-semibold text-[#F2F2F3]">{c.name || "Unnamed customer"}</p><p className="truncate text-xs text-[#8C8C8C]">{c.email}</p><p className="mt-0.5 truncate text-[11px] text-[#626267]">{c.phone || "No phone"} · {c.location || "No location"}</p></div></div></td>
          <td className="px-4 py-4 whitespace-nowrap"><span className="rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs text-[#D0D0D2]">{customerType(c)}</span></td><td className="px-4 py-4"><PayoutBadge status={c.payoutStatus} /></td><td className="px-4 py-4"><p className="font-medium">{selling.date}</p><p className="text-xs text-[#707075]">{selling.duration}</p></td>
          <td className={`px-4 py-4 text-center ${c.failedAuthentications ? "font-semibold text-red-400" : "text-[#A3A3A7]"}`}>{c.failedAuthentications}</td><td className="px-4 py-4 text-center"><span className={c.counterfeitItems ? "inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-red-500/10 px-2 font-semibold text-red-400" : "text-[#A3A3A7]"}>{c.counterfeitItems}</span></td>
          <td className="px-4 py-4"><div className="flex items-center gap-2"><AccountBadge status={c.status} />{c.statusReason && <div className="group relative"><button type="button" aria-label="View suspension reason" className="flex h-7 w-7 items-center justify-center rounded-full border border-amber-400/20 bg-amber-400/[0.07] text-amber-300"><Info className="h-3.5 w-3.5" /></button><div role="tooltip" className="pointer-events-none absolute bottom-[calc(100%+8px)] right-0 z-30 hidden w-64 rounded-xl border border-white/10 bg-[#242428] p-3 text-left text-xs font-normal leading-5 text-[#D0D0D2] shadow-2xl group-hover:block group-focus-within:block"><p className="mb-1 font-semibold text-white">Suspension reason</p>{c.statusReason}</div></div>}</div></td><td className="px-6 py-4 text-right">{["active", "restricted", "suspended"].includes(c.status) ? <button onClick={() => openStatusAction(c)} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium ${c.status === "suspended" ? "border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10" : "border-red-500/30 text-red-400 hover:bg-red-500/10"}`}>{c.status === "suspended" ? <><RotateCcw className="h-3.5 w-3.5" />Unsuspend</> : <><Ban className="h-3.5 w-3.5" />Suspend</>}</button> : <span className="text-xs text-[#626267]">No action</span>}</td>
        </tr>; })}</tbody></table></div>
      {!items.length && <div className="flex min-h-[300px] flex-col items-center justify-center text-center"><div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/[0.04]"><UsersRound className="h-6 w-6 text-[#707075]" /></div><p className="mt-4 font-semibold">No customers found</p><p className="mt-1 text-sm text-[#77777C]">Try changing the search or customer filter.</p></div>}
    </>}

    <footer className="flex items-center justify-between border-t border-white/[0.07] px-4 py-4 text-sm sm:px-6"><p className="hidden text-xs text-[#707075] sm:block">{total ? `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} of ${total}` : "No results"}</p><div className="ml-auto flex items-center gap-2"><button disabled={page <= 1 || loading} onClick={() => setPage(v => v - 1)} aria-label="Previous page" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-[#A3A3A7] hover:bg-white/5 disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button><span className="min-w-20 text-center text-xs text-[#A3A3A7]">Page <strong className="text-white">{page}</strong> of {totalPages}</span><button disabled={page >= totalPages || loading} onClick={() => setPage(v => v + 1)} aria-label="Next page" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-[#A3A3A7] hover:bg-white/5 disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button></div></footer>

    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="suspend-heading"><div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#18181B] p-6 shadow-2xl">
      <div className="flex items-start justify-between"><div className={`flex h-12 w-12 items-center justify-center rounded-full ${selected.status === "suspended" ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>{selected.status === "suspended" ? <RotateCcw className="h-6 w-6" /> : <ShieldAlert className="h-6 w-6" />}</div><button onClick={() => setSelected(null)} disabled={saving} className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-[#8C8C8C]"><X className="h-4 w-4" /></button></div>
      <h2 id="suspend-heading" className="mt-5 text-xl font-semibold">{selected.status === "suspended" ? "Unsuspend this account?" : "Suspend this account?"}</h2><p className="mt-2 text-sm leading-6 text-[#8C8C8C]"><strong className="text-white">{selected.name || selected.email}</strong>{selected.status === "suspended" ? " will regain access and can sign in again." : " will lose account access. Enter a clear reason the customer will see when signing in."}</p>
      {selected.status !== "suspended" && <><label className="mt-5 block text-xs font-medium uppercase tracking-wide text-[#77777C]">Suspension reason</label><textarea aria-label="Suspension reason" maxLength={500} value={reason} onChange={e => setReason(e.target.value)} placeholder="Explain why this account is being suspended…" className="mt-2 min-h-28 w-full resize-none rounded-xl border border-white/10 bg-[#0D0D0F] p-3 text-sm outline-none focus:border-red-500/50" /><div className="mt-1 flex justify-between text-[11px] text-[#626267]"><span>Minimum 5 characters</span><span>{reason.length}/500</span></div></>}
      <div className="mt-6 flex gap-3"><button disabled={saving} onClick={() => setSelected(null)} className="w-full rounded-full border border-white/10 bg-[#27272A] py-3 text-sm font-semibold">Cancel</button><button disabled={saving || (selected.status !== "suspended" && reason.trim().length < 5)} onClick={updateStatus} className={`flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold disabled:opacity-40 ${selected.status === "suspended" ? "bg-emerald-600" : "bg-red-600"}`}>{saving ? "Updating…" : selected.status === "suspended" ? <><RotateCcw className="h-4 w-4" />Confirm unsuspend</> : <><Ban className="h-4 w-4" />Suspend account</>}</button></div>
    </div></div>}
  </section>;
}
