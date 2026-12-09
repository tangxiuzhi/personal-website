// Uploaded games keep an opaque sandbox origin. Store only the selected game's
// bounded progress record in the parent, without granting same-origin access.
export function bindGameSave(frame, game, host = window) {
  const key = `personal-game:${game.id}:profile-v1`;
  const limit = 32768;
  function valid(value) {
    if (typeof value !== "string" || value.length > limit) return false;
    try {
      const data = JSON.parse(value);
      return data !== null && typeof data === "object" && !Array.isArray(data);
    } catch { return false; }
  }
  function receive(event) {
    if (event.source !== frame.contentWindow || event.origin !== "null") return;
    const data = event.data;
    if (!data || data.gameId !== game.id) return;
    if (data.type === "personal-game:load") {
      if (typeof data.requestId !== "string" || data.requestId.length > 100) return;
      let value = null;
      try { const saved = host.localStorage.getItem(key); if (valid(saved)) value = saved; } catch {}
      frame.contentWindow.postMessage({
        type: "personal-game:loaded", gameId: game.id,
        requestId: data.requestId, value,
      }, "*");
    } else if (data.type === "personal-game:save" && valid(data.value)) {
      try { host.localStorage.setItem(key, data.value); } catch {}
    }
  }
  host.addEventListener("message", receive);
  return () => host.removeEventListener("message", receive);
}
