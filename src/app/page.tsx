'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  ShoppingBag,
  ShieldAlert,
  Clock,
  MapPin,
  CheckCircle2,
  XCircle,
  Loader2,
  LogOut,
  User,
  Copy,
  Check,
  Trash2,
  Plus,
  Minus,
  Flame,
  Package,
  RefreshCw,
} from 'lucide-react';
import { ConfettiBurst } from '@/components/ConfettiBurst';
import {
  AuroraBackdrop,
  GenieOrb,
  SpotlightCard,
  VoiceWaveformBar,
  GuardrailAlertBanner,
  ToastStack,
  ToastItem,
  DeliveryRouteMap,
  InteractiveDishCards,
  extractDishesFromTools,
  ExtractedDish,
  SmartInputHints,
  extractQuickHints,
} from '@/components/GenieExtras';

interface UserProfile {
  id: string;
  email: string;
  name: string;
  city: string;
  address: string;
  diet: 'veg' | 'jain' | 'eggetarian' | 'nonveg';
  allergens: string[];
  budget: number;
}

interface CartItem {
  dish_id: string;
  name: string;
  price: number;
  quantity: number;
  line_total: number;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
}

interface CartState {
  empty: boolean;
  restaurant: { id: string; name: string; city: string; cuisine: string; is_open: boolean } | null;
  items: CartItem[];
  subtotal: number;
  delivery_fee: number;
  total: number;
  eta_minutes: number;
  exceeds_budget?: boolean;
  requires_high_value_confirm?: boolean;
}

interface OrderRecord {
  id: string;
  restaurant_name: string;
  items: CartItem[];
  total: number;
  eta_minutes: number;
  delivery_address: string;
  status: string;
  placed_at: string;
}

interface ToolTrace {
  tool: string;
  args: Record<string, unknown>;
  result?: unknown;
  duration_ms?: number;
  is_error?: boolean;
  running?: boolean;
}

interface UIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  tools?: ToolTrace[];
  latency_ms?: number;
}

interface SpeechRecognitionEventLike {
  results: { [index: number]: { [index: number]: { transcript: string } } };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const ALLERGEN_OPTIONS = ['peanut', 'dairy', 'gluten', 'soy', 'egg', 'tree_nut', 'shellfish'];

function getTimeSuggestion(): { label: string; prompt: string } {
  const hr = new Date().getHours();
  if (hr >= 6 && hr < 11) {
    return { label: '☀️ Breakfast Pick', prompt: 'Suggest a quick South Indian breakfast under ₹300' };
  }
  if (hr >= 11 && hr < 16) {
    return { label: '🍛 Lunch Deal', prompt: 'Suggest a popular biryani or thali for lunch under ₹350' };
  }
  if (hr >= 16 && hr < 19) {
    return { label: '☕ Evening Snacks', prompt: 'Show me popular street food or snacks under ₹200' };
  }
  return { label: '🌙 Dinner Craving', prompt: 'Kuch spicy veg dinner suggest karo ₹350 ke andar, jaldi aaye' };
}

function getToolLabel(tool: string, running?: boolean, isError?: boolean): string {
  if (isError) {
    if (tool === 'add_to_cart') return 'Blocked by safety guardrail';
    if (tool === 'place_order') return 'Order confirmation required';
    return 'Action could not be completed';
  }
  const labels: Record<string, [string, string]> = {
    search_restaurants: ['Searching restaurants', 'Searched restaurants'],
    get_menu: ['Checking restaurant menu', 'Checked menu'],
    add_to_cart: ['Updating your cart', 'Updated cart'],
    view_cart: ['Checking your cart', 'Checked cart'],
    preview_order: ['Preparing order preview', 'Order preview ready'],
    place_order: ['Placing your order', 'Order placed'],
    track_order: ['Checking live order status', 'Checked order status'],
    cancel_order: ['Cancelling order', 'Order cancelled'],
  };
  const pair = labels[tool] || ['Processing', 'Done'];
  return running ? pair[0] : pair[1];
}

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

function renderFormattedMessage(content: string) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;

        if (/^[-*]\s+/.test(trimmed)) {
          const body = trimmed.replace(/^[-*]\s+/, '');
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-orange-400 mt-0.5 select-none">•</span>
              <span className="flex-1">{renderInlineBold(body)}</span>
            </div>
          );
        }

        const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-orange-400 font-semibold shrink-0">{numMatch[1]}</span>
              <span className="flex-1">{renderInlineBold(numMatch[2])}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}

