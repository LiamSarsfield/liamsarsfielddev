import { cross, cssColour, dot, mix, normalize, scatter, type Vec3 } from '../maths';
import { KIND, type World } from '../worlds';
import type { Program, ProgramFamily } from './program';
import { newCanvas, newTexture, UNIT } from './textures';

/** The way every planet leans. The scene's shader uses the same one. */
const AXIS = normalize([0.28, 0.93, 0.22]);
const STRIPS = 16;
/** How wide the map of a planet on the screen is, in pixels. */
const SMALL = 512;

interface PlanetMap {
  frame: WebGLFramebuffer;
  /** Its colour and height, then its cloud, lights and shine. */
  textures: [WebGLTexture, WebGLTexture];
  width: number;
  height: number;
  world?: World;
  /** Rows painted so far. */
  painted: number;
}

/** Paints each planet as a flat map. Two are kept: the one we leave, and the one we fly to. */
export class Planets {
  private readonly maps: [PlanetMap, PlanetMap];
  private small?: PlanetMap;
  private readonly copies = new Map<World, { buffer: WebGLBuffer; done: WebGLSync | null }>();

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly painters: ProgramFamily,
    width: number,
  ) {
    this.maps = [this.newMap(width), this.newMap(width)];
  }

  private newMap(width: number): PlanetMap {
    const { gl } = this;
    const height = width / 2;
    const frame = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE0 + UNIT.scratch);
    const newLayer = () => {
      const texture = newTexture(gl, true);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texStorage2D(gl.TEXTURE_2D, Math.log2(width) + 1, gl.RGBA8, width, height);
      return texture;
    };
    const textures: PlanetMap['textures'] = [newLayer(), newLayer()];
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    const attachments = textures.map((texture, index) => {
      const place = gl.COLOR_ATTACHMENT0 + index;
      gl.framebufferTexture2D(gl.FRAMEBUFFER, place, gl.TEXTURE_2D, texture, 0);
      return place;
    });
    gl.drawBuffers(attachments);
    return { frame, textures, width, height, painted: 0 };
  }

  /** What paints a planet. It is compiled the first time its kind of planet is asked for. */
  painterOf(world: World): Program {
    return this.painters.get(world.kind);
  }

  private paintRows(map: PlanetMap, world: World, from: number, rows: number) {
    const { gl } = this;
    const painter = this.painterOf(world);
    const east = normalize(cross(AXIS, [0, 0, 1]));
    const north = cross(AXIS, east);
    // Its great storm sits on the side the ship and the sun both see.
    const sun = normalize(world.sun);
    const seen = normalize(normalize(world.at).map((v, i) => 0.45 * sun[i]! - v) as Vec3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, map.frame);
    gl.viewport(0, 0, map.width, map.height);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, from, map.width, rows);
    painter.use();
    painter.set('uSize', map.width, map.height);
    painter.set('uDark', ...world.dark);
    painter.set('uMid', ...world.middle);
    painter.set('uLight', ...world.light);
    painter.set('uStormAt', dot(seen, east), dot(seen, AXIS), dot(seen, north));
    painter.draw();
    gl.disable(gl.SCISSOR_TEST);
  }

  /** Starts a planet's map, over the one that is not `keep`. */
  prepare(world: World, keep?: World) {
    // The scene draws the black hole by itself, so it has no map.
    if (world.kind === KIND.blackHole || this.maps.some((map) => map.world === world)) return;
    this.painterOf(world);
    const map = this.maps[0].world === keep ? this.maps[1] : this.maps[0];
    map.world = world;
    map.painted = 0;
  }

  /** Paints a strip at a time, so it never holds up the flight there. */
  paintSome(world: World, everything = false) {
    const { gl } = this;
    const map = this.maps.find((item) => item.world === world);
    if (!map || map.painted >= map.height || !this.painterOf(world).isReady) return;
    const left = map.height - map.painted;
    const rows = everything ? left : Math.min(map.height / STRIPS, left);
    this.paintRows(map, world, map.painted, rows);
    map.painted += rows;
    if (map.painted < map.height) return;
    gl.activeTexture(gl.TEXTURE0 + UNIT.scratch);
    for (const texture of map.textures) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
  }

  /** Makes a finished planet the one the scene shows. */
  show(world: World) {
    const { gl } = this;
    this.prepare(world);
    this.paintSome(world, true);
    const isPainted = (map: PlanetMap) => map.world === world && map.painted === map.height;
    const map = this.maps.find(isPainted) ?? this.maps[0];
    [UNIT.planet, UNIT.planetExtra].forEach((unit, index) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, map.textures[index]!);
    });
  }

  /**
   * A small map of a planet, copied back from the graphics chip. It comes some frames after it is
   * first asked for, because waiting for it would hold up the flight.
   */
  private smallMap(world: World): Uint8Array | undefined {
    const { gl } = this;
    const bytes = SMALL * (SMALL / 2) * 4;
    const copy = this.copies.get(world);
    if (!copy) {
      this.small ??= this.newMap(SMALL);
      this.paintRows(this.small, world, 0, SMALL / 2);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes, gl.STREAM_READ);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.readPixels(0, 0, SMALL, SMALL / 2, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      this.copies.set(world, { buffer, done: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) });
      return undefined;
    }
    if (copy.done && gl.getSyncParameter(copy.done, gl.SYNC_STATUS) !== gl.SIGNALED) {
      return undefined;
    }
    const map = new Uint8Array(bytes);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, copy.buffer);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, map);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.deleteBuffer(copy.buffer);
    gl.deleteSync(copy.done);
    this.copies.delete(world);
    return map;
  }

  /** The same planet as a small round picture, for the screen. */
  private paintBall(map: Uint8Array, size: number): HTMLCanvasElement {
    const width = SMALL;
    const height = width / 2;
    const radius = Math.round(size);
    const side = radius * 2 + 2;
    const canvas = newCanvas(side, side);
    const pen = canvas.getContext('2d')!;
    const picture = pen.createImageData(side, side);
    for (let pixel = 0; pixel < side * side; pixel++) {
      const x = ((pixel % side) - radius) / radius;
      const y = (radius - Math.floor(pixel / side)) / radius;
      const inside = 1 - x * x - y * y;
      if (inside < -0.03) continue;
      const z = Math.sqrt(Math.max(0, inside));
      const turn = (Math.atan2(x, z) + 1.2) / (Math.PI * 2);
      const rise = Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI + 0.5;
      const from =
        4 * (Math.floor(rise * (height - 1)) * width + Math.floor(((turn + 1) % 1) * width));
      const light = Math.max(0.05, Math.min(1.25, (-x * 0.55 + y * 0.5 + z * 0.75) * 1.25));
      for (let channel = 0; channel < 3; channel++) {
        picture.data[pixel * 4 + channel] = map[from + channel]! * Math.sqrt(light) * 0.92;
      }
      picture.data[pixel * 4 + 3] = 255 * Math.min(1, (inside + 0.03) / 0.05);
    }
    pen.putImageData(picture, 0, 0);
    return canvas;
  }

  private readonly balls = new Map<World, HTMLCanvasElement>();

  /**
   * A planet with its rings, in a picture six times as wide as `radius`, at twice the detail.
   * Nothing until the graphics chip has painted it.
   */
  ball(world: World, radius: number): HTMLCanvasElement | undefined {
    const known = this.balls.get(world);
    if (known) return known;
    const map = this.painterOf(world).isReady && this.smallMap(world);
    if (!map) return undefined;
    const size = radius * 2;
    const middle = size * 3;
    const canvas = newCanvas(middle * 2, middle * 2);
    const pen = canvas.getContext('2d')!;
    pen.translate(middle, middle);
    pen.rotate(-0.35);
    const drawRings = (inFront: boolean) => {
      if (!world.ring) return;
      pen.save();
      pen.beginPath();
      pen.rect(-middle, inFront ? 0 : -middle, middle * 2, middle);
      pen.clip();
      pen.strokeStyle = cssColour(world.light);
      pen.lineWidth = size * 0.055;
      for (let ring = 0; ring < 9; ring++) {
        pen.globalAlpha = mix(0.25, 0.75, scatter(ring * 3.7));
        pen.beginPath();
        const across = size * (1.42 + ring * 0.075);
        pen.ellipse(0, 0, across, size * (0.36 + ring * 0.02), 0, 0, Math.PI * 2);
        pen.stroke();
      }
      pen.restore();
    };
    drawRings(false);
    pen.drawImage(this.paintBall(map, size), -size - 1, -size - 1);
    drawRings(true);
    this.balls.set(world, canvas);
    return canvas;
  }
}
