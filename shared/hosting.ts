// The server and the client accept origins only. A link or a room code can
// never select a different WebSocket server.
export function webOrigin(input: string) {
  const u = new URL(input.trim());
  if (
    !["https:", "http:"].includes(u.protocol) ||
    u.username ||
    u.password ||
    u.pathname !== "/" ||
    u.search ||
    u.hash ||
    u.hostname.includes("*")
  )
    throw Error(
      "Expected an HTTP(S) origin with no credentials, path or query.",
    );
  return u.origin;
}

export function roomUrl(page: string, backend = "") {
  const url = new URL("/rooms", webOrigin(backend.trim() || page));
  if (new URL(page).protocol === "https:" && url.protocol !== "https:") {
    throw Error("An HTTPS game needs an HTTPS room server.");
  }
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.href;
}

export function roomCode(text: string) {
  const value = text.trim().toUpperCase();
  return /^[0-9A-F]{6}$/.test(value) ? value : "";
}
