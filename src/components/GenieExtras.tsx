'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  ShieldAlert,
  Check,
  Flame,
  ShoppingBag,
  MicOff,
  CheckCircle2,
  X,
} from 'lucide-react';

/* =========================================================
   1. AMBIENT FLOATING AURORA BACKDROP
   ========================================================= */
export function AuroraBackdrop() {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
      <div className="absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-orange-500/12 blur-[110px] aurora-blob-a" />
      <div className="absolute bottom-[-120px] right-[-80px] w-[460px] h-[460px] rounded-full bg-amber-500/10 blur-[120px] aurora-blob-b" />
    </div>
  );
}

/* =========================================================
   2. LIVING GENIE ORB (Spins faster while thinking)
   ========================================================= */
export function GenieOrb({ active = false, size = 'md' }: { active?: boolean; size?: 'sm' | 'md' | 'lg' }) {
  const dims =
    size === 'sm' ? 'w-9 h-9 p-[2px]' : size === 'lg' ? 'w-16 h-16 p-[2.5px]' : 'w-11 h-11 p-[2px]';
  const iconDims = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';

  return (
    <div className={`relative rounded-2xl shrink-0 ${dims}`}>
      <div
        className={`absolute inset-0 rounded-2xl opacity-90 ${
          active ? 'genie-orb-ring-fast' : 'genie-orb-ring'
        }`}
      />
      <div className="relative w-full h-full rounded-[14px] bg-gradient-to-br from-[#1A120B] via-[#131823] to-[#0B0E14] flex items-center justify-center shadow-inner">
        <Sparkles className={`${iconDims} text-orange-400 ${active ? 'animate-pulse' : ''}`} />
      </div>
    </div>
  );
}

/* =========================================================
   3. CURSOR-FOLLOWING SPOTLIGHT CARD
   ========================================================= */
export function SpotlightCard({
  children,
  className = '',
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  function handleMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  }

  return (
    <div onMouseMove={handleMove} onClick={onClick} className={`spotlight-card ${className}`}>
      {children}
    </div>
  );
}

/* =========================================================
   4. SIRI / GEMINI-STYLE LIVE VOICE WAVEFORM BAR
   ========================================================= */
const BARS = [0.45, 0.8, 1, 0.65, 0.9, 0.5, 0.85, 1, 0.7, 0.55, 0.95, 0.6, 0.85, 0.45];

export function VoiceWaveformBar({ active, onStop }: { active: boolean; onStop: () => void }) {
  if (!active) return null;
  return (
    <div className="max-w-3xl mx-auto mb-2.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-orange-500/20 via-amber-500/15 to-orange-500/20 border border-orange-500/45 backdrop-blur-md flex items-center justify-between gap-3 animate-msg-in shadow-lg shadow-orange-500/15">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1 h-7">
          {BARS.map((h, i) => (
            <span
              key={i}
              className="w-1 rounded-full bg-gradient-to-t from-orange-500 to-amber-300 voice-eq-bar"
              style={{
                height: `${Math.round(h * 24)}px`,
                ['--bar-dur' as string]: `${0.5 + (i % 4) * 0.14}s`,
                ['--bar-delay' as string]: `${(i % 5) * 0.08}s`,
              }}
            />
          ))}
        </div>
        <div>
          <div className="text-xs font-semibold text-orange-200">Listening in English / Hinglish...</div>
          <div className="text-[11px] text-orange-300/75">Speak your dish, budget, or spice preference</div>
        </div>
      </div>

      <button
        type="button"
        onClick={onStop}
        className="px-2.5 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/35 border border-red-500/40 text-red-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
      >
        <MicOff className="w-3.5 h-3.5" /> Stop
      </button>
    </div>
  );
}

/* =========================================================
   5. DRAMATIC "GUARDRAIL ACTIVATED" SHIELD ALERT
   ========================================================= */
