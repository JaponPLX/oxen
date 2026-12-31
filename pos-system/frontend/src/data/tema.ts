import { useSyncExternalStore } from "react";
import { createTheme } from "@mui/material/styles";

const KEY = "mesavia-tema";
const listeners = new Set<() => void>();
export const isNight = () => localStorage.getItem(KEY) === "noche";
const paint = () => (document.documentElement.dataset.tema = isNight() ? "noche" : "dia");
export function setNight(on: boolean): void {
  localStorage.setItem(KEY, on ? "noche" : "dia");
  paint();
  listeners.forEach((l) => l());
}
export const useNight = () => useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l); }, isNight);
paint();

export const makeTheme = (night: boolean) => {
  const c = night
    ? { accent: "#ffc629", on: "#2a0f2e", bg: "#1b0a1e", panel: "#2a122e", ink: "#fbf3fb", muted: "#c9b2ce", line: "#432449", bad: "#ff9aac" }
    : { accent: "#4b1248", on: "#ffffff", bg: "#f2eef4", panel: "#ffffff", ink: "#2a0f2e", muted: "#6b5570", line: "#e4dbe8", bad: "#b81f45" };
  const display = { fontFamily: '"Gabarito Variable", "Figtree Variable", sans-serif', fontWeight: 700, letterSpacing: "-0.01em" };
  return createTheme({
    palette: {
      mode: night ? "dark" : "light",
      primary: { main: c.accent, contrastText: c.on },
      error: { main: c.bad },
      background: { default: c.bg, paper: c.panel },
      text: { primary: c.ink, secondary: c.muted },
      divider: c.line,
    },
    shape: { borderRadius: 10 },
    typography: { fontFamily: '"Figtree Variable", system-ui, sans-serif', h4: display, h5: display, h6: display, button: { textTransform: "none", fontWeight: 700 } },
    components: {
      MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { minHeight: 40 }, sizeLarge: { minHeight: 52, fontSize: "1.05rem" } } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
      MuiDialog: { styleOverrides: { paper: { borderRadius: 16 } } },
      MuiTab: { styleOverrides: { root: { textTransform: "none", fontWeight: 700 } } },
    },
  });
};
