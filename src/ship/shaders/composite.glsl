// The last pass: smooths the edges of the scene, lays the screen into its glass, and adds the
// finish (vignette, grain, and the page pulling the picture away when the graphics are turned off).

uniform sampler2D uFrame;  // the scene, with mipmaps. a: how much of the pixel is glass
uniform sampler2D uGlass;  // the text on the screen, with mipmaps
uniform sampler2D uScene;  // the example scene shown with the text, alpha premultiplied
uniform float uSceneAmount;  // 0 to 1

uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uEye;
uniform vec3 uTarget;
uniform float uFov;
uniform float uRoll;
uniform float uSpin;

// The screen, in ship space, as in the scene shader
uniform float uScreenLight;
uniform vec3 uScreenAt;
uniform vec3 uScreenRight;
uniform vec3 uScreenUp;
uniform vec2 uScreenHalf;
uniform vec3 uGlow;

uniform float uApart;  // 0 one screen, 1 its four sheets spread out towards the viewer
uniform float uBands[3];  // where one sheet ends and the next begins, 0 at the top and 1 at the bottom
uniform float uDrain;  // 0 to 1: the picture swirls into uHoleAt and leaves the page
uniform vec2 uHoleAt;  // clip space
uniform float uClear;  // 0 to 1: how clearly the space behind shows through the right of the glass

in vec2 vClip;
out vec4 fragColour;

const vec3 LUMA = vec3(.3, .6, .1);
const vec3 PAGE_COLOUR = vec3(.925, .895, .84);
const float GLASS_ALPHA = .4;

vec3 toShip(vec3 p) {
  float c = cos(uSpin);
  float s = sin(uSpin);
  return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z);
}

vec2 swirlIntoHole(vec2 clip) {
  vec2 d = (clip - uHoleAt) * vec2(uResolution.x / uResolution.y, 1.);
  float radius = length(d);
  float pull = uDrain * uDrain * uDrain;
  float angle = pull * 2.6 / (radius + .22);
  radius += pull * 3.4 + uDrain * uDrain * radius * 1.5;
  d = normalize(d + 1e-5);
  d = vec2(d.x * cos(angle) - d.y * sin(angle), d.x * sin(angle) + d.y * cos(angle)) * radius;
  return d * vec2(uResolution.y / uResolution.x, 1.) + uHoleAt;
}

// Fast approximate anti-aliasing: blurs along the direction of an edge, and only as far as the
// result stays within the brightness of the pixels around it.
vec3 smoothEdges(vec2 uv, vec3 here) {
  vec2 texel = 1. / vec2(textureSize(uFrame, 0));
  float centre = dot(here, LUMA);
  float a = dot(texture(uFrame, uv + texel * vec2(-1, -1)).rgb, LUMA);
  float b = dot(texture(uFrame, uv + texel * vec2(1, -1)).rgb, LUMA);
  float c = dot(texture(uFrame, uv + texel * vec2(-1, 1)).rgb, LUMA);
  float d = dot(texture(uFrame, uv + texel).rgb, LUMA);
  float darkest = min(centre, min(min(a, b), min(c, d)));
  float brightest = max(centre, max(max(a, b), max(c, d)));

  vec2 dir = vec2(-((a + b) - (c + d)), (a + c) - (b + d));
  float reduce = max((a + b + c + d) * .031, .0078);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + reduce), -8., 8.) * texel;

  vec3 narrow = .5 * (texture(uFrame, uv - dir * .1667).rgb + texture(uFrame, uv + dir * .1667).rgb);
  vec3 wide = narrow * .5 + .25 * (texture(uFrame, uv - dir * .5).rgb + texture(uFrame, uv + dir * .5).rgb);
  float wideLuma = dot(wide, LUMA);
  return wideLuma < darkest || wideLuma > brightest ? narrow : wide;
}