export function GuardrailAlertBanner({
  message,
  onClose,
}: {
  message: string | null;
  onClose: () => void;
}) {
  if (!message) return null;
  return (
    <>
      <div className="fixed inset-0 pointer-events-none z-[85] animate-guardrail-flash" />
      <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[95] w-[92%] max-w-md animate-msg-in">
        <div className="px-4 py-3 rounded-2xl bg-[#1A0D10]/95 border border-red-500/60 shadow-[0_0_35px_rgba(239,68,68,0.35)] backdrop-blur-md flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-red-500/20 border border-red-500/50 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5 text-red-400 animate-pulse" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-red-400">
              Code Guardrail Activated
            </div>
            <div className="text-xs text-red-100 truncate">{message}</div>
          </div>
          <button
            onClick={onClose}
            className="text-red-300/70 hover:text-white p-1 cursor-pointer"
            aria-label="Dismiss alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );
}

/* =========================================================
   6. GLASSMORPHIC LIVE TOAST NOTIFICATIONS
   ========================================================= */
export interface ToastItem {
  id: string;
  title: string;
  subtitle?: string;
  variant?: 'orange' | 'green' | 'red';
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed top-20 right-5 z-[90] flex flex-col gap-2 w-72 pointer-events-none">
      {toasts.map((t) => {
        const border =
          t.variant === 'green'
            ? 'border-emerald-500/50'
            : t.variant === 'red'
              ? 'border-red-500/50'
              : 'border-orange-500/50';
        const bar =
          t.variant === 'green'
            ? 'bg-emerald-400'
            : t.variant === 'red'
              ? 'bg-red-400'
              : 'bg-orange-400';

        return (
          <div
            key={t.id}
            className={`pointer-events-auto relative overflow-hidden rounded-xl bg-[#121722]/95 border ${border} backdrop-blur-md px-3.5 py-2.5 shadow-xl animate-toast-in`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <CheckCircle2
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    t.variant === 'green'
                      ? 'text-emerald-400'
                      : t.variant === 'red'
                        ? 'text-red-400'
                        : 'text-orange-400'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{t.title}</div>
                  {t.subtitle && <div className="text-[11px] text-slate-400 truncate">{t.subtitle}</div>}
                </div>
              </div>
              <button
                onClick={() => onDismiss(t.id)}
                className="text-slate-500 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/5">
              <div className={`h-full ${bar} animate-toast-drain`} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* =========================================================
   7. LIVE ANIMATED DELIVERY ROUTE MAP + MOVING SCOOTER
   ========================================================= */
const ROUTE_PCT: Record<string, number> = {
  PLACED: 12,
  ACCEPTED: 32,
  PREPARING: 54,
  OUT_FOR_DELIVERY: 78,
  DELIVERED: 94,
};

export function DeliveryRouteMap({ status }: { status: string }) {
  const pct = ROUTE_PCT[status] ?? 12;
  const delivered = status === 'DELIVERED';

  return (
    <div className="relative rounded-xl bg-[#0B0F19] border border-slate-800/90 p-3 overflow-hidden">
      {/* Subtle map grid */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148,163,184,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.2) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      />

      <div className="relative h-14 flex items-center">
        {/* Track base */}
        <div className="absolute left-4 right-4 top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full order-progress-fill"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Restaurant pin (left) */}
        <div className="absolute left-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-900 border border-orange-500/60 flex items-center justify-center text-[11px] shadow-md z-10">
          🍽️
        </div>

        {/* Moving Scooter */}
        <div
          className="absolute top-1/2 z-20 transition-all duration-700 ease-out animate-scooter"
          style={{ left: `${pct}%` }}
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-amber-400 flex items-center justify-center shadow-[0_0_16px_rgba(249,115,22,0.75)] border-2 border-white/80 text-sm">
            🛵
          </div>
        </div>

        {/* Home pin (right) with radar pulse */}
        <div className="absolute right-2 top-1/2 -translate-y-1/2 z-10">
          {!delivered && (
            <span className="absolute inset-0 rounded-full bg-emerald-400/40 animate-ping" />
          )}
          <div
            className={`relative w-6 h-6 rounded-full flex items-center justify-center text-[11px] border shadow-md ${
              delivered
                ? 'bg-emerald-500/30 border-emerald-400'
                : 'bg-slate-900 border-emerald-500/60'
            }`}
          >
            🏠
          </div>
        </div>
      </div>

      <div className="relative flex justify-between text-[10px] text-slate-400 mt-1 px-1">
        <span>Kitchen</span>
        <span className="text-orange-300 font-medium">
          {status === 'OUT_FOR_DELIVERY'
            ? 'Rider on the way!'
            : status === 'DELIVERED'
              ? 'Arrived at doorstep'
              : status === 'PREPARING'
                ? 'Chef is cooking'
                : status === 'ACCEPTED'
                  ? 'Order accepted'
                  : 'Order confirmed'}
        </span>
        <span>You</span>
      </div>
    </div>
  );
}

/* =========================================================
   8. INTERACTIVE DISH PHOTO CARDS (Left Details + Right Photo)
   ========================================================= */
export interface ExtractedDish {
  id: string;
  name: string;
  price: number;
  restaurantName?: string;
  vegType?: string;
  spiceLevel?: number;
  jainFriendly?: boolean;
  allergens?: string[];
}

function getDishPhotoUrl(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('biryani') || n.includes('pulao'))
    return 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=320&q=80';
  if (n.includes('dosa') || n.includes('uttapam'))
    return 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=320&q=80';
  if (n.includes('idli') || n.includes('vada') || n.includes('pongal'))
    return 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=320&q=80';
  if (n.includes('paneer') || n.includes('tikka') || n.includes('palak'))
    return 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=320&q=80';
  if (n.includes('pizza') || n.includes('margherita'))
    return 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=320&q=80';
  if (n.includes('burger') || n.includes('sandwich'))
    return 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=320&q=80';
  if (n.includes('noodle') || n.includes('chowmein') || n.includes('hakka') || n.includes('manchurian') || n.includes('fried rice'))
    return 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=320&q=80';
  if (n.includes('pasta') || n.includes('mac'))
    return 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=320&q=80';
  if (n.includes('momo') || n.includes('dimsum') || n.includes('dumpling'))
    return 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=320&q=80';
  if (n.includes('chicken') || n.includes('kebab') || n.includes('tandoori') || n.includes('mutton'))
    return 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=320&q=80';
  if (n.includes('thali') || n.includes('dal') || n.includes('curry') || n.includes('masala') || n.includes('chole') || n.includes('rajma'))
    return 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=320&q=80';
  if (n.includes('naan') || n.includes('roti') || n.includes('paratha') || n.includes('kulcha'))
    return 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=320&q=80';
  if (n.includes('roll') || n.includes('wrap') || n.includes('shawarma') || n.includes('frankie'))
    return 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=320&q=80';
  if (n.includes('samosa') || n.includes('chaat') || n.includes('puri') || n.includes('pakora'))
    return 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?auto=format&fit=crop&w=320&q=80';
  if (n.includes('gulab') || n.includes('cake') || n.includes('brownie') || n.includes('ice cream') || n.includes('sweet') || n.includes('dessert') || n.includes('halwa'))
    return 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=320&q=80';
  if (n.includes('chai') || n.includes('tea') || n.includes('coffee') || n.includes('lassi') || n.includes('shake') || n.includes('juice'))
    return 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=320&q=80';
  if (n.includes('rice') || n.includes('khichdi'))
    return 'https://images.unsplash.com/photo-1516714435131-44d6b64dc6a2?auto=format&fit=crop&w=320&q=80';
  return 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=320&q=80';
}

export function extractDishesFromTools(
  tools?: Array<{ tool: string; result?: unknown; is_error?: boolean }>
): ExtractedDish[] {
  if (!tools || tools.length === 0) return [];
  const found: ExtractedDish[] = [];
  const seen = new Set<string>();

  function pushDish(raw: Record<string, unknown>, fallbackRest?: string) {
    const name = typeof raw.name === 'string' ? raw.name : typeof raw.dish_name === 'string' ? raw.dish_name : '';
    const price = Number(raw.price);
    if (!name || Number.isNaN(price) || price <= 0) return;
    const id = String(raw.id ?? raw.dish_id ?? name);
    if (seen.has(id)) return;
    seen.add(id);
    found.push({
      id,
      name,
      price,
      restaurantName:
        typeof raw.restaurant_name === 'string' ? raw.restaurant_name : fallbackRest,
      vegType: typeof raw.veg_type === 'string' ? raw.veg_type : undefined,
      spiceLevel: typeof raw.spice_level === 'number' ? raw.spice_level : undefined,
      jainFriendly: Boolean(raw.jain_friendly),
      allergens: Array.isArray(raw.allergens) ? (raw.allergens as string[]) : undefined,
    });
  }

  for (const t of tools) {
    if (t.is_error || !t.result) continue;
    if (t.tool !== 'get_menu' && t.tool !== 'search_restaurants') continue;

    let data: unknown = t.result;
    // Unwrap MCP content array if present
    if (
      typeof data === 'object' &&
      data !== null &&
      Array.isArray((data as { content?: unknown[] }).content)
    ) {
      const firstText = (data as { content: Array<{ text?: string }> }).content[0]?.text;
      if (typeof firstText === 'string') {
        try {
          data = JSON.parse(firstText);
        } catch {
          // keep as is
        }
      }
    }

    if (typeof data !== 'object' || data === null) continue;
    const obj = data as Record<string, unknown>;
    const restName =
      typeof obj.restaurant === 'object' && obj.restaurant !== null
        ? String((obj.restaurant as Record<string, unknown>).name ?? '')
        : typeof obj.restaurant_name === 'string'
          ? obj.restaurant_name
          : undefined;

    const directArrays = [obj.dishes, obj.menu, obj.items, obj.matching_dishes];
    for (const arr of directArrays) {
      if (Array.isArray(arr)) {
        for (const item of arr) {
          if (item && typeof item === 'object') {
            pushDish(item as Record<string, unknown>, restName);
          }
        }
      }
    }

    if (Array.isArray(obj.restaurants)) {
      for (const r of obj.restaurants) {
        if (!r || typeof r !== 'object') continue;
        const rObj = r as Record<string, unknown>;
        const rName = typeof rObj.name === 'string' ? rObj.name : undefined;
        const subArrays = [rObj.matching_dishes, rObj.dishes, rObj.sample_dishes, rObj.menu];
        for (const sub of subArrays) {
          if (Array.isArray(sub)) {
            for (const d of sub) {
              if (d && typeof d === 'object') {
                pushDish(d as Record<string, unknown>, rName);
              }
            }
          }
        }
      }
    }
  }

  return found.slice(0, 6);
}

export function InteractiveDishCards({
  dishes,
  disabled,
  onOrderSelected,
}: {
  dishes: ExtractedDish[];
  disabled?: boolean;
  onOrderSelected: (selected: ExtractedDish[]) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [failedImgs, setFailedImgs] = useState<Record<string, boolean>>({});

  if (dishes.length === 0) return null;

  function toggleDish(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const selectedDishes = dishes.filter((d) => selectedIds.includes(d.id));
  const selectedTotal = selectedDishes.reduce((sum, d) => sum + d.price, 0);

  return (
    <div className="mt-3 w-full max-w-[92%] space-y-2.5 animate-msg-in">
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-300/90">
          Tap any dish to select & order
        </span>
        {selectedDishes.length > 0 && (
          <span className="text-[11px] text-emerald-400 font-medium">
            {selectedDishes.length} selected
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {dishes.map((dish) => {
          const isSelected = selectedIds.includes(dish.id);
          const isVeg = dish.vegType === 'veg' || dish.vegType === 'jain';
          return (
            <button
              key={dish.id}
              type="button"
              onClick={() => toggleDish(dish.id)}
              className={`group text-left rounded-2xl p-3 border transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 ${
                isSelected
                  ? 'bg-orange-500/15 border-orange-500 shadow-[0_0_22px_rgba(249,115,22,0.28)] scale-[1.01]'
                  : 'bg-[#121722]/95 border-slate-800 hover:border-orange-500/50 hover:bg-[#171E2E]'
              }`}
            >
              {/* LEFT SIDE: Dish Name & Details */}
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-sm border shrink-0 flex items-center justify-center ${
                      isVeg ? 'border-emerald-400' : 'border-red-400'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isVeg ? 'bg-emerald-400' : 'bg-red-400'
                      }`}
                    />
                  </span>
                  <span className="text-sm font-semibold text-white truncate group-hover:text-orange-200 transition">
                    {dish.name}
                  </span>
                </div>

                {dish.restaurantName && (
                  <div className="text-[11px] text-slate-400 truncate">{dish.restaurantName}</div>
                )}

                <div className="flex items-center flex-wrap gap-2 pt-0.5">
                  <span className="text-xs font-bold text-orange-400">₹{dish.price}</span>
                  {dish.spiceLevel && dish.spiceLevel >= 3 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-orange-500/15 text-orange-300 flex items-center gap-0.5">
                      <Flame className="w-2.5 h-2.5" /> Spicy
                    </span>
                  )}
                  {dish.jainFriendly && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300">
                      Jain
                    </span>
                  )}
                </div>
              </div>

              {/* RIGHT SIDE: Dish Photo + Selected Check */}
              <div className="relative w-20 h-20 rounded-xl overflow-hidden shrink-0 border border-white/10 bg-[#1B2233]">
                {failedImgs[dish.id] ? (
                  <div className="w-full h-full bg-gradient-to-br from-orange-500/30 to-amber-500/10 flex items-center justify-center text-2xl">
                    🍲
                  </div>
                ) : (
                  <img
                    src={getDishPhotoUrl(dish.name)}
                    alt={dish.name}
                    loading="lazy"
                    onError={() => setFailedImgs((prev) => ({ ...prev, [dish.id]: true }))}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                  />
                )}

                {isSelected && (
                  <div className="absolute inset-0 bg-orange-500/30 flex items-center justify-center backdrop-blur-[1px]">
                    <div className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center shadow-lg">
                      <Check className="w-4 h-4 stroke-[3]" />
                    </div>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* ORDER BUTTON APPEARS WHEN AT LEAST 1 DISH IS SELECTED */}
      {selectedDishes.length > 0 && (
        <div className="pt-1 flex items-center justify-end animate-msg-in">
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onOrderSelected(selectedDishes);
              setSelectedIds([]);
            }}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 via-amber-500 to-orange-500 hover:from-orange-400 hover:to-amber-400 text-white font-bold text-xs flex items-center gap-2 shadow-[0_6px_24px_rgba(249,115,22,0.45)] transition cursor-pointer disabled:opacity-50 chip-glow"
          >
            <ShoppingBag className="w-4 h-4" />
            Order {selectedDishes.length === 1 ? selectedDishes[0].name : `${selectedDishes.length} Dishes`} • ₹{selectedTotal}
          </button>
        </div>
      )}
    </div>
  );
}
/* =========================================================
   9. SMART CONTEXT-AWARE HINTS ABOVE INPUT BOX
   ========================================================= */
   export interface QuickHint {
    label: string;
    prompt: string;
    primary?: boolean;
  }
  
  export function extractQuickHints(
    messages: Array<{
      role: string;
      content: string;
      tools?: Array<{ tool: string; result?: unknown; is_error?: boolean }>;
    }>,
    cartEmpty: boolean
  ): QuickHint[] {
    const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
  
    if (!lastAssistant) {
      return [
        { label: '🍽️ Top Restaurants', prompt: 'Show me top-rated open restaurants near me' },
        { label: '🌶️ Spicy < ₹300', prompt: 'Show me spicy dishes under ₹300' },
        { label: '🍛 Popular Biryani', prompt: 'Suggest a popular biryani near me' },
        { label: '⚡ Under 30 mins', prompt: 'What delivers fastest in under 30 minutes?' },
      ];
    }
  
    const tools = lastAssistant.tools || [];
    const text = lastAssistant.content || '';
    const hasTool = (name: string) => tools.some((t) => t.tool === name && !t.is_error);
  
    // 1. Order just placed -> Track / Cancel / New order
    if (hasTool('place_order')) {
      return [
        { label: '🛵 Track my order', prompt: 'Track my latest order status', primary: true },
        { label: '❌ Cancel order', prompt: 'Cancel my latest order' },
        { label: '🍽️ Order something else', prompt: 'Show me top-rated open restaurants near me' },
      ];
    }
  
    // 2. Order preview shown OR Genie asking to confirm order -> "Order it!" + edits
    const askingToConfirm =
      hasTool('preview_order') ||
      /confirm|place (the |your )?order|proceed|shall i (order|place)|ready to order|reply.*yes|confirmation/i.test(text);
  
    if (askingToConfirm && !cartEmpty) {
      return [
        { label: '✅ Yes, order it!', prompt: 'Yes, please place the order now', primary: true },
        { label: '➕ Make it two', prompt: 'Make the quantity two instead' },
        { label: '🌶️ Something less spicy', prompt: 'Swap this for something less spicy' },
        { label: '🗑️ Clear cart', prompt: 'Cancel and clear my cart' },
      ];
    }
  
    // 3. Dish added to cart -> Preview & Order / Edit
    if (hasTool('add_to_cart') && !cartEmpty) {
      return [
        { label: '✅ Order it (Preview)', prompt: 'Preview my order so I can confirm and place it', primary: true },
        { label: '➕ Make it two', prompt: 'Make it two' },
        { label: '🥤 Add drink / dessert', prompt: 'Suggest a drink or dessert from this restaurant' },
        { label: '🌶️ Swap for less spicy', prompt: 'Swap this for something less spicy' },
      ];
    }
  
    // 4. Restaurants returned -> Show clickable Restaurant Name hints!
    if (hasTool('search_restaurants') && !hasTool('get_menu')) {
      const restNames: string[] = [];
      for (const t of tools) {
        if (t.tool !== 'search_restaurants' || t.is_error || !t.result) continue;
        let data: unknown = t.result;
        if (
          typeof data === 'object' &&
          data !== null &&
          Array.isArray((data as { content?: unknown[] }).content)
        ) {
          const firstText = (data as { content: Array<{ text?: string }> }).content[0]?.text;
          if (typeof firstText === 'string') {
            try {
              data = JSON.parse(firstText);
            } catch {
              // ignore
            }
          }
        }
        if (typeof data === 'object' && data !== null) {
          const list = (data as { restaurants?: unknown[] }).restaurants;
          if (Array.isArray(list)) {
            for (const r of list) {
              if (r && typeof r === 'object' && typeof (r as { name?: unknown }).name === 'string') {
                const name = (r as { name: string }).name;
                if (!restNames.includes(name)) restNames.push(name);
              }
            }
          }
        }
      }
  
      if (restNames.length > 0) {
        const restHints: QuickHint[] = restNames.slice(0, 4).map((name) => ({
          label: `🍽️ ${name}`,
          prompt: `Show me the menu for ${name}`,
        }));
        restHints.push({ label: '⚡ Fastest one?', prompt: 'Which of these delivers the fastest?' });
        return restHints;
      }
    }
  
    // 5. Menu shown -> Helpful follow-ups
    if (hasTool('get_menu')) {
      return [
        ...(cartEmpty
          ? []
          : [{ label: '✅ Order it (Preview)', prompt: 'Preview my order so I can confirm and place it', primary: true }]),
        { label: '🌶️ Best spicy dish', prompt: 'Which is the best spicy dish on this menu?' },
        { label: '💰 Budget pick', prompt: 'Which is the best budget-friendly dish here?' },
        { label: '🍽️ Other restaurants', prompt: 'Show me other open restaurants nearby' },
      ];
    }
  
    // 6. Default fallback
    if (!cartEmpty) {
      return [
        { label: '✅ Order it (Preview)', prompt: 'Preview my order so I can confirm and place it', primary: true },
        { label: '👀 View my cart', prompt: 'Show me what is in my cart' },
        { label: '➕ Make it two', prompt: 'Make it two' },
      ];
    }
  
    return [
      { label: '🍽️ Top Restaurants', prompt: 'Show me top-rated open restaurants near me' },
      { label: '🌶️ Spicy < ₹300', prompt: 'Show me spicy dishes under ₹300' },
      { label: '🍛 Popular Biryani', prompt: 'Suggest a popular biryani near me' },
    ];
  }
  
  export function SmartInputHints({
    hints,
    disabled,
    onSelect,
  }: {
    hints: QuickHint[];
    disabled?: boolean;
    onSelect: (prompt: string) => void;
  }) {
    if (hints.length === 0) return null;
  
    return (
      <div className="max-w-3xl mx-auto mb-2.5 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 shrink-0 flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-orange-400" />
          Hints:
        </span>
        {hints.map((h) => (
          <button
            key={h.label}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(h.prompt)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-200 cursor-pointer disabled:opacity-40 animate-msg-in ${
              h.primary
                ? 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 border-orange-400 text-white font-semibold shadow-[0_0_16px_rgba(249,115,22,0.45)]'
                : 'bg-[#161C29]/90 hover:bg-[#1E2638] border-slate-700/90 hover:border-orange-500/60 text-slate-200 hover:text-white'
            }`}
          >
            {h.label}
          </button>
        ))}
      </div>
    );
  }