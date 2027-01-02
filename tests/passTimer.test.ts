import { test } from "node:test";
import assert from "node:assert/strict";
import { PassTimer } from "../src/passTimer";

function fixture() {
  let active = false;
  const state = { available:false, fail:false, count:0, deleted:0 };
  const gl = {
    QUERY_RESULT_AVAILABLE: 1, QUERY_RESULT: 2,
    createQuery() { return state.fail ? null : { id: ++state.count }; },
    beginQuery() { assert.equal(active, false); active = true; },
    endQuery() { assert.ok(active); active = false; },
    deleteQuery() { assert.equal(active, false); state.deleted++; },
    getQueryParameter(q: {id:number}, flag: number) {
      if (flag === 1) return state.available;
      assert.ok(state.available, "read before result was available");
      return q.id * 1e6;
    },
  };
  const timer = new PassTimer(gl as unknown as WebGL2RenderingContext, 3);
  function sample(full = false) {
    for (let i = 0; i < 5; i++) timer.beginFrame(full);
  }
  return { timer, state, sample };
}

test("F3 skips whole-frame probes and unresolved passes, then averages per sampled frame", () => {
  const {timer,state,sample} = fixture();
  sample(true);
  timer.start("Main + post");
  timer.end();
  assert.equal(state.count, 0);
  sample();
  timer.start("Rear");
  timer.end();
  timer.start("Main + post");
  timer.end();
  assert.equal(timer.ready(), false);
  sample();
  timer.start("Cascades");
  timer.end();
  assert.equal(state.count, 2);
  state.available = true;
  assert.ok(timer.ready());
  timer.collect();
  sample();
  timer.start("Main + post");
  timer.end();
  assert.ok(timer.ready());
  timer.collect();
  const report = timer.report();
  assert.match(report, /2 samples/);
  assert.match(report, /Rear 0\.50/);
  assert.match(report, /Main \+ post 2\.50/);
  assert.doesNotMatch(report, /Wet reflection|Cascades/);
  assert.equal(state.deleted, 3);
  assert.equal(timer.report(), "");
});

test("discarding a disjoint or incomplete sample leaves no queries or false zeroes", () => {
  const {timer,state,sample} = fixture();
  sample();
  timer.start("Wet reflection");
  timer.end();
  timer.discard();
  assert.equal(timer.ready(), false);
  sample();
  timer.start("Cascades");
  timer.end();
  state.fail = true;
  timer.start("Main + post");
  timer.end();
  assert.equal(state.count, state.deleted);
  assert.equal(timer.report(), "");
});
