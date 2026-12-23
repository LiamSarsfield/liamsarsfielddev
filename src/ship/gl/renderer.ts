import compositeSource from '../shaders/composite.glsl';
import examplesSource from '../shaders/examples.glsl';
import planetSource from '../shaders/planet.glsl';
import sceneSource from '../shaders/scene.glsl';
import { SCREEN_HALF, ZOOM, type Parts, type Pose, type Screen } from '../camera';
import type { Vec2, Vec3 } from '../maths';
import type { World } from '../worlds';
import { Planets } from './planets';
import { Program, ProgramFamily } from './program';
import { drawLettering, fontsLoaded, newTexture, sharpen, UNIT } from './textures';

/** One of the examples, or a job's drawing, before it is laid into the glass. */
export interface ExamplePicture {
  id: number;
  step: number;
  level: number;
  /** Seconds since it was last pressed. */
  since: number;
  /** Its place on the glass, and its scale. */
  place: Vec3;
  /** How far it has come up, from 0 to 1. */
  shown: number;
  pointer: Vec2;
}

export interface Picture {
  /** The window, in the page's own pixels, and how many to draw for each. */
  width: number;
  height: number;
  detail: number;
  /** The canvas's own size, which the finished picture fills. */
  now: number;
  pose: Pose;
  screen: Screen;
  parts: Parts;
  world: World;
  planetAt: Vec3;
  sun: Vec3;
  glow: Vec3;
  accent: Vec3;
  screenLight: number;
  hurt: boolean;
  /** Stars drawn out into lines. */
  speed: number;
  blur: number;
  layers: number;
  inside: number;
  /** Where the line between the maths and the finished picture is, from -1 to 1. */
  xrayAt: number;
  pulse: number[];
  pulseTail: number[];
  rocks: number[];
  key: number;
  /** One bit for each job whose light on the deck is lit. */
  lights: number;
  lightCount: number;
  apart: number;
  sheets: number[];
  /** Space falling into the hole, from 0 to 1. */
  drain: number;
  clear: number;
  holeAt: Vec2;
  example?: ExamplePicture;
}

export class Renderer {
  readonly planets: Planets;
  private readonly examples: ProgramFamily;
  private readonly glassTexture: WebGLTexture;
  private readonly frame: { texture: WebGLTexture; buffer: WebGLFramebuffer; size: string };
  private readonly example: { texture: WebGLTexture; buffer: WebGLFramebuffer; width: number };

