// Install in a cooperating page you own. Return a disposer for navigation.
export function attachAdapter(game, node) {
  node.dataset.apexAdapter = "v2";
  function publish() {
    node.dataset.running = game.isRunning() ? "1" : "0";
    node.dataset.observation = JSON.stringify(game.getObservation());
  }
  function start(e) {
    game.start?.(Number(e.detail));
    publish();
  }
  function action(e) {
    const a = JSON.parse(e.detail);
    if (
      !game.isRunning() ||
      a.length !== 2 ||
      !a.every((x) => Number.isFinite(x) && Math.abs(x) <= 1)
    )
      return;
    game.applyAction(a);
    publish();
  }
  function stop() {
    game.stop?.();
    node.dataset.running = "0";
  }
  node.addEventListener("apex-start", start);
  node.addEventListener("apex-control", action);
  node.addEventListener("apex-stop", stop);
  return () => {
    stop();
    node.removeEventListener("apex-start", start);
    node.removeEventListener("apex-control", action);
    node.removeEventListener("apex-stop", stop);
    delete node.dataset.apexAdapter;
  };
}
