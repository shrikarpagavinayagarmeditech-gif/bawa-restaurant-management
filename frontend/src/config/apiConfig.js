export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? "http://localhost:5000/api"
    : "https://bawa.quiltoaiapps.com/api")
).replace(/\/+$/, "");

export const API_ORIGIN = new URL(API_BASE_URL).origin;

/**
 * Resolve backend image/upload paths.
 * - Preserve embedded data URLs.
 * - Preserve external HTTP URLs.
 * - Convert localhost URLs to the configured backend.
 * - Convert relative upload paths to backend URLs.
 */
export const getBackendAssetUrl = (image) => {
  if (!image || typeof image !== "string") return null;

  const value = image.trim();

  if (!value) return null;

  if (/^data:/i.test(value) || /^blob:/i.test(value)) {
    return value;
  }

  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);

      if (
        url.hostname === "localhost" ||
        url.hostname === "127.0.0.1"
      ) {
        return `${API_ORIGIN}${url.pathname}${url.search}${url.hash}`;
      }

      return value;
    } catch {
      return value;
    }
  }

  return `${API_ORIGIN}/${value.replace(/^\/+/, "")}`;
};
