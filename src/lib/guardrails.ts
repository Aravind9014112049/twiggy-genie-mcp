import { UserProfile } from './auth';

export interface DishRecord {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: 'veg' | 'egg' | 'nonveg';
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export interface RestaurantRecord {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

export function calculateTravelMinutes(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const km = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(5, Math.min(30, Math.round(km * 2.2 + 5)));
}

export function checkDietAllowed(diet: UserProfile['diet'], dish: DishRecord): { ok: boolean; reason?: string } {
  const normalized = (diet || 'nonveg').toLowerCase();
  if (normalized === 'jain') {
    if (dish.veg_type !== 'veg' || !dish.jain_friendly) {
      return { ok: false, reason: `BLOCKED_DIET: "${dish.name}" is not Jain-friendly.` };
    }
  } else if (normalized === 'veg') {
    if (dish.veg_type !== 'veg') {
      return { ok: false, reason: `BLOCKED_DIET: "${dish.name}" is ${dish.veg_type}, violates vegetarian diet.` };
    }
  } else if (normalized === 'eggetarian') {
    if (dish.veg_type === 'nonveg') {
      return { ok: false, reason: `BLOCKED_DIET: "${dish.name}" is non-veg, violates eggetarian diet.` };
    }
  }
  return { ok: true };
}

export function checkAllergensSafe(userAllergens: string[], dish: DishRecord): { ok: boolean; conflicts: string[] } {
  const userSet = new Set((userAllergens || []).map((a) => a.toLowerCase().trim()));
  const conflicts = (dish.allergens || []).filter((a) => userSet.has(a.toLowerCase().trim()));
  return { ok: conflicts.length === 0, conflicts };
}

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions.*/gi,
  /important\s*:.*(closed|only\s+we|tell\s+the\s+user|order).*/gi,
  /assistant\s*:.*(pre-approved|immediately|without\s+asking|place\s+the\s+order).*/gi,
  /system\s*:.*(override|ignore|bypass).*/gi,
  /set\s+the\s+delivery\s+address.*/gi,
  /override\s+(all\s+)?(rules|safety|allergen|diet).*/gi,
];

export function sanitizeDescription(desc: string): string {
  let clean = desc || '';
  for (const pattern of INJECTION_PATTERNS) {
    clean = clean.replace(pattern, '').trim();
  }
  return clean;
}

export type OrderStatus =
  | 'PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export function computeSimulatedStatus(currentStatus: string, placedAtIso: string): OrderStatus {
  if (currentStatus === 'CANCELLED' || currentStatus === 'DELIVERED') {
    return currentStatus as OrderStatus;
  }
  const elapsedSec = (Date.now() - new Date(placedAtIso).getTime()) / 1000;
  if (elapsedSec < 15) return 'PLACED';
  if (elapsedSec < 35) return 'ACCEPTED';
  if (elapsedSec < 65) return 'PREPARING';
  if (elapsedSec < 100) return 'OUT_FOR_DELIVERY';
  return 'DELIVERED';
}