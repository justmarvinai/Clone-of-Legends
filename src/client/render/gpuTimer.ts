/** From the extension EXT_disjoint_timer_query_webgl2. Its numbers are missing in the type library. */
const TIME_ELAPSED = 0x88bf;
const DISJOINT = 0x8fbb;

/** Measures how long the graphics card works on a frame. Not every browser allows it. */
export class GpuTimer {
  /** Smoothed milliseconds, null while unknown. */
  value: number | null = null;
  /** The newest single measurement, taken once by the reader. */
  latest: number | null = null;
  private readonly gl: WebGL2RenderingContext;
  private readonly supported: boolean;
  private readonly waiting: WebGLQuery[] = [];
  private readonly spare: WebGLQuery[] = [];
  private running = false;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.supported = gl.getExtension('EXT_disjoint_timer_query_webgl2') !== null;
  }

  begin(): void {
    this.collect();
    if (!this.supported || this.waiting.length > 5) return;
    const query = this.spare.pop() ?? this.gl.createQuery();
    if (!query) return;
    this.gl.beginQuery(TIME_ELAPSED, query);
    this.waiting.push(query);
    this.running = true;
  }

  end(): void {
    if (!this.running) return;
    this.gl.endQuery(TIME_ELAPSED);
    this.running = false;
  }

  private collect(): void {
    const { gl, waiting } = this;
    this.latest = null;
    while (waiting.length > 0 && gl.getQueryParameter(waiting[0], gl.QUERY_RESULT_AVAILABLE)) {
      const query = waiting.shift()!;
      const nanoseconds = gl.getQueryParameter(query, gl.QUERY_RESULT) as number;
      this.spare.push(query);
      if (gl.getParameter(DISJOINT)) continue;
      const ms = nanoseconds / 1e6;
      this.latest = ms;
      this.value = this.value === null ? ms : this.value + (ms - this.value) * 0.08;
    }
  }
}
