// Isolated content world. Only an explicit, cooperating observation port is read.
(() => {
  if (globalThis.__apexBridge) return;
  globalThis.__apexBridge = true;
  let end;
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== "apex-local") return;
    end?.("Replaced");
    const game = document.querySelector("[data-apex-adapter]");
    const button = document.createElement("button");
    const pressed = new Set();
    let active = true,
      deadline,
      timer,
      pending = false,
      n = 0;
    function key(code, down) {
      if (pressed.has(code) === down) return;
      if (down) pressed.add(code);
      else pressed.delete(code);
      document.dispatchEvent(
        new KeyboardEvent(down ? "keydown" : "keyup", {
          code,
          key: code.slice(3).toLowerCase(),
          bubbles: true,
          cancelable: true,
        }),
      );
    }
    function apply(steer, pedal) {
      for (const [code, on] of [
        ["KeyW", pedal > 0.06],
        ["KeyS", pedal < -0.06],
        ["KeyA", steer < -0.06],
        ["KeyD", steer > 0.06],
      ])
        key(code, on);
      game?.dispatchEvent(
        new CustomEvent("apex-control", {
          detail: JSON.stringify([steer, pedal]),
        }),
      );
    }
    function emergencyKey(e) {
      if (e.key === "Escape") finish("Emergency stop");
    }
    function finish(why) {
      if (!active) return;
      active = false;
      clearTimeout(deadline);
      clearInterval(timer);
      document.removeEventListener("keydown", emergencyKey, true);
      window.removeEventListener("pagehide", away);
      button.remove();
      for (const code of [...pressed]) key(code, false);
      game?.dispatchEvent(new CustomEvent("apex-stop"));
      if (why) {
        try {
          port.postMessage({ stop: why });
        } catch {}
      }
    }
    function away() {
      finish("Page changed");
    }
    end = finish;
    port.onDisconnect.addListener(() => finish());
    port.onMessage.addListener((m) => {
      if (!active) return;
      if (m.site) {
        if (
          location.origin !== m.site ||
          !game ||
          game.dataset.apexAdapter !== "v2"
        )
          return finish("No compatible adapter on this site");
        button.id = "apex-active";
        button.textContent = "ApexLab active · Stop (Esc)";
        button.style.cssText =
          "position:fixed;right:16px;top:16px;z-index:2147483647;background:#ba2332;color:white;font:600 15px system-ui;border:2px solid #fff;padding:12px;border-radius:9px";
        button.onclick = () => finish("Manual stop");
        document.documentElement.append(button);
        document.addEventListener("keydown", emergencyKey, true);
        window.addEventListener("pagehide", away);
        n = 16 + m.rays;
        game.dispatchEvent(new CustomEvent("apex-start", { detail: m.rays }));
        deadline = setTimeout(
          () => finish("Time limit reached"),
          m.seconds * 1000,
        );
        timer = setInterval(() => {
          if (!game.isConnected || game.dataset.running !== "1")
            return finish("Session complete");
          if (pending) return;
          try {
            const raw = game.dataset.observation || "";
            if (raw.length > 2048) throw Error();
            const x = JSON.parse(raw);
            if (
              !Array.isArray(x) ||
              x.length !== n ||
              !x.every((v) => Number.isFinite(v) && Math.abs(v) <= 1)
            )
              throw Error();
            pending = true;
            port.postMessage({ x });
          } catch {
            finish("Invalid observation");
          }
        }, 1000 / 15);
      } else if (m.y && pending) {
        pending = false;
        const [s, p] = m.y.map((v) => Math.min(1, Math.max(-1, v)));
        apply(s, p);
      }
    });
  });
})();
