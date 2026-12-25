// Install this template in a game you own. Supply its observation and input APIs.
// Start only after obtaining permission from everyone involved.
export function adapter(readObservation, referenceAction, sendAction) {
  const cap = (v) => Math.min(1, Math.max(-1, v));
  function receive(e) {
    if (
      e.origin !== location.origin ||
      e.source !== window ||
      e.data?.type !== "apex-action"
    )
      return;
    const { steerDelta, pedalDelta } = e.data;
    if (!Number.isFinite(steerDelta) || !Number.isFinite(pedalDelta)) return;
    const base = referenceAction();
    sendAction(cap(base.steer + steerDelta), cap(base.pedal + pedalDelta));
  }
  window.addEventListener("message", receive);
  const timer = setInterval(
    () =>
      window.postMessage(
        { type: "apex-observation", observation: readObservation() },
        location.origin,
      ),
    1000 / 15,
  );
  return () => {
    clearInterval(timer);
    window.removeEventListener("message", receive);
    sendAction(0, 0);
  };
}
