// Sesión, negocio y sucursal activa. La contraseña nunca se guarda: la sesión vive en una cookie que la página no puede leer.
import type { Table } from "./plano.ts";

export type ServerRole = "owner" | "admin" | "waiter";

export interface Branch {
  id: string;
  name: string;
  address: string;
  phone: string;
  tables: Table[];
  active?: boolean;
}
export interface Business {
  name: string;
  country: string;
  currency: string;
  decimals: number;
  timezone: string;
  taxName: string;
  taxRate: number;
  taxId: string;
  receiptFooter: string;
  paymentMethods: string[];
  deliveryFees: number[];
  version: number;
}
export interface Profile {
  user: { id: string; username: string; name: string; role: ServerRole; mustChangePassword: boolean };
  business: Business;
  branches: Branch[];
}

const PROFILE_KEY = "mesavia-profile";
const BRANCH_KEY = "mesavia-branch";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let onExpired = () => {};
export const setOnExpired = (fn: () => void) => void (onExpired = fn);

export async function api<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: { "X-Mesavia": "1", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Sin conexión con el servidor");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/auth/login")) onExpired();
    throw new ApiError(res.status, data?.error || "El servidor no respondió bien. Intenta de nuevo");
  }
  return data as T;
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

export const getProfile = () => read<Profile>(PROFILE_KEY);
export function setProfile(p: Profile | null): void {
  if (p) localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
  else localStorage.removeItem(PROFILE_KEY);
}

const FALLBACK: Business = {
  name: "Mesavia", country: "CO", currency: "COP", decimals: 0, timezone: "America/Bogota", taxName: "", taxRate: 0, taxId: "",
  receiptFooter: "", paymentMethods: ["efectivo", "tarjeta"], deliveryFees: [0], version: 0,
};
export const getBusiness = (): Business => getProfile()?.business ?? FALLBACK;

export function getBranch(): Branch | null {
  const branches = getProfile()?.branches ?? [];
  const id = localStorage.getItem(BRANCH_KEY);
  return branches.find((b) => b.id === id) ?? (branches.length === 1 ? branches[0] : null);
}
export const selectBranch = (id: string | null) =>
  id ? localStorage.setItem(BRANCH_KEY, id) : localStorage.removeItem(BRANCH_KEY);
