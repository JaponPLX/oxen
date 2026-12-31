import { useEffect, useState, useSyncExternalStore } from "react";
import { getVersion, subscribe } from "./sync";

/** Vuelve a dibujar la pantalla cuando cambian los datos, aquí o en otro equipo. */
export const useStoreVersion = () => useSyncExternalStore(subscribe, getVersion);

/** Vuelve a dibujar cada 30 segundos, para que el tiempo de espera no se quede quieto. */
export function useClock(): void {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);
}
