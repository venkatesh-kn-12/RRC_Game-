// Sample only when F3 is open, on frames without a whole-frame query.
// These samples never drive adaptive quality or the rain capture budget.
const labels = ["Cascades", "Rear", "Wet reflection", "Main + post"] as const;
type Pass = typeof labels[number];

export class PassTimer {
  private pending = new Map<Pass, WebGLQuery>();
  private totals = new Map<Pass, number>();
  private samples = 0;
  private frame = 0;
  private measuring = false;
  private active = false;

  constructor(private gl: WebGL2RenderingContext, private elapsed: number) {}

  beginFrame(fullFrame: boolean) {
    this.measuring = ++this.frame % 5 === 0 && !fullFrame && !this.pending.size;
  }

  start(pass: Pass) {
    if (!this.measuring) return;
    this.end();
    const query = this.gl.createQuery();
    if (!query) {
      this.discard();
      return;
    }
    this.pending.set(pass, query);
    this.gl.beginQuery(this.elapsed, query);
    this.active = true;
  }

  end() {
    if (this.active) this.gl.endQuery(this.elapsed);
    this.active = false;
  }

  ready() {
    if (!this.pending.size || this.active) return false;
    for (const query of this.pending.values())
      if (!this.gl.getQueryParameter(query, this.gl.QUERY_RESULT_AVAILABLE)) return false;
    return true;
  }

  // The caller checks GPU_DISJOINT_EXT once for both query sets.
  collect() {
    for (const [pass, query] of this.pending) {
      const ms = this.gl.getQueryParameter(query, this.gl.QUERY_RESULT) / 1e6;
      this.totals.set(pass, (this.totals.get(pass) ?? 0) + ms);
    }
    this.samples++;
    this.discard();
  }

  discard() {
    this.end();
    for (const query of this.pending.values()) this.gl.deleteQuery(query);
    this.pending.clear();
    this.measuring = false;
  }

  report() {
    if (!this.samples) return "";
    const values = labels.filter(name => this.totals.has(name)).map(name =>
      name + " " + (this.totals.get(name)! / this.samples).toFixed(2));
    const text = "\nGPU ms/frame (" + this.samples + " samples)\n" + values.join(" · ");
    this.resetWindow();
    return text;
  }

  resetWindow() {
    this.samples = 0;
    this.totals.clear();
  }
}
