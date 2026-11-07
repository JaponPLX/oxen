/**
 * Configuración central y dinámica de entorno para OXEN POS.
 * Resuelve rutas relativas y variables de entorno dinámicamente
 * sin URLs fijas o hardcodeadas.
 */
export const getApiBaseUrl = (): string => {
  // 1. Variable de entorno Vite explícita (si está definida)
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/$/, "");
  }
  // 2. En el navegador: resolver de forma dinámica
  if (typeof window !== "undefined" && window.location) {
    // Si estamos en producción o detrás de Nginx / proxy, usar ruta relativa /api
    return "/api";
  }
  return "http://localhost:8080/api";
};

export const API_BASE_URL = getApiBaseUrl();

export const APP_CONFIG = {
  restaurantName: "OXEN BURGUER & SALCHIPAPAS ARTESANALES",
  nit: "901.458.789-2",
  regimen: "Régimen Simple de Tributación",
  sede: "Barrio El Recuerdo, Popayán - Cauca",
  city: "Popayán",
  department: "Cauca",
  country: "Colombia",
  phone: "310 123 4567",
  whatsappPhone: "573101234567",
  instagram: "@oxen.burgers",
  dianCatalogUrl: "https://catalogo-vpfe.dian.gov.co/document/searchqr?documentkey=",
  apiBaseUrl: API_BASE_URL,
};
