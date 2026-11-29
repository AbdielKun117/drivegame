export const MOBILE_AUTH_REDIRECT = "com.bachenora.game://login-callback";

export function createMobileAuthHandler(client) {
  let completedUrl = null;
  let pendingUrl = null;
  let pending = null;

  return async function handleMobileAuth(url) {
    if (typeof url !== "string" || !url.startsWith(`${MOBILE_AUTH_REDIRECT}`)) return false;
    const link = new URL(url);
    if (link.protocol !== "com.bachenora.game:" || link.hostname !== "login-callback" ||
        (link.pathname !== "" && link.pathname !== "/")) return false;
    if (url === completedUrl) return false;
    if (url === pendingUrl) return pending;
    if (pending) throw new Error("Ya se esta procesando otro enlace de acceso.");
    pendingUrl = url;
    pending = (async () => {
      const fragment = new URLSearchParams(link.hash.slice(1));
      const error = link.searchParams.get("error_description") || fragment.get("error_description");
      if (error) throw new Error(error);
      const code = link.searchParams.get("code");
      if (!code) throw new Error("El enlace de acceso no contiene un codigo valido.");
      const result = await client.auth.exchangeCodeForSession(code);
      if (result.error) throw result.error;
      if (!result.data?.session) throw new Error("No se pudo completar la sesion de acceso.");
      completedUrl = url;
      return true;
    })();
    try {
      return await pending;
    } finally {
      pending = null;
      pendingUrl = null;
    }
  };
}
