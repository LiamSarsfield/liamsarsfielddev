const HEADER = '#version 300 es\nprecision highp float;\n';
const VERTEX = `#version 300 es
in vec2 corner;
out vec2 vClip;
void main() {
  vClip = corner;
  gl_Position = vec4(corner, 0, 1);
}`;

/** How often to ask whether the graphics chip is done, in milliseconds. */
const ASK_EVERY = 16;

/** One fragment shader over the whole picture, and the numbers it is given. */
export class Program {
  /** Settles once it can draw. It rejects when the graphics chip refused the shader. */
  readonly ready: Promise<void>;
  isReady = false;
  private readonly program: WebGLProgram;
  private readonly shaders: WebGLShader[];
  private readonly places = new Map<string, WebGLUniformLocation | null>();

  /**
   * `fixed` gives some of the shader's inputs one value for good. The compiler then drops every
   * part that needs another value, which takes a tenth of the time.
   */
  constructor(
    private readonly gl: WebGL2RenderingContext,
    fragment: string,
    fixed: Record<string, string> = {},
  ) {
    const source = Object.entries(fixed).reduce(
      (text, [name, value]) =>
        text.replace(new RegExp(`uniform (\\w+) ${name};`), `const $1 ${name}=${value};`),
      fragment,
    );
    this.program = gl.createProgram();
    this.shaders = [
      this.compile(gl.VERTEX_SHADER, VERTEX),
      this.compile(gl.FRAGMENT_SHADER, HEADER + source),
    ];
    gl.bindAttribLocation(this.program, 0, 'corner');
    gl.linkProgram(this.program);
    this.ready = this.wait();
  }

  private compile(type: number, source: string) {
    const { gl } = this;
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(this.program, shader);
    return shader;
  }

  /**
   * Asking a program how it went stops the whole page until it is compiled, and so does asking
   * `KHR_parallel_shader_compile` in Chrome on Linux. A fence placed after it can be asked freely.
   */
  private async wait() {
    const { gl } = this;
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    while (
      fence &&
      !gl.isContextLost() &&
      gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED
    ) {
      await new Promise((resolve) => setTimeout(resolve, ASK_EVERY));
    }
    gl.deleteSync(fence);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      const reasons = this.shaders.map((shader) => gl.getShaderInfoLog(shader)).join('\n');
      throw new Error(reasons || gl.getProgramInfoLog(this.program) || 'The shaders did not link.');
    }
    this.isReady = true;
  }

  use() {
    this.gl.useProgram(this.program);
  }

  private at(name: string) {
    let place = this.places.get(name);
    if (place === undefined) {
      place = this.gl.getUniformLocation(this.program, name);
      this.places.set(name, place);
    }
    return place;
  }

  /** Sets one to four numbers. */
  set(name: string, ...values: number[]) {
    const { gl } = this;
    const place = this.at(name);
    const [x = 0, y = 0, z = 0, w = 0] = values;
    if (values.length === 1) gl.uniform1f(place, x);
    else if (values.length === 2) gl.uniform2f(place, x, y);
    else if (values.length === 3) gl.uniform3f(place, x, y, z);
    else gl.uniform4f(place, x, y, z, w);
  }

  /** Sets a whole number, such as a texture's unit. */
  setWhole(name: string, value: number) {
    this.gl.uniform1i(this.at(name), value);
  }

  setList(name: string, values: number[]) {
    this.gl.uniform1fv(this.at(name), values);
  }

  setVectors(name: string, values: number[]) {
    this.gl.uniform4fv(this.at(name), values);
  }

  draw() {
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }
}

/** One shader compiled for each value of an input, the first time that value is needed. */
export class ProgramFamily {
  private readonly programs = new Map<number, Program>();

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly source: string,
    private readonly input: string,
    /** How the shader's language writes the value. */
    private readonly write: (value: number) => string,
  ) {}

  get(value: number): Program {
    let program = this.programs.get(value);
    if (!program) {
      program = new Program(this.gl, this.source, { [this.input]: this.write(value) });
      // A drawing that cannot be compiled is left out. Its words are on the glass all the same.
      program.ready.catch((error: unknown) => console.error(error));
      this.programs.set(value, program);
    }
    return program;
  }
}