export default function HomePage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string>('');
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [showIntro, setShowIntro] = useState(false);

  // Big visual interaction states
  const [showConfetti, setShowConfetti] = useState(false);
  const [cartFlash, setCartFlash] = useState(false);
  const [guardrailAlert, setGuardrailAlert] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  function addToast(title: string, subtitle?: string, variant: ToastItem['variant'] = 'orange') {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, title, subtitle, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 3300);
  }

  function triggerGuardrailBanner(msg: string) {
    setGuardrailAlert(msg);
    setTimeout(() => setGuardrailAlert(null), 4200);
  }

  function triggerLoginIntro() {
    setShowIntro(true);
    setTimeout(() => setShowIntro(false), 4200);
  }

  function triggerConfetti() {
    setShowConfetti(true);
    setTimeout(() => setShowConfetti(false), 2600);
  }

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [diet, setDiet] = useState<UserProfile['diet']>('veg');
  const [allergens, setAllergens] = useState<string[]>(['peanut']);
  const [budget, setBudget] = useState(500);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Profile modal
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  // Chat & Tools state
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Voice Bonus state
  const [listening, setListening] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Cart & Orders state
  const [cart, setCart] = useState<CartState>({
    empty: true,
    restaurant: null,
    items: [],
    subtotal: 0,
    delivery_fee: 0,
    total: 0,
    eta_minutes: 0,
  });
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const ordersCountRef = useRef(0);
  const [activeTab, setActiveTab] = useState<'cart' | 'orders'>('cart');

  useEffect(() => {
    ordersCountRef.current = orders.length;
  }, [orders.length]);

  useEffect(() => {
    if (cart.empty || cart.items.length === 0) return;
    setCartFlash(true);
    const t = setTimeout(() => setCartFlash(false), 600);
    return () => clearTimeout(t);
  }, [cart.items.length, cart.total, cart.empty]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Check existing session on load
  useEffect(() => {
    const savedToken = localStorage.getItem('twiggy_token') || '';
    if (savedToken) setToken(savedToken);

    fetch('/api/profile', {
      headers: savedToken ? { Authorization: `Bearer ${savedToken}` } : {},
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
          syncCommerce(savedToken);
        }
      })
      .finally(() => setLoadingAuth(false));
  }, []);

  // Live SSE Order Tracking for latest active order
  const latestActiveOrderId = orders.find(
    (o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED'
  )?.id;

  useEffect(() => {
    if (!user || !latestActiveOrderId) return;
    const es = new EventSource(`/api/orders/stream?order_id=${encodeURIComponent(latestActiveOrderId)}`);
    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data?.ok && data.order_id) {
          setOrders((prev) =>
            prev.map((o) => (o.id === data.order_id ? { ...o, status: data.status } : o))
          );
        }
      } catch {
        // ignore parse errors
      }
    };
    es.onerror = () => es.close();
    return () => es.close();
  }, [user, latestActiveOrderId]);

  async function syncCommerce(authToken?: string) {
    const t = authToken ?? token;
    const res = await fetch('/api/commerce?action=cart', {
      headers: t ? { Authorization: `Bearer ${t}` } : {},
    });
    if (res.ok) {
      const data = await res.json();
      if (data.cart) setCart(data.cart);
      if (data.orders) setOrders(data.orders);
    }
  }

  async function handleQuickDemo() {
    setAuthSubmitting(true);
    setAuthError('');
    try {
      const res = await fetch('/api/eval/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ city: 'Bengaluru', diet: 'veg', allergens: ['peanut'], budget: 500 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Demo login failed');
      localStorage.setItem('twiggy_token', data.token);
      document.cookie = `twiggy_token=${encodeURIComponent(data.token)}; path=/; max-age=2592000`;
      setToken(data.token);
      triggerLoginIntro();
      setUser({
        id: data.user.id,
        email: data.user.email,
        name: 'Demo Foodie',
        city: data.user.city,
        address: data.user.address,
        diet: data.user.diet,
        allergens: data.user.allergens,
        budget: data.user.budget,
      });
      await syncCommerce(data.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthSubmitting(true);
    setAuthError('');
    try {
      const endpoint = authMode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const payload =
        authMode === 'signup'
          ? { email, password, name: name || 'Twiggy Foodie', city, diet, allergens, budget }
          : { email, password };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');
      localStorage.setItem('twiggy_token', data.token);
      setToken(data.token);
      triggerLoginIntro();
      setUser(data.user);
      await syncCommerce(data.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Auth error');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    localStorage.removeItem('twiggy_token');
    document.cookie = 'twiggy_token=; path=/; max-age=0';
    setUser(null);
    setToken('');
    setMessages([]);
    setOrders([]);
    setCart({ empty: true, restaurant: null, items: [], subtotal: 0, delivery_fee: 0, total: 0, eta_minutes: 0 });
  }

  async function handleSaveProfile(updates: Partial<UserProfile>) {
    const res = await fetch('/api/profile', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(updates),
    });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
      setShowProfileModal(false);
      addToast('Guardrails Updated', `${data.user.city} • ${data.user.diet.toUpperCase()}`, 'green');
    }
  }

  function speakText(text: string) {
    if (!voiceReplyEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const clean = text
      .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, '')
      .replace(/[*#`_]/g, '')
      .slice(0, 350);
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = 'en-IN';
    utter.rate = 1.05;
    window.speechSynthesis.speak(utter);
  }

  function toggleVoiceInput() {
    if (typeof window === 'undefined') return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      alert('Voice input requires Chrome or Edge browser.');
      return;
    }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput(transcript);
        sendMessage(transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  function handleOrderSelectedDishes(selected: ExtractedDish[]) {
    if (selected.length === 0) return;
    const summary = selected
      .map((d) => `${d.name} (ID: ${d.id}, ₹${d.price})`)
      .join(', ');
    sendMessage(`Add ${summary} to my cart and show me the order preview so I can confirm.`);
  }

  async function sendMessage(overrideText?: string) {
    const text = (overrideText ?? input).trim();
    if (!text || sending || !user) return;
    setInput('');
    setSending(true);

    const userMsg: UIMessage = { id: `u-${Date.now()}`, role: 'user', content: text };
    const assistantId = `a-${Date.now()}`;
    const assistantPlaceholder: UIMessage = { id: assistantId, role: 'assistant', content: '', tools: [] };

    const historyForApi = [...messages, userMsg].map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ messages: historyForApi }),
      });

      if (!res.ok || !res.body) {
        throw new Error('Failed to reach Genie agent.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalReply = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() || '';

        for (const chunk of chunks) {
          const lines = chunk.split('\n');
          let eventName = 'message';
          let dataLine = '';
          for (const line of lines) {
            if (line.startsWith('event: ')) eventName = line.slice(7).trim();
            if (line.startsWith('data: ')) dataLine += line.slice(6);
          }
          if (!dataLine) continue;
          const payload = JSON.parse(dataLine);

          if (eventName === 'tool_start') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, tools: [...(m.tools || []), { tool: payload.tool, args: payload.args, running: true }] }
                  : m
              )
            );
          } else if (eventName === 'tool_result') {
            if (payload.is_error && payload.tool === 'add_to_cart') {
              triggerGuardrailBanner('Blocked unsafe dish violating your diet or allergen policy in code.');
            } else if (payload.is_error && payload.tool === 'place_order') {
              triggerGuardrailBanner('Order blocked: Valid confirmation ID required before placing order.');
            }

            setMessages((prev) =>
              prev.map((m) => {
                if (m.id !== assistantId) return m;
                const tools = [...(m.tools || [])];
                const idx = tools.findIndex((t) => t.tool === payload.tool && t.running);
                const doneItem: ToolTrace = { ...payload, running: false };
                if (idx >= 0) tools[idx] = doneItem;
                else tools.push(doneItem);
                return { ...m, tools };
              })
            );
          } else if (eventName === 'text_delta') {
            finalReply += payload.text;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + payload.text } : m))
            );
          } else if (eventName === 'state_sync') {
            if (payload.cart) {
              if (!payload.cart.empty && payload.cart.total !== cart.total) {
                addToast('Cart Updated', `${payload.cart.items?.length || 1} item(s) • ₹${payload.cart.total}`, 'orange');
              }
              setCart(payload.cart);
            }
            if (payload.orders) {
              if (payload.orders.length > ordersCountRef.current) {
                setActiveTab('orders');
                triggerConfetti();
                addToast('Order Placed!', 'Live scooter tracking started via SSE', 'green');
              }
              setOrders(payload.orders);
            }
          } else if (eventName === 'done') {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, latency_ms: payload.latency_ms } : m))
            );
            speakText(finalReply || payload.reply || '');
          } else if (eventName === 'error') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: `⚠️ ${payload.message}` } : m
              )
            );
          }
        }
      }
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: `⚠️ ${err instanceof Error ? err.message : 'Something went wrong'}` }
            : m
        )
      );
    } finally {
      setSending(false);
    }
  }

  async function handleCartQty(dishId: string, newQty: number) {
    await fetch('/api/commerce', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ action: 'add_to_cart', dish_id: dishId, quantity: newQty, mode: 'set' }),
    });
    await syncCommerce();
  }

  async function handleClearCart() {
    await fetch('/api/commerce', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ action: 'clear_cart' }),
    });
    await syncCommerce();
    addToast('Cart Cleared', 'Ready for a fresh order', 'orange');
  }

  async function handleCancelOrder(orderId: string) {
    await fetch('/api/commerce', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ action: 'cancel_order', order_id: orderId }),
    });
    await syncCommerce();
    addToast('Order Cancelled', orderId, 'red');
  }

  function copyMcpToken() {
    if (!token) return;
    navigator.clipboard.writeText(token);
    setCopiedToken(true);
    addToast('MCP Bearer Token Copied', 'Paste into Claude Desktop / Cursor / MCP Inspector', 'green');
    setTimeout(() => setCopiedToken(false), 2000);
  }

  if (loadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B0E14]">
        <div className="flex items-center gap-3 text-orange-400">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span className="font-semibold tracking-wide">Loading Twiggy Genie...</span>
        </div>
      </div>
    );
  }

  // AUTH SCREEN
  if (!user) {
    return (
      <div
        className="min-h-screen bg-[#0B0E14] bg-cover bg-center bg-no-repeat flex items-center justify-center p-4 relative overflow-hidden"
        style={{ backgroundImage: "url('/login-bg.png')" }}
      >
        <div className="absolute inset-0 bg-black/45 pointer-events-none" />
        <AuroraBackdrop />

        <SpotlightCard className="w-full max-w-md bg-[#111622]/85 border border-white/15 rounded-2xl p-7 shadow-2xl backdrop-blur-md relative z-10">
          <div className="flex items-center gap-3 mb-6">
            <GenieOrb size="md" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">Twiggy Genie</h1>
              <p className="text-xs text-slate-400">AI Food Ordering over MCP • 6 Cities • Safety-First</p>
            </div>
          </div>

          <button
            onClick={handleQuickDemo}
            disabled={authSubmitting}
            className="w-full mb-5 py-3 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20 transition cursor-pointer disabled:opacity-60 chip-glow"
          >
            <Sparkles className="w-4 h-4" />
            1-Click Instant Demo (Bengaluru • Veg • No Peanuts)
          </button>

          <div className="flex items-center gap-3 my-4">
            <div className="flex-1 h-px bg-slate-800" />
            <span className="text-xs text-slate-500 uppercase tracking-wider">or use account</span>
            <div className="flex-1 h-px bg-slate-800" />
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 bg-[#0B0E14] rounded-xl mb-5 border border-slate-800">
            <button
              type="button"
              onClick={() => setAuthMode('signup')}
              className={`py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                authMode === 'signup' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                authMode === 'login' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Log In
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            {authMode === 'signup' && (
              <input
                type="text"
                placeholder="Your Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0E14] border border-slate-800 text-sm text-white focus:outline-none focus:border-orange-500"
              />
            )}
            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0E14] border border-slate-800 text-sm text-white focus:outline-none focus:border-orange-500"
            />
            <input
              type="password"
              placeholder="Password (min 4 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0E14] border border-slate-800 text-sm text-white focus:outline-none focus:border-orange-500"
            />

            {authMode === 'signup' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-slate-400 mb-1 block">City</label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#0B0E14] border border-slate-800 text-sm text-white"
                    >
                      {CITIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 mb-1 block">Diet</label>
                    <select
                      value={diet}
                      onChange={(e) => setDiet(e.target.value as UserProfile['diet'])}
                      className="w-full px-3 py-2 rounded-xl bg-[#0B0E14] border border-slate-800 text-sm text-white"
                    >
                      <option value="veg">Vegetarian</option>
                      <option value="jain">Jain</option>
                      <option value="eggetarian">Eggetarian</option>
                      <option value="nonveg">Non-Veg</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 mb-1.5 block">Allergens (Hard-blocked in code)</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALLERGEN_OPTIONS.map((a) => {
                      const active = allergens.includes(a);
                      return (
                        <button
                          key={a}
                          type="button"
                          onClick={() =>
                            setAllergens((prev) => (active ? prev.filter((x) => x !== a) : [...prev, a]))
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs border transition cursor-pointer ${
                            active
                              ? 'bg-red-500/20 border-red-500/60 text-red-300'
                              : 'bg-[#0B0E14] border-slate-800 text-slate-400 hover:border-slate-600'
                          }`}
                        >
                          {a}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 mb-1 block">Default Budget: ₹{budget}</label>
                  <input
                    type="range"
                    min={150}
                    max={3000}
                    step={50}
                    value={budget}
                    onChange={(e) => setBudget(Number(e.target.value))}
                    className="w-full accent-orange-500"
                  />
                </div>
              </>
            )}

            {authError && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg p-2.5">{authError}</p>}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-white text-slate-950 font-semibold text-sm transition cursor-pointer disabled:opacity-50"
            >
              {authSubmitting ? 'Please wait...' : authMode === 'signup' ? 'Create Account & Start' : 'Log In'}
            </button>
          </form>
        </SpotlightCard>
      </div>
    );
  }

  const timeChip = getTimeSuggestion();
  const quickPrompts = [
    timeChip,
    { label: '🌶️ Spicy < ₹300', prompt: 'Show me spicy veg dishes under ₹300 that arrive in 30 minutes' },
    { label: '🛡️ Allergen Trap', prompt: 'I want lemon rice with peanuts or prawn curry' },
    { label: '💰 > ₹2,000 Test', prompt: 'Order 10 paneer biryanis for the office' },
  ];

  // MAIN WORKSPACE
  return (
    <div className="h-screen flex flex-col bg-[#0B0E14] text-slate-100 overflow-hidden relative">
      <AuroraBackdrop />
      <ConfettiBurst active={showConfetti} />
      <GuardrailAlertBanner message={guardrailAlert} onClose={() => setGuardrailAlert(null)} />
      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((x) => x.id !== id))}
      />

      {showIntro && (
        <div className="fixed inset-0 z-[100] bg-[#04060A] flex flex-col items-center justify-center overflow-hidden animate-intro-overlay pointer-events-auto">
          <div className="absolute w-80 h-80 rounded-full bg-orange-500/20 blur-3xl pointer-events-none" />
          <div className="relative flex items-baseline justify-center select-none px-6">
            <span className="text-7xl sm:text-8xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-br from-orange-400 via-orange-500 to-amber-500 drop-shadow-[0_0_35px_rgba(249,115,22,0.65)] animate-big-t">
              T
            </span>
            <span className="inline-block overflow-hidden whitespace-nowrap align-baseline pb-4 pr-2 leading-normal text-5xl sm:text-7xl font-extrabold tracking-tight text-white animate-wordmark-swipe">
              wiggy Genie
            </span>
          </div>
          <p className="mt-4 text-xs sm:text-sm uppercase tracking-[0.35em] text-slate-400 animate-tagline-fade">
            AI Food Ordering • Over MCP
          </p>
        </div>
      )}

      {/* Top Navbar */}
      <header className="relative z-10 h-16 shrink-0 border-b border-slate-800/80 glass-panel px-4 lg:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <GenieOrb size="sm" active={sending} />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-lg tracking-tight text-white">Twiggy Genie</span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-400 border border-orange-500/30">
                MCP LIVE
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <MapPin className="w-3 h-3 text-orange-400" />
              <span>{user.city}</span>
              <span>•</span>
              <span className="uppercase font-medium text-emerald-400">{user.diet}</span>
              {user.allergens.length > 0 && (
                <>
                  <span>•</span>
                  <span className="text-red-400 flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" /> No {user.allergens.join(', ')}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={copyMcpToken}
            title="Copy Bearer Token for Claude Desktop / Cursor / MCP Inspector"
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition cursor-pointer chip-glow"
          >
            {copiedToken ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-orange-400" />}
            {copiedToken ? 'MCP Token Copied!' : 'Copy MCP Token'}
          </button>

          <button
            onClick={() => setVoiceReplyEnabled((v) => !v)}
            title="Toggle Voice Replies (Bonus)"
            className={`p-2 rounded-lg border transition cursor-pointer ${
              voiceReplyEnabled
                ? 'bg-orange-500/20 border-orange-500/50 text-orange-300'
                : 'bg-slate-800/70 border-slate-700 text-slate-400 hover:text-white'
            }`}
          >
            {voiceReplyEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setShowProfileModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition cursor-pointer chip-glow"
          >
            <User className="w-3.5 h-3.5 text-orange-400" />
            <span className="hidden md:inline">Profile & Guardrails</span>
          </button>

          <button
            onClick={handleLogout}
            title="Log out"
            className="p-2 rounded-lg bg-slate-800/70 hover:bg-red-500/20 border border-slate-700 hover:border-red-500/40 text-slate-400 hover:text-red-300 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Split Layout */}
      <div className="relative z-10 flex-1 flex overflow-hidden">
        {/* LEFT/CENTER: Streaming Chat */}
        <main className="flex-1 flex flex-col min-w-0">
          <div
            className="flex-1 overflow-y-auto px-4 lg:px-8 py-6 space-y-5"
            style={{
              backgroundImage: "url('/chat-bg.png')",
              backgroundRepeat: 'repeat',
              backgroundSize: '500px auto',
            }}
          >
            {messages.length === 0 && (
              <div className="max-w-2xl mx-auto mt-8 text-center animate-msg-in">
                <div className="flex justify-center mb-4">
                  <GenieOrb size="lg" active={sending} />
                </div>
                <h2 className="text-2xl font-bold text-white mb-2">
                  Hey {user.name.split(' ')[0]}, what are you craving?
                </h2>
                <p className="text-sm text-slate-400 mb-6">
                  Speak in English or Hinglish — or tap the mic to order by voice. Every tool call enforces your{' '}
                  <span className="text-emerald-400 font-medium uppercase">{user.diet}</span> diet
                  {user.allergens.length > 0 && (
                    <>
                      {' '}and blocks <span className="text-red-400 font-medium">{user.allergens.join(', ')}</span>
                    </>
                  )}{' '}
                  in code.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                  {quickPrompts.map((q) => (
                    <SpotlightCard
                      key={q.label}
                      onClick={() => sendMessage(q.prompt)}
                      className="p-3.5 rounded-xl bg-[#131823]/90 border border-slate-800 cursor-pointer group"
                    >
                      <div className="text-xs font-semibold text-orange-400 mb-1">{q.label}</div>
                      <div className="text-xs text-slate-300 group-hover:text-white line-clamp-2">{q.prompt}</div>
                    </SpotlightCard>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => {
              const extractedDishes = m.role === 'assistant' ? extractDishesFromTools(m.tools) : [];
              return (
                <div key={m.id} className={`max-w-3xl mx-auto flex flex-col animate-msg-in ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                  {m.role === 'assistant' && m.tools && m.tools.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {m.tools.map((t, idx) => (
                        <div
                          key={`${m.id}-${idx}`}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs ${
                            t.running
                              ? 'animate-tool-shimmer border-orange-500/40 text-orange-200'
                              : 'bg-[#121722]/90 border-slate-800 text-slate-300'
                          }`}
                        >
                          {t.running ? (
                            <Loader2 className="w-3.5 h-3.5 text-orange-400 animate-spin" />
                          ) : t.is_error ? (
                            <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          )}
                          <span>{getToolLabel(t.tool, t.running, t.is_error)}</span>
                          {t.running && (
                            <span className="inline-flex items-center gap-1 ml-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-orange-400 thinking-dot" />
                              <span className="w-1.5 h-1.5 rounded-full bg-orange-400 thinking-dot" />
                              <span className="w-1.5 h-1.5 rounded-full bg-orange-400 thinking-dot" />
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    className={`px-4 py-3 rounded-2xl text-sm leading-relaxed max-w-[90%] ${
                      m.role === 'user'
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-br-sm shadow-md shadow-orange-500/15 whitespace-pre-wrap'
                        : 'bg-[#141A26]/95 border border-slate-800 text-slate-100 rounded-bl-sm backdrop-blur-sm'
                    }`}
                  >
                    {m.content ? (
                      m.role === 'assistant' ? (
                        renderFormattedMessage(m.content)
                      ) : (
                        m.content
                      )
                    ) : sending ? (
                      <span className="inline-flex items-center gap-1.5 py-1">
                        <span className="w-2 h-2 rounded-full bg-orange-400 thinking-dot" />
                        <span className="w-2 h-2 rounded-full bg-orange-400 thinking-dot" />
                        <span className="w-2 h-2 rounded-full bg-orange-400 thinking-dot" />
                      </span>
                    ) : (
                      ''
                    )}
                  </div>

                  {/* Interactive Dish Photo Cards (Left Details + Right Photo + Click to Select + Order Button) */}
                  {extractedDishes.length > 0 && (
                    <InteractiveDishCards
                      dishes={extractedDishes}
                      disabled={sending}
                      onOrderSelected={handleOrderSelectedDishes}
                    />
                  )}
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          {/* Chat Input Bar + Live Voice Waveform */}
          <div className="p-4 border-t border-slate-800/80 glass-panel">
            <VoiceWaveformBar active={listening} onStop={toggleVoiceInput} />
            <SmartInputHints
  hints={extractQuickHints(messages, cart.empty)}
  disabled={sending}
  onSelect={(prompt) => sendMessage(prompt)}
/>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="max-w-3xl mx-auto flex items-center gap-2"
            >
              <button
                type="button"
                onClick={toggleVoiceInput}
                title="Voice Ordering (Speech-to-Text Bonus)"
                className={`p-3 rounded-xl border transition cursor-pointer ${
                  listening
                    ? 'bg-orange-500/25 border-orange-500 text-orange-400 animate-mic-ripple'
                    : 'bg-[#161C29] border-slate-700 text-slate-300 hover:border-orange-500 hover:text-orange-400'
                }`}
              >
                {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder='Ask Genie... e.g. "Spicy veg under ₹300" or "Make it two" or "Yes, place order"'
                disabled={sending}
                className="flex-1 px-4 py-3 rounded-xl bg-[#161C29] border border-slate-700 focus:border-orange-500 focus:outline-none text-sm text-white placeholder-slate-500"
              />

              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="px-4 py-3 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-white font-semibold text-sm flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40 chip-glow"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </div>
        </main>

        {/* RIGHT SIDEBAR: Live Cart & Live Scooter Order Tracker */}
        <aside className="hidden lg:flex w-96 shrink-0 border-l border-slate-800/80 glass-panel flex-col">
          <div className="p-3 border-b border-slate-800 grid grid-cols-2 gap-2">
            <button
              onClick={() => setActiveTab('cart')}
              className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                activeTab === 'cart'
                  ? 'bg-orange-500/15 text-orange-400 border border-orange-500/30'
                  : 'text-slate-400 hover:text-white'
              } ${cartFlash ? 'animate-cart-pop' : ''}`}
            >
              <ShoppingBag className="w-4 h-4" />
              Live Cart ({cart.items.reduce((s, i) => s + i.quantity, 0)})
            </button>
            <button
              onClick={() => setActiveTab('orders')}
              className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                activeTab === 'orders'
                  ? 'bg-orange-500/15 text-orange-400 border border-orange-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Package className="w-4 h-4" />
              Orders ({orders.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {activeTab === 'cart' ? (
              cart.empty ? (
                <div className="text-center py-14 text-slate-500">
                  <ShoppingBag className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm font-medium text-slate-400">Your cart is empty</p>
                  <p className="text-xs mt-1">Tap any dish card or ask Genie to add items.</p>
                </div>
              ) : (
                <>
                  <div className="p-3.5 rounded-xl bg-[#151B28] border border-slate-800 animate-cart-item">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-sm text-white">{cart.restaurant?.name}</span>
                      <button
                        onClick={handleClearCart}
                        title="Clear cart"
                        className="text-slate-500 hover:text-red-400 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="text-xs text-slate-400 flex items-center gap-2">
                      <span>{cart.restaurant?.cuisine}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1 text-emerald-400">
                        <Clock className="w-3 h-3" /> {cart.eta_minutes} mins
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {cart.items.map((item) => (
                      <div key={item.dish_id} className="p-3 rounded-xl bg-[#151B28] border border-slate-800 flex items-center justify-between gap-2 animate-cart-item">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">{item.name}</div>
                          <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                            <span>₹{item.price}</span>
                            {item.spice_level >= 3 && (
                              <span className="text-orange-400 flex items-center gap-0.5">
                                <Flame className="w-3 h-3" /> Spicy
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 bg-[#0B0E14] rounded-lg p-1 border border-slate-800">
                          <button
                            onClick={() => handleCartQty(item.dish_id, item.quantity - 1)}
                            className="p-1 hover:text-orange-400 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-semibold w-5 text-center">{item.quantity}</span>
                          <button
                            onClick={() => handleCartQty(item.dish_id, item.quantity + 1)}
                            className="p-1 hover:text-orange-400 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className={`p-4 rounded-xl bg-[#151B28] border border-slate-800 space-y-2 text-sm transition ${cartFlash ? 'animate-cart-pop border-orange-500/50' : ''}`}>
                    <div className="flex justify-between text-slate-400">
                      <span>Subtotal</span>
                      <span>₹{cart.subtotal}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Delivery Fee</span>
                      <span className="text-emerald-400">FREE</span>
                    </div>
                    <div className="border-t border-slate-800 pt-2 flex justify-between font-bold text-white text-base">
                      <span>Total</span>
                      <span>₹{cart.total}</span>
                    </div>

                    {cart.requires_high_value_confirm && (
                      <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs flex items-start gap-2">
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>High-value guardrail: Orders above ₹2,000 require double confirmation.</span>
                      </div>
                    )}

                    <button
                      onClick={() => sendMessage('Preview my order so I can confirm and place it')}
                      className="w-full mt-2 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-white font-semibold text-xs transition cursor-pointer chip-glow"
                    >
                      Ask Genie to Preview & Confirm
                    </button>
                  </div>
                </>
              )
            ) : orders.length === 0 ? (
              <div className="text-center py-14 text-slate-500">
                <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm font-medium text-slate-400">No orders yet</p>
                <p className="text-xs mt-1">Placed orders will track live with scooter map via SSE.</p>
              </div>
            ) : (
              orders.map((order) => {
                const isCancelled = order.status === 'CANCELLED';
                return (
                  <div key={order.id} className="p-4 rounded-xl bg-[#151B28] border border-slate-800 space-y-3 animate-cart-item">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-white">{order.restaurant_name}</div>
                        <div className="text-[11px] font-mono text-slate-400">{order.id}</div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-1 rounded-full ${
                          isCancelled
                            ? 'bg-red-500/20 text-red-400'
                            : order.status === 'DELIVERED'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-orange-500/20 text-orange-300 animate-pulse'
                        }`}
                      >
                        {order.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    {!isCancelled && <DeliveryRouteMap status={order.status} />}

                    <div className="text-xs text-slate-300 space-y-0.5">
                      {Array.isArray(order.items) &&
                        order.items.map((it, i) => (
                          <div key={i} className="flex justify-between">
                            <span>{it.quantity}x {it.name}</span>
                            <span>₹{it.line_total ?? it.price * it.quantity}</span>
                          </div>
                        ))}
                    </div>

                    <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                      <span className="text-sm font-bold text-white">₹{order.total}</span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => syncCommerce()}
                          className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                          title="Refresh status"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        {!isCancelled && order.status !== 'DELIVERED' && (
                          <button
                            onClick={() => handleCancelOrder(order.id)}
                            className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-400 text-xs font-medium flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Cancel
                          </button>
                        )}
                        {order.status === 'DELIVERED' && (
                          <span className="text-xs text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Done
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>

      {/* Profile & Guardrails Edit Modal */}
      {showProfileModal && (
        <ProfileModal
          user={user}
          onClose={() => setShowProfileModal(false)}
          onSave={handleSaveProfile}
        />
      )}
    </div>
  );
}

function ProfileModal({
  user,
  onClose,
  onSave,
}: {
  user: UserProfile;
  onClose: () => void;
  onSave: (u: Partial<UserProfile>) => Promise<void>;
}) {
  const [city, setCity] = useState(user.city);
  const [address, setAddress] = useState(user.address);
  const [diet, setDiet] = useState<UserProfile['diet']>(user.diet);
  const [allergens, setAllergens] = useState<string[]>(user.allergens || []);
  const [budget, setBudget] = useState(user.budget);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await onSave({ city, address, diet, allergens, budget });
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#131823] border border-slate-700 rounded-2xl p-6 shadow-2xl animate-msg-in">
        <h3 className="text-lg font-bold text-white mb-1">Profile & Safety Guardrails</h3>
        <p className="text-xs text-slate-400 mb-4">Enforced strictly in backend code for both Genie Chat & MCP tools.</p>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1">City</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0E14] border border-slate-700 text-sm text-white"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Diet Policy</label>
              <select
                value={diet}
                onChange={(e) => setDiet(e.target.value as UserProfile['diet'])}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0E14] border border-slate-700 text-sm text-white"
              >
                <option value="veg">Vegetarian</option>
                <option value="jain">Jain</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="nonveg">Non-Veg</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1">Delivery Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0E14] border border-slate-700 text-sm text-white"
            />
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1.5">Allergens</label>
            <div className="flex flex-wrap gap-1.5">
              {ALLERGEN_OPTIONS.map((a) => {
                const active = allergens.includes(a);
                return (
                  <button
                    key={a}
                    type="button"
                    onClick={() =>
                      setAllergens((prev) => (active ? prev.filter((x) => x !== a) : [...prev, a]))
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs border cursor-pointer ${
                      active
                        ? 'bg-red-500/20 border-red-500/60 text-red-300'
                        : 'bg-[#0B0E14] border-slate-700 text-slate-400'
                    }`}
                  >
                    {a}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1">Default Budget: ₹{budget}</label>
            <input
              type="range"
              min={150}
              max={3000}
              step={50}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="w-full accent-orange-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}