// The scene behind the glass, blurred and darkened so that the text can be read.
vec3 frostGlass(vec2 uv, vec2 clip, vec3 colour) {
  vec3 blurred = vec3(0.);
  for (int i = 0; i < 12; i++) {
    float angle = float(i) * 2.4;
    vec2 offset = vec2(cos(angle) * uResolution.y / uResolution.x, sin(angle)) * sqrt(float(i) + .5) * .008;
    blurred += textureLod(uFrame, uv + offset, 2.5).rgb;
  }
  blurred /= 12.;
  vec3 frosted = mix(blurred * .20, colour, .10) + vec3(.006);
  return mix(frosted, colour, uClear * smoothstep(-.15, .35, clip.x));
}

vec3 textBloom(vec2 uv) {
  return textureLod(uGlass, uv, 3.).rgb * .30 + textureLod(uGlass, uv, 4.6).rgb * .36 +
         textureLod(uGlass, uv, 6.).rgb * .34;
}

// Draws the sheets from the back to the front. While the screen is in one piece they lie in one
// plane, and each shows its own band of it.
void drawSheets(vec2 clip, float glass, inout vec3 colour) {
  vec3 forward = normalize(uTarget - uEye);
  vec3 right = normalize(cross(forward, vec3(sin(uRoll), cos(uRoll), 0.)));
  vec3 up = cross(right, forward);
  vec2 p = clip * vec2(uResolution.x / uResolution.y, 1.);
  vec3 dir = toShip(normalize(p.x * right + p.y * up + uFov * forward));
  vec3 eye = toShip(uEye);

  vec3 n = cross(uScreenRight, uScreenUp);
  float facing = dot(dir, n);
  bool isApart = uApart > .01;
  float light = uScreenLight * (facing > 0. && uApart < .01 ? .35 : 1.);

  for (int i = 0; i < 4; i++) {
    // The app finds the sheet under the pointer with the same gap of .40.
    vec3 centre = uScreenAt + n * uApart * (float(i) * .40);
    float t = dot(centre - eye, n) / facing;
    vec3 h = eye + dir * t - centre;
    vec2 uv = vec2(dot(h, uScreenRight), -dot(h, uScreenUp)) / uScreenHalf * .5 + .5;
    float top = i == 0 ? 0. : uBands[i - 1];
    float bottom = i == 3 ? 1. : uBands[i];
    bool inside = uv.x > 0. && uv.x < 1. && uv.y >= top && uv.y < bottom;
    if (t > 0. && inside && (isApart || glass > GLASS_ALPHA)) {
      if (i > 0 && isApart) colour = mix(colour, colour * .35, min(1., uApart * 3.));

      vec4 example = uSceneAmount > 0. ? texture(uScene, vec2(uv.x, 1. - uv.y)) * uSceneAmount : vec4(0.);
      colour = colour * (1. - example.a) + example.rgb * light;

      vec2 inset = min(uv - vec2(0., top), vec2(1., bottom) - uv) * uScreenHalf * 2.;
      float edge = min(inset.x, inset.y);
      colour += (texture(uGlass, uv).rgb + textBloom(uv) * .38) * light +
                uGlow * (smoothstep(.012, .002, edge) * .55 + .012) * min(1., uApart * 2.) * uScreenLight;
    }
  }
}

void main() {
  vec2 clip = uDrain > 0. ? swirlIntoHole(vClip) : vClip;
  vec2 uv = clip * .5 + .5;
  vec4 frame = texture(uFrame, uv);
  vec3 colour = smoothEdges(uv, frame.rgb);

  vec2 fringe = clip * dot(clip, clip) * .00025;
  colour.r += texture(uFrame, uv + fringe).r - frame.r;
  colour.b += texture(uFrame, uv - fringe).b - frame.b;

  if (frame.a > GLASS_ALPHA) colour = frostGlass(uv, clip, colour);
  drawSheets(clip, frame.a, colour);

  vec2 fromMiddle = clip * vec2(.75, .8);
  colour *= 1. - .22 * dot(fromMiddle, fromMiddle);
  float grain = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61., vec2(12.9898, 78.233))) * 43758.5453);
  colour += (grain - .5) * .016;

  if (uDrain > 0.) {
    vec2 q = abs(clip);
    colour = mix(colour, PAGE_COLOUR, smoothstep(.98, 1.02, max(q.x, q.y)));
  }
  fragColour = vec4(colour, 1);
}
