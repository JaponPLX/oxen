// Menú del negocio (se edita en Administración) y formato del dinero.
// Todos los valores se guardan en enteros: pesos en Colombia, centavos o peniques donde la moneda los usa.
import { api, getBusiness } from "./session.ts";

export interface Product {
  id: number;
  name: string;
  price: number;
  category: string;
  image: string;
  description: string;
  available: boolean;
}

const MENU_KEY = "mesavia-menu";

export function getMenu(): Product[] {
  try {
    return JSON.parse(localStorage.getItem(MENU_KEY) || "[]");
  } catch {
    return [];
  }
}
export async function loadMenu(): Promise<void> {
  localStorage.setItem(MENU_KEY, JSON.stringify(await api<Product[]>("/products")));
}
export const clearMenu = () => localStorage.removeItem(MENU_KEY);

const ICONS: [RegExp, string][] = [
  [/alit|pollo|chicken|wing/i, "🍗"], [/hambur|burger/i, "🍔"], [/s[aá]nd|arepa/i, "🥪"], [/hot|perro/i, "🌭"], [/papa|fries/i, "🍟"],
  [/pizza/i, "🍕"], [/cerve|beer/i, "🍺"], [/caf[eé]|coffee/i, "☕"], [/bebid|drink|gaseos|jugo/i, "🥤"], [/postre|dessert|pan|bakery/i, "🍰"],
  [/sopa|soup|caldo/i, "🍲"], [/ensal|salad/i, "🥗"], [/adici|extra/i, "➕"],
];

export function getCategories(): { id: string; name: string; icon: string }[] {
  return [...new Set(getMenu().map((p) => p.category))].map((c) => ({
    id: c, name: c, icon: ICONS.find(([r]) => r.test(c))?.[1] ?? "🍽️",
  }));
}

export function formatPrice(price: number): string {
  const { currency, decimals } = getBusiness();
  return new Intl.NumberFormat("es-CO", {
    style: "currency", currency, currencyDisplay: "narrowSymbol",
    minimumFractionDigits: decimals, maximumFractionDigits: decimals,
  }).format(price / 10 ** decimals);
}

/** Convierte lo que escribe la persona ("12,50") al entero que se guarda (1250). Devuelve null si no es un valor. */
export function parseMoney(text: string): number | null {
  const { decimals } = getBusiness();
  let clean = text.trim().replace(/[^\d.,]/g, "");
  if (decimals === 0) clean = clean.replace(/[.,]/g, "");
  else clean = clean.replace(/[.,](?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (!/^\d+(\.\d*)?$/.test(clean)) return null;
  const value = Math.round(Number(clean) * 10 ** decimals);
  return value <= 2_000_000_000 ? value : null;
}
export const moneyText = (value: number) => {
  const { decimals } = getBusiness();
  return (value / 10 ** decimals).toFixed(decimals);
};

/** Impuesto que ya viene dentro del precio. La propina no lo lleva. */
export const includedTax = (total: number, tip = 0) => {
  const { taxRate } = getBusiness();
  return Math.round(((total - tip) * taxRate) / (100 + taxRate));
};
