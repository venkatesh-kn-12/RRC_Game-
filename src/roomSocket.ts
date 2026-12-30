import { roomUrl } from "../shared/hosting";

export function roomSocket() {
  return new WebSocket(
    roomUrl(location.origin, import.meta.env.VITE_ROOM_SERVER),
  );
}
