import {
  checkModel,
  update,
  cloneDriving,
  evaluate,
  type Model,
} from "../sim/policy";
self.onmessage = (e) => {
  try {
    const { count, examples } = e.data;
    const model: Model = checkModel(e.data.model);
    if (examples) cloneDriving(model, examples);
    for (let i = 0; i < Math.min(count, 200); i++) {
      const metrics = update(model);
      self.postMessage({ model, metrics });
    }
    const evaluation = evaluate(model);
    self.postMessage({ model, evaluation, done: true });
  } catch (e) {
    self.postMessage({ error: (e as Error).message });
  }
};
