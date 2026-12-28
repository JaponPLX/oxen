// Inicio de sesión.
// Con VITE_SYNC_SALES=true las cuentas están en la API. Sin la API (demostración) se usan las de store.ts.
import { flushSales, getApiToken, getSalesApi, setApiToken } from "./salesSync.ts";
import { loginUser, logoutUser, setCurrentUser } from "./store.ts";
import type { UserProfile, UserRole } from "./store.ts";

export type SignInResult = { success: boolean; user?: UserProfile; error?: string };

function toProfile(user: { id: number; username: string; name: string; role: UserRole }): UserProfile {
  const isAdmin = user.role === "admin";
  return {
    id: String(user.id),
    username: user.username,
    email: "",
    name: user.name,
    role: user.role,
    title: isAdmin ? "Administrador General" : "Mesero de Salón",
    canDeleteOrders: isAdmin,
    canRefund: isAdmin,
    canAccessCuadre: isAdmin,
    canCloseShift: isAdmin,
  };
}

export async function signIn(username: string, password: string): Promise<SignInResult> {
  const api = getSalesApi();
  if (!api) return loginUser(username, password);

  try {
    const res = await fetch(`${api}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (res.status === 401) return { success: false, error: "Usuario o contraseña incorrectos" };
    if (res.status === 429) return { success: false, error: "Demasiados intentos. Espere 15 minutos." };
    if (!res.ok) return { success: false, error: "El servidor no está disponible. Intente de nuevo." };

    const body = await res.json();
    const user = toProfile(body.user);
    setApiToken(body.token);
    setCurrentUser(user);
    void flushSales();
    return { success: true, user };
  } catch {
    return { success: false, error: "No hay conexión con el servidor." };
  }
}

export function signOut(): void {
  setApiToken(null);
  logoutUser();
}

/** La API ya no acepta la sesión: se puede seguir vendiendo, pero las ventas esperan en la cola. */
export const needsNewSession = () => getSalesApi() !== null && getApiToken() === null;