  private constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly scene: Program,
    private readonly composite: Program,
    small: boolean,
  ) {
    const largest = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    this.planets = new Planets(
      gl,
      new ProgramFamily(gl, planetSource, 'uKind', (kind) => `${kind}.`),
      Math.min(largest, small ? 2048 : 4096),
    );
    this.examples = new ProgramFamily(gl, examplesSource, 'uScene', String);

    gl.activeTexture(gl.TEXTURE0 + UNIT.frame);
    this.frame = { texture: newTexture(gl, true), buffer: gl.createFramebuffer(), size: '' };
    gl.activeTexture(gl.TEXTURE0 + UNIT.example);
    this.example = { texture: newTexture(gl), buffer: gl.createFramebuffer(), width: 0 };
    gl.activeTexture(gl.TEXTURE0 + UNIT.glass);
    this.glassTexture = newTexture(gl, true);
    sharpen(gl, 4);
  }

  /** Ready to draw once the ship and the first planet are compiled. The rest comes when asked for. */
  static async create(gl: WebGL2RenderingContext, world: World, small: boolean) {
    // The first ask for an extension waits for the graphics chip, so it comes before the compiling.
    gl.getExtension('EXT_texture_filter_anisotropic');
    const scene = new Program(gl, sceneSource);
    const composite = new Program(gl, compositeSource);
    const renderer = new Renderer(gl, scene, composite, small);
    const needed = [scene, composite, renderer.planets.painterOf(world)];
    await Promise.all([...needed.map((program) => program.ready), fontsLoaded()]);
    // Sending a picture to a graphics chip that is still compiling stops the page until it is done.
    drawLettering(gl);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    // One triangle, large enough to cover the picture.
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return renderer;
  }

  /** Copies the painted screen to the graphics chip. */
  loadGlass(canvas: HTMLCanvasElement) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + UNIT.glass);
    gl.bindTexture(gl.TEXTURE_2D, this.glassTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  /** Has an example compiled by the time the ship gets there. */
  prepareExample(id: number) {
    this.examples.get(id);
  }

  draw(picture: Picture) {
    this.planets.show(picture.world);
    const width = Math.max(2, Math.round(picture.width * picture.detail));
    const height = Math.max(2, Math.round(picture.height * picture.detail));
    const example = picture.example && this.examples.get(picture.example.id);
    const isShown = example?.isReady ?? false;
    if (example && isShown) this.drawExample(picture, picture.example!, example);
    this.drawScene(picture, width, height);
    this.drawComposite(picture, isShown);
  }

  /** Points a frame at an empty picture of the right size. */
  private resize(unit: number, texture: WebGLTexture, buffer: WebGLFramebuffer, size: Vec2) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ...size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  }

  private drawExample(
    { width, detail, now, accent, sun }: Picture,
    example: ExamplePicture,
    program: Program,
  ) {
    const { gl } = this;
    const across = Math.min(1600, Math.round(width * detail * 0.95));
    const down = Math.round((across * SCREEN_HALF[1]) / SCREEN_HALF[0]);
    if (across !== this.example.width) {
      this.example.width = across;
      this.resize(UNIT.example, this.example.texture, this.example.buffer, [across, down]);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.example.buffer);
    gl.viewport(0, 0, across, down);
    program.use();
    program.set('uStep', example.step);
    program.set('uLevel', example.level);
    program.set('uSince', example.since);
    program.set('uTime', now);
    const sway = Number.isFinite(example.since) ? 0.12 * Math.sin(now * 0.4) : 0;
    program.set('uEye', 0.1 + example.pointer[0] * 0.4 + sway, 0.1 - example.pointer[1] * 0.3, 2.5);
    program.set('uAccent', ...accent);
    program.set('uSun', sun[0], 0.55, 0.45);
    program.set('uPlace', ...example.place);
    program.draw();
  }

  private setView(program: Program, { width, height, now, pose, screen, ...rest }: Picture) {
    program.use();
    program.set('uResolution', width, height);
    program.set('uEye', ...pose.eye);
    program.set('uTarget', ...pose.target);
    program.set('uRoll', pose.roll);
    program.set('uFov', ZOOM);
    program.set('uTime', now);
    program.set('uScreenLight', rest.screenLight);
    program.set('uSpin', rest.parts.spin);
    program.set('uScreenAt', ...screen.at);
    program.set('uScreenRight', 1, 0, 0);
    program.set('uScreenUp', ...screen.up);
    program.set('uScreenHalf', ...SCREEN_HALF);
  }

  private drawScene(picture: Picture, width: number, height: number) {
    const { gl, frame, scene } = this;
    if (frame.size !== `${width}x${height}`) {
      frame.size = `${width}x${height}`;
      this.resize(UNIT.frame, frame.texture, frame.buffer, [width, height]);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame.buffer);
    gl.viewport(0, 0, width, height);
    this.setView(scene, picture);
    const { parts, world } = picture;
    scene.set('uWarp', picture.speed);
    scene.set('uBlur', picture.blur);
    scene.setVectors('uRocks[0]', picture.rocks);
    scene.set('uInside', picture.inside);
    scene.set('uXray', picture.xrayAt);
    scene.set('uPulse', ...picture.pulse);
    scene.set('uPulseTail', ...picture.pulseTail);
    scene.set('uLid', parts.lid);
    scene.set('uBurn', parts.burn);
    scene.set('uJets', parts.jets);
    scene.set('uWing', parts.wings);
    scene.set('uStack', picture.layers);
    scene.setVectors('uWorld[0]', [
      ...[...picture.planetAt, world.size],
      ...[...world.dark, world.ring],
      ...[...world.middle, world.kind],
      ...[...world.light, world.air],
      ...world.night,
      ...world.moon,
    ]);
    scene.set('uLights', picture.lights);
    scene.set('uLightCount', picture.lightCount);
    scene.setWhole('uPlanetColour', UNIT.planet);
    scene.setWhole('uPlanetExtra', UNIT.planetExtra);
    scene.setWhole('uLettering', UNIT.lettering);
    scene.setWhole('uGlass', UNIT.glass);
    scene.set('uAccent', ...picture.accent);
    scene.set('uKey', picture.key);
    scene.set('uSun', ...picture.sun);
    scene.set('uGlow', ...(picture.hurt ? ([1, 0.12, 0.08] as const) : picture.glow));
    scene.draw();
  }

  private drawComposite(picture: Picture, hasExample: boolean) {
    const { gl, composite } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    this.setView(composite, picture);
    gl.activeTexture(gl.TEXTURE0 + UNIT.frame);
    gl.bindTexture(gl.TEXTURE_2D, this.frame.texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    composite.setWhole('uFrame', UNIT.frame);
    composite.setWhole('uGlass', UNIT.glass);
    composite.setWhole('uScene', UNIT.example);
    composite.set('uSceneAmount', hasExample ? picture.example!.shown : 0);
    composite.set('uApart', picture.apart);
    composite.set('uDrain', picture.drain);
    composite.set('uClear', picture.clear);
    composite.set('uHoleAt', ...picture.holeAt);
    composite.set('uGlow', ...picture.glow);
    composite.setList('uBands[0]', picture.sheets);
    composite.draw();
  }
}
