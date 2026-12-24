// The ship, the planet behind it, the stars and the rocks, drawn by marching one ray per pixel.
//
// Two coordinate spaces:
// - World: the camera, the sun, the planet and the rocks.
// - Ship: the world turned by uSpin about y. The hull, the screen (uScreen*) and the pulse.
// The planet is so far away that only its direction counts: the eye is taken to be at the origin.
//
// Many calls of smoothstep have their edges in falling order, to go from 1 down to 0.

uniform vec2 uResolution;
uniform float uTime;

uniform vec3 uEye;
uniform vec3 uTarget;
uniform float uFov;  // distance to a picture plane that is 2 units high
uniform float uRoll;

uniform vec3 uSun;  // direction, of any length
uniform vec3 uGlow;  // colour of the light the screen throws on the ship
uniform float uWarp;  // 0 to 1: stars turn into streaks

uniform float uSpin;
uniform float uLid;  // 0 shut, 1 open
uniform float uWing;  // 0 folded away, 1 out
uniform float uBurn;  // 0 to 1: the main drive
uniform float uJets;  // -1 to 1: the turning jets, by the direction of the turn
uniform float uStack;  // 0 in one piece, 1 with its layers apart
uniform float uInside;  // 0 to 1: how far the inner layers have come out, once apart
uniform float uXray;  // the maths view is drawn left of this x, in clip space

uniform float uKey;  // the key held down: row * 11 + column, KEY_SPACE, or -1 for none
uniform float uLights;  // a bit for each deck light that is on, bit 0 at the left
uniform float uLightCount;  // 1 to 10

uniform sampler2D uGlass;  // what the screen shows, with mipmaps
uniform sampler2D uLettering;  // key caps in rows 0 to 3, names and notices in rows 4 to 6
uniform vec3 uAccent;
uniform float uScreenLight;  // 0 off, 1 on
uniform vec3 uScreenAt;  // middle of the glass
uniform vec3 uScreenRight;  // of length 1
uniform vec3 uScreenUp;  // of length 1
uniform vec2 uScreenHalf;

// See loadWorld() for what each of the six holds.
uniform vec4 uWorld[6];
uniform sampler2D uPlanetColour;  // rgb: square root of the colour, a: height
uniform sampler2D uPlanetExtra;  // r: cloud, g: glow, b: gloss
uniform float uBlur;  // extra mip levels for the planet

uniform vec4 uPulse;  // xyz: head of the travelling light, w: brightness
uniform vec4 uPulseTail;  // xyz: end of its tail
uniform vec4 uRocks[8];  // xyz: centre, w: size, 0 for none

in vec2 vClip;
// a: how much of the pixel is glass. The composite shader draws the screen where this is set.
out vec4 fragColour;

#include "noise.glsl"

// Materials
const float HULL = 1.;
const float GLASS_ARM = 2.;
const float KEY = 3.;
const float CHIP = 3.6;
const float LIT_STRIP = 4.;
const float DARK_METAL = 5.;
const float COPPER = 7.;
const float DRIVE = 8.;
const float TAIL_LAMP = 10.;
const float SIDE_LAMP = 11.;
const float DECK_LIGHT = 12.;
const float BOARD = 13.;
const float DRUM = 14.;

// Planet kinds. All below BLACK_HOLE are solid balls.
const float GAS_GIANT = 0.;
const float BLACK_HOLE = 6.;

// Paint on the hull
const float PAINT_CREAM = 0.;
const float PAINT_BLACK = 1.;
const float PAINT_ACCENT = 2.;

const vec3 ACCENT_PAINT = vec3(.586, .076, .0078);
const vec3 CREAM_PAINT = vec3(.60, .525, .43);

const float FAR = 99.;
// The direction the planet's maps are painted about. The app has the same numbers.
const vec3 PLANET_AXIS = vec3(.28, .93, .22);

const vec3 HINGE = vec3(0., -.46, -.2);
const float LID_SHUT_ANGLE = -1.871;
const float LID_OPEN_ANGLE = .12;

const float KEY_FIRST_ROW_Z = -.03;
const float KEY_ROW_PITCH = .182;
const float KEY_COLUMN_PITCH = .186;
const float KEY_SPACE = 99.;
const float DECK_LIGHT_PITCH = .075;

// How far each layer moves when the ship comes apart
const vec3 DECK_SHIFT = vec3(0., .26, 0.);
const vec3 BACK_SHIFT = vec3(0., -1.42, .80);
const vec3 BELLY_SHIFT = vec3(0., -1.56, .15);
const vec3 BOARD_SHIFT = vec3(0., -.36, .42);
const vec3 DRUM_SHIFT = vec3(0., -.84, .30);
const vec3 LID_SHIFT = vec3(0., 1.04, -.05);
const vec3 KEYS_SHIFT = vec3(0., .64, 0.);

const float LETTERING_ROWS = 7.;
const float LETTERING_KEYS_PER_ROW = 11.;

struct Ray {
  vec3 origin;  // ship space
  vec3 dir;  // ship space
  vec3 worldDir;
};

vec3 toShip(vec3 p) {
  float c = cos(uSpin);
  float s = sin(uSpin);
  return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z);
}

vec3 toWorld(vec3 p) {
  float c = cos(uSpin);
  float s = sin(uSpin);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}

vec3 screenNormal() {
  return cross(uScreenRight, uScreenUp);
}

// ---- The world the ship is at ----

vec3 planetCentre;
float planetRadius;
vec3 planetDark;
vec3 planetMid;
vec3 planetLight;
float planetKind;
float ringStrength;
float airStrength;
vec4 planetGlow;  // rgb: its colour, w: 0 for town lights at night, 1 for heat that shows by day too
vec4 moon;  // xyz: from the planet's centre, w: radius, both in planet radii, w 0 for none

void loadWorld() {
  planetCentre = uWorld[0].xyz;
  planetRadius = uWorld[0].w;
  planetDark = uWorld[1].xyz;
  ringStrength = uWorld[1].w;
  planetMid = uWorld[2].xyz;
  planetKind = uWorld[2].w;
  planetLight = uWorld[3].xyz;
  airStrength = uWorld[3].w;
  planetGlow = uWorld[4];
  moon = uWorld[5];
}

float cloudNoise(vec3 p) {
  float amount = .5;
  float sum = 0.;
  for (int i = 0; i < 5; i++) {
    sum += amount * valueNoise(p);
    p = p * 2.03 + 7.1;
    amount *= .5;
  }
  return sum;
}

vec3 blackHoleGlow(float along, float missSquared) {
  float size = planetRadius * planetRadius * 16.;
  return mix(planetMid, planetLight, .4) * exp(-abs(missSquared) / size) * step(0., along) * 2.2;
}

// Follows a ray past the black hole. Light bends round the hole, so the far side of the disc shows
// above and below it. Lengths are in hole radii. `through` is how much of the sky behind gets past.
void bendRoundHole(inout vec3 dir, float along, float missSquared, float reach, inout vec3 discLight, inout float through) {
  vec3 p = (dir * (along - sqrt(reach * reach - missSquared)) - planetCentre) / planetRadius;
  vec3 heading = dir;
  vec3 discAxis = normalize(vec3(.20, .95, .23));
  vec3 spinMomentum = cross(p, heading);
  vec3 discX = normalize(cross(discAxis, vec3(0, 0, 1)));
  vec3 discY = cross(discAxis, discX);
  float momentumSquared = dot(spinMomentum, spinMomentum);

  for (int i = 0; i < 96; i++) {
    float radius = length(p);
    if (radius < 1.) {
      through = 0.;
      break;
    }
    if (radius > 17.2 && dot(p, heading) > 0.) break;

    float stride = .03 + .09 * radius;
    vec3 before = p;
    heading -= 1.5 * momentumSquared * p / (radius * radius * radius * radius * radius) * stride;
    p += heading * stride;

    float sideBefore = dot(before, discAxis);
    float sideAfter = dot(p, discAxis);
    if (sideBefore * sideAfter < 0.) {
      vec3 crossing = mix(before, p, sideBefore / (sideBefore - sideAfter));
      float w = length(crossing);
      if (w > 2.3 && w < 10.) {
        float angle = atan(dot(crossing, discY), dot(crossing, discX)) + uTime * .12 + 9. / w;
        float streaks = .30 + 1.1 * cloudNoise(vec3(w * 4.5, cos(angle) * 1.7, sin(angle) * 1.7)) *
                                  valueNoise(vec3(w * 17., cos(angle) * 2.5, sin(angle) * 2.5) + 5.);
        float heat = smoothstep(10., 2.6, w);
        float innerFade = smoothstep(2.3, 2.9, w);
        // The side that turns towards the eye is brighter.
        float beaming = pow(1. + .42 * dot(cross(discAxis, crossing) / w, -normalize(heading)), 3.);
        vec3 colour = mix(planetDark, planetMid, smoothstep(0., .5, heat));
        colour = mix(colour, planetLight, smoothstep(.72, 1., heat) * .8);
        discLight += through * colour * streaks * innerFade * heat * heat * (.35 + 1.5 * heat * heat) * beaming * 1.1;
        through *= 1. - clamp(streaks * innerFade * heat * 1.2, 0., .92);
      }
    }
  }
  dir = normalize(heading);
}

void drawStars(vec3 dir, inout vec3 colour) {
  for (int layer = 0; layer < 3; layer++) {
    float fineness = 70. + 60. * float(layer);
    vec3 q = dir * fineness;
    vec3 cell = floor(q);
    float seed = hash3(cell + float(layer) * 17.);
    if (seed > .972) {
      vec3 at = vec3(hash1(seed * 91.), hash1(seed * 47.), hash1(seed * 13.)) * .6 + .2;
      float dist = length(fract(q) - at);
      vec3 tint = mix(vec3(1., .82, .7), vec3(.7, .85, 1.), hash1(seed * 7.));
      colour += tint * smoothstep(.16, .0, dist) * (.35 + 1.6 * pow(hash1(seed * 31.), 6.)) * (1. - uWarp);
    }
  }
}

// Streaks that run out from the point straight ahead, which is always world -z.
void drawWarpStreaks(vec3 dir, inout vec3 colour) {
  float fromAhead = length(dir.xy);
  float a = atan(dir.x, dir.y) * 95.;
  float lane = floor(a);
  float seed = hash1(lane * 78.233 + 3.1);
  float run = fract(seed * 7. - uTime * (1.2 + seed) + log(fromAhead + .02) * .9 * (1. - .2 * seed));
  float across = smoothstep(.5, 0., abs(fract(a) - .5));
  float tail = pow(run, 5.) * smoothstep(1., .86, run);
  colour += mix(planetMid, vec3(1), .5) * across * tail * uWarp * .42 * smoothstep(.02, .5, fromAhead) *
            step(.72, fract(seed * 13.7)) * (.3 + 1.2 * fract(seed * 5.3));
}

// `along` and `missSquared`: how far along the ray its closest point to the planet's centre is, and
// the square of the distance there.
vec3 planetSurface(vec3 dir, vec3 sun, float along, float missSquared, bool direct) {
  float t = along - sqrt(planetRadius * planetRadius - missSquared);
  vec3 n = (dir * t - planetCentre) / planetRadius;

  vec3 axis = normalize(PLANET_AXIS);
  float sinLatitude = dot(n, axis);
  vec3 e = normalize(cross(axis, vec3(0, 0, 1)));
  vec3 g = cross(axis, e);
  float turn = uTime * .012;
  vec3 onMap = vec3(dot(n, e) * cos(turn) - dot(n, g) * sin(turn),
                    sinLatitude,
                    dot(n, e) * sin(turn) + dot(n, g) * cos(turn));
  vec2 uv = vec2(atan(onMap.z, onMap.x) / 6.28318 + .5, asin(clamp(sinLatitude, -1., 1.)) / 3.14159 + .5);
  float facing = max(dot(n, -dir), 0.);

  // The mip level is worked out by hand: uv jumps at the back of the map, so the automatic one
  // would leave a seam. Reflections use a fixed, blurred level.
  float level = direct ? log2(length(planetCentre) / 100.) + .5 * log2(1. / max(facing, .06)) + uBlur : 4.;
  vec4 paint = textureLod(uPlanetColour, uv, level);
  vec4 extra = textureLod(uPlanetExtra, uv, level);
  vec2 cloudDrift = vec2(uTime * .0005, 0.);
  float cloud = textureLod(uPlanetExtra, uv + cloudDrift, level).r;

  vec3 east = normalize(cross(axis, n));
  vec3 north = cross(n, east);
  vec3 bumped = n;
  if (direct) {
    vec2 texel = exp2(max(level, 0.)) / vec2(4096., 2048.);
    float riseEast = textureLod(uPlanetColour, uv + vec2(texel.x, 0.), level).a - paint.a;
    float riseNorth = textureLod(uPlanetColour, uv + vec2(0., texel.y), level).a - paint.a;
    bumped = normalize(n - (east * riseEast + north * riseNorth) * (planetKind == GAS_GIANT ? 5. : 11.));
    vec2 towardsSun = vec2(dot(sun, east), dot(sun, north)) * .006;
    paint.rgb *= 1. - .45 * textureLod(uPlanetExtra, uv + towardsSun + cloudDrift, level).r;
  }

  vec3 ground = paint.rgb * paint.rgb;
  if (direct) ground *= .82 + .36 * cloudNoise(onMap * 46.);

  float day = dot(n, sun);
  float lit = smoothstep(-.10, .55, day) * clamp(1. + (dot(bumped, sun) - day) * 2.4, .12, 2.2);
  vec3 colour = ground * lit * 1.2 + ground * vec3(1., .4, .35) * smoothstep(.16, 0., abs(day - .02)) * .35;
  colour += vec3(1., .86, .66) * pow(max(dot(reflect(dir, bumped), sun), 0.), 46.) * extra.b * .9 *
            smoothstep(0., .2, day);
  colour = mix(colour, (planetLight * .85 + .12) * (smoothstep(-.12, .5, day) * .95 + .01), cloud * .9);

  float glowAtNight = 1. - smoothstep(-.16, .16, day);
  float glowAllDay = .55 + .45 * (1. - smoothstep(-.1, .5, day));
  colour += planetGlow.rgb * extra.g * (1. - cloud * .7) * mix(glowAtNight, glowAllDay, planetGlow.w);

  float rim = pow(1. - facing, 3.);
  colour += mix(planetMid, vec3(1), .25) * rim * airStrength * (.04 + 1.3 * smoothstep(-.25, .6, day));
  return colour;
}

// Air just outside the planet's edge. `offEdge` is how far from the edge the ray passes.
vec3 airHalo(vec3 dir, vec3 sun, float along, float offEdge) {
  vec3 n = normalize(dir * along - planetCentre);
  float lit = smoothstep(-.45, .7, dot(n, sun)) * airStrength;
  float rim = exp(-offEdge * offEdge * 900. / (planetRadius * planetRadius) * 4.) * .9 * lit;
  float haze = exp(-offEdge * 7. / planetRadius) * .16 * lit;
  return mix(planetMid, vec3(1), .3) * (rim + haze);
}

void drawRing(vec3 dir, vec3 sun, float along, bool planetHit, bool direct, inout vec3 colour) {
  vec3 axis = normalize(PLANET_AXIS + vec3(.12, -.2, .5));
  float t = dot(planetCentre, axis) / dot(dir, axis);
  if (t <= 0.) return;

  vec3 h = dir * t - planetCentre;
  float radius = length(h) / planetRadius;
  bool inFront = !planetHit || t < along;
  if (radius <= 1.3 || radius >= 2.35 || !inFront) return;

  float grain = .15 + .6 * valueNoise(vec3(radius * 38., 1., 1.));
  if (direct) grain += .4 * valueNoise(vec3(radius * 150., 3., 1.));
  float gap = 1. - .85 * smoothstep(.03, .0, abs(radius - 1.93));
  float cover = smoothstep(1.3, 1.36, radius) * smoothstep(2.35, 2.25, radius) * grain * gap;
  float towardsSun = dot(h, sun);
  bool inShadow = length(h - sun * towardsSun) < planetRadius && towardsSun < 0.;
  float light = inShadow ? .06 : 1.;
  colour = mix(colour, mix(planetMid, vec3(1., .93, .86), .4) * light * .95, cover * .72 * ringStrength);
}

void drawMoon(vec3 dir, vec3 sun, float along, inout bool blocked, inout vec3 colour) {
  vec3 centre = planetCentre + moon.xyz * planetRadius;
  float radius = moon.w * planetRadius;
  float moonAlong = dot(dir, centre);
  float missSquared = dot(centre, centre) - moonAlong * moonAlong;
  bool behindPlanet = blocked && moonAlong > along;
  if (moonAlong <= 0. || missSquared >= radius * radius || behindPlanet) return;

  vec3 n = normalize(dir * (moonAlong - sqrt(radius * radius - missSquared)) - centre);
  float patches = cloudNoise(n * 5.);
  float grain = cloudNoise(n * 19.);
  n = normalize(n + (vec3(cloudNoise(n * 9.), cloudNoise(n * 9. + 4.), cloudNoise(n * 9. + 8.)) - .47) * .9);
  colour = mix(planetLight, vec3(.55, .5, .48), .6) * (.35 + .9 * patches) * (.6 + .8 * grain) *
               smoothstep(-.05, .6, dot(n, sun)) * 1.1 +
           planetMid * .02;
  blocked = true;
}

// Everything that is not the ship. `dir` is in world space. `direct` is false for reflections,
// which leave out the stars and the fine detail.
vec3 sky(vec3 dir, bool direct) {
  vec3 sun = normalize(uSun);
  vec3 discLight = vec3(0.);
  float through = 1.;
  bool blackHole = planetKind == BLACK_HOLE;

  if (blackHole) {
    float along = dot(dir, planetCentre);
    float missSquared = dot(planetCentre, planetCentre) - along * along;
    float reach = planetRadius * 17.;
    if (!direct) discLight = blackHoleGlow(along, missSquared);
    else if (along > 0. && missSquared < reach * reach)
      bendRoundHole(dir, along, missSquared, reach, discLight, through);
  }

  vec3 colour = vec3(.004, .006, .014);
  if (direct) {
    colour += planetLight * .02 * cloudNoise(dir * 2.2 + 3.);
    drawStars(dir, colour);
    if (uWarp > .01) drawWarpStreaks(dir, colour);
  }

  float along = dot(dir, planetCentre);
  float missSquared = dot(planetCentre, planetCentre) - along * along;
  bool blocked = false;
  if (!blackHole && along > 0.) {
    if (missSquared < planetRadius * planetRadius) {
      blocked = true;
      colour = planetSurface(dir, sun, along, missSquared, direct);
    } else {
      colour += airHalo(dir, sun, along, sqrt(max(missSquared, 0.)) - planetRadius);
    }
  }
  if (ringStrength > .01) drawRing(dir, sun, along, blocked, direct, colour);
  if (moon.w > 0.) drawMoon(dir, sun, along, blocked, colour);

  float towardsSun = max(dot(dir, sun), 0.);
  if (!blocked) colour += vec3(1., .9, .78) * (pow(towardsSun, 2600.) * 9. + pow(towardsSun, 220.) * .55);
  colour += mix(planetMid, vec3(1., .75, .55), .5) * pow(towardsSun, 14.) * .16;
  return colour * through + discLight;
}

// ---- The shape of the ship ----

// Set by addPart(): what the last call of map() found closest.
float hitMaterial;
vec3 hitShift;
// Set by enterLayer(): the shift of the layer that parts are being added to.
vec3 layerShift;
// Set by main(): 1 where the eye is behind the plane of the glass, else 0.
float seenFromBehind = 0.;

void addPart(inout float d, float part, float material) {
  if (part < d) {
    d = part;
    hitMaterial = material;
    hitShift = layerShift;
  }
}

vec3 enterLayer(vec3 p, vec3 shift) {
  layerShift = shift * uStack;
  return p - layerShift;
}

vec3 mirrorX(vec3 p) {
  return vec3(abs(p.x), p.yz);
}

float chamferedBox(vec3 p, vec3 halfSize, float chamfer) {
  p = abs(p) - halfSize;
  float flatSides = max(p.x, max(p.y, p.z));
  return max(flatSides, (max(p.x + p.y, max(p.y + p.z, p.x + p.z)) + chamfer) * .7071);
}

// Moves the nearest of a row of copies onto the first. The copies sit at -reach..reach steps.
float repeat(float x, float pitch, float reach) {
  return x - clamp(round(x / pitch), -reach, reach) * pitch;
}

// The deck slopes down towards the front. This undoes the slope, so its parts can be placed flat.
vec3 levelDeck(vec3 p) {
  p.y += .3094 * (p.z - HINGE.z);
  return p;
}

float lidAngle() {
  return mix(LID_SHUT_ANGLE, LID_OPEN_ANGLE, uLid);
}

// Into the space of the folding lid: x across, y up the glass from the hinge, z out of the glass.
vec3 toLid(vec3 p) {
  p -= HINGE;
  float angle = lidAngle();
  float c = cos(angle);
  float s = sin(angle);
  return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
}

void addDeck(inout float d, vec3 p) {
  vec3 level = levelDeck(p);
  vec3 side = mirrorX(level);
  float deck = chamferedBox(level - vec3(0., -.675, .53), vec3(1.62, .105, .80), .06);
  float keyWell = chamferedBox(level - vec3(0., -.565, .245), vec3(1.09, .045, .385), .02);
  float touchpadWell = chamferedBox(level - vec3(0., -.57, .99), vec3(.52, .012, .23), .01);
  float grilleWell = chamferedBox(side - vec3(1.36, -.57, .30), vec3(.12, .035, .40), .02);
  float portWell = chamferedBox(side - vec3(1.64, -.68, .62), vec3(.07, .035, .42), .02);
  deck = max(deck, -keyWell);
  deck = max(deck, -touchpadWell);
  deck = max(deck, -grilleWell);
  deck = max(deck, -portWell);
  addPart(d, deck, HULL);
}

// Wings, for flying with the lid shut.
void addWings(inout float d, vec3 p) {
  if (uWing <= .01) return;
  float level = levelDeck(p).y;
  float x = abs(p.x) - 1.55;
  float taper = clamp(x, 0., 1.);
  float wing = chamferedBox(vec3(x - .50 * uWing + .10, level + .675, p.z - .30 + x * .75),
                            vec3(.42, .016 - .008 * taper, .36 - .18 * taper), .012);
  float tip = chamferedBox(vec3(x - .50 * uWing - .31, level + .675, p.z - .02 + x * .75),
                           vec3(.012, .05, .22), .012);
  addPart(d, wing * .75, HULL);
  addPart(d, tip * .75, HULL);
}

// The back carries on from the deck as one piece, with the drive set into its edge.
void addDrive(inout float d, vec3 p) {
  const float SLOT_HALF_WIDTH = 1.10;
  vec3 back = p - vec3(0., -.675, -.62);
  vec3 side = mirrorX(back);
  vec3 slot = vec3(back.x, back.y + .012, back.z + .36);

  float body = chamferedBox(back, vec3(1.62, .125, .36), .055);
  body = max(body, dot(vec2(back.y, -back.z), vec2(.86, .51)) - .215);
  body = max(body, -chamferedBox(slot, vec3(SLOT_HALF_WIDTH, .050, .17), .03));
  body = max(body, -chamferedBox(side - vec3(1.40, -.012, -.36), vec3(.13, .040, .07), .02));
  body = max(body, -chamferedBox(side - vec3(.80, .125, -.06), vec3(.56, .02, .115), .012));
  addPart(d, body, HULL);

  addPart(d, chamferedBox(slot - vec3(0., 0., .165), vec3(SLOT_HALF_WIDTH, .06, .01), .002), DRIVE);

  float doorsApart = .052 * smoothstep(0., .5, uBurn);
  vec3 door = vec3(slot.x, abs(slot.y) - .027 - doorsApart, slot.z - .022);
  addPart(d, chamferedBox(door, vec3(SLOT_HALF_WIDTH - .006, .0245, .012), .006), DARK_METAL);

  vec3 sideVent = vec3(side.x - 1.40, back.y + .012, back.z + .32);
  addPart(d, roundedBox(sideVent, vec3(.13, .004, .04), .003), DARK_METAL);

  vec3 topVent = side - vec3(.80, .116, -.06);
  topVent.z = repeat(topVent.z, .04, 2.);
  addPart(d, roundedBox(topVent, vec3(.55, .010, .008), .006), DARK_METAL);

  addPart(d, roundedBox(side - vec3(1.575, .02, -.345), vec3(.012, .04, .02), .006), SIDE_LAMP);
}

// The belly, with a red light at the back like a racing car in the rain.
void addBelly(inout float d, vec3 p) {
  vec3 q = p - vec3(0., -.92, .06);
  float belly = chamferedBox(q, vec3(1.08, .16, .70), .12);
  belly = max(belly, dot(vec2(-q.y, -q.z), vec2(.80, .60)) - .44);
  addPart(d, belly, HULL);
  addPart(d, roundedBox(p - vec3(0., -.83, -.640), vec3(.13, .020, .012), .006), TAIL_LAMP);
}

void addBoard(inout float d, vec3 p) {
  vec3 board = p - vec3(0., -.74, .42);
  addPart(d, chamferedBox(board, vec3(1.30, .016, .60), .05), BOARD);

  vec2 cell = clamp(round(board.xz / .22), vec2(-5., -2.), vec2(5., 2.));
  float seed = hash1(dot(cell, vec2(3.7, 9.1)) + 2.);
  if (seed > .3) {
    vec3 chip = board - vec3(cell.x * .22, .03, cell.y * .22);
    vec3 halfSize = vec3(.05 + .04 * fract(seed * 7.),
                         .02 + .05 * fract(seed * 13.) * step(.6, seed),
                         .05 + .035 * fract(seed * 5.));
    addPart(d, chamferedBox(chip, halfSize, .008) * .9, seed > .8 ? DARK_METAL : CHIP);
  }
}

// Three drums of data, each a pair of discs round a lit core.
void addDrums(inout float d, vec3 p) {
  vec3 q = p - vec3(0., -.80, .30);
  q.x = repeat(q.x, .72, 1.);
  float radius = length(q.xz);
  float y = abs(abs(q.y) - .055) - .055;
  vec2 disc = vec2(radius - .27, abs(y) - .043);
  addPart(d, length(max(disc, 0.)) + min(max(disc.x, disc.y), 0.) - .007, DRUM);
  addPart(d, max(radius - .24, abs(q.y) - .10), LIT_STRIP);
}

float deckLightMiddle() {
  return (uLightCount - 1.) * .5;
}

// 0 for the light on the left.
float nearestDeckLight(float x) {
  return clamp(round(x / DECK_LIGHT_PITCH + deckLightMiddle()), 0., uLightCount - 1.);
}

// Grilles beside the keys, ports along the sides, the row of lights, rails for hands, and the lip
// that lifts the lid.
void addDeckFittings(inout float d, vec3 p) {
  vec3 level = levelDeck(p);
  vec3 side = mirrorX(level);

  vec3 grille = side - vec3(1.36, -.60, .30);
  grille.z = repeat(grille.z, .05, 7.);
  addPart(d, roundedBox(grille, vec3(.10, .018, .011), .008), DARK_METAL);

  vec3 port = side - vec3(1.60, -.68, .62);
  port.z = repeat(port.z, .13, 3.);
  float portHole = chamferedBox(port - vec3(.02, 0., 0.), vec3(.02, .013, .034), .004);
  addPart(d, max(chamferedBox(port, vec3(.022, .024, .046), .008), -portHole), DARK_METAL);

  vec3 light = level - vec3(0., -.571, -.17);
  light.x -= (nearestDeckLight(light.x) - deckLightMiddle()) * DECK_LIGHT_PITCH;
  addPart(d, roundedBox(light, vec3(.022, .008, .009), .004), DECK_LIGHT);

  vec3 rail = side - vec3(1.50, -.535, .92);
  float bar = max(length(rail.xy) - .012, abs(rail.z) - .19);
  float posts = roundedCylinder(vec2(rail.x, abs(rail.z) - .17), .010, rail.y + .02, .03, .004);
  addPart(d, min(bar, posts), DARK_METAL);

  addPart(d, chamferedBox(level - vec3(0., -.665, 1.335), vec3(.20, .022, .03), .012), DARK_METAL);
}

// The pistons that push the lid open. They would hang in the air once the lid is lifted off.
void addPistons(inout float d, vec3 p) {
  if (uStack >= .3) return;
  float angle = lidAngle();
  float c = cos(angle);
  float s = sin(angle);
  vec3 foot = vec3(1.45, -.60, -.50);
  vec3 head = HINGE + vec3(1.52, .42 * c - .05 * s, -.42 * s - .05 * c);
  vec3 rod = head - foot;
  vec3 q = mirrorX(p) - foot;
  float w = clamp(dot(q, rod) / dot(rod, rod), 0., 1.);
  float radius = length(q - rod * w);
  addPart(d, radius - .014, DARK_METAL);
  addPart(d, max(radius - .026, w * length(rod) - .30), HULL);
  addPart(d, length(q - rod) - .03, DARK_METAL);
}

void addHinge(inout float d, vec3 p) {
  vec3 q = p - HINGE;
  float x = abs(p.x);
  float barrel = max(length(q.yz) - .052, max(x - 1.40, -(abs(x - .72) - .03)));
  float pin = max(length(q.yz) - .035, x - 1.55);
  addPart(d, min(barrel, pin), DARK_METAL);
  addPart(d, chamferedBox(mirrorX(p) - vec3(.72, -.53, -.24), vec3(.09, .10, .07), .03), HULL);
}

// The glass itself is not in the map: it is seen through from the front. From behind it is a
// painted shell, with a groove round its panel.
void addLidShell(inout float d, vec3 lid) {
  vec3 q = lid - vec3(0., .86, -.040);
  float shell = chamferedBox(q, vec3(1.53, .815, .022), .02);
  float groove = abs(max(abs(q.x) - 1.30, abs(q.y) - .62)) - .004 + step(-.012, q.z);
  addPart(d, max(shell, -groove), GLASS_ARM);
}

// The arms that carry the glass, with their cut-outs, corners and seams, and what is fixed to them.
void addGlassArms(inout float d, vec3 lid) {
  vec3 side = mirrorX(lid);
  float arms = chamferedBox(side - vec3(1.60, .84, 0.), vec3(.085, .80, .062), .045);
  vec3 cutOut = vec3(side.x - 1.70, repeat(lid.y - .86, .16, 3.), lid.z);
  arms = max(arms, -chamferedBox(cutOut, vec3(.045, .05, .2), .02));
  arms = min(arms, chamferedBox(side - vec3(1.53, .02, 0.), vec3(.14, .10, .075), .05));
  arms = min(arms, chamferedBox(side - vec3(1.45, 1.69, 0.), vec3(.19, .045, .05), .03));
  float seam = abs(side.x - 1.60) - .004 + step(lid.z, .05) + step(side.y, .2);
  arms = max(arms, -seam);

  vec2 rim = abs(vec2(lid.x, lid.y - .9)) - vec2(1.51, .83);
  float rimLine = max(max(rim.x, rim.y), .004 - (rim.x + rim.y + .18) * .7071);
  arms = min(arms, max(rimLine, abs(lid.z) - .014));
  addPart(d, arms, GLASS_ARM);

  float clampY = repeat(lid.y - .86, .36, 1.);
  addPart(d, chamferedBox(vec3(side.x - 1.60, clampY, lid.z), vec3(.094, .030, .072), .02), DARK_METAL);
  float pipe = max(length(vec2(side.x - 1.655, lid.z - .066)) - .011, abs(lid.y - .80) - .66);
  addPart(d, pipe, COPPER);
  addPart(d, chamferedBox(side - vec3(1.52, 1.737, .0), vec3(.035, .008, .016), .004), SIDE_LAMP);
  addPart(d, chamferedBox(side - vec3(1.535, .88, .066), vec3(.007, .46, .007), .002), LIT_STRIP);
}

// Each row of keys starts a little further right than the one behind it.
float keyRowShift(float row) {
  return row * .05 - .05;
}

// -5 to 5, with 0 in the middle.
float nearestKeyColumn(float x, float row) {
  return clamp(round((x - keyRowShift(row)) / KEY_COLUMN_PITCH), -5., 5.);
}

bool keyIsDown(float row, float column) {
  return abs(uKey - (row * LETTERING_KEYS_PER_ROW + column + 5.)) < .5;
}

bool spaceIsDown() {
  return uKey > KEY_SPACE - 1.;
}

void addKeys(inout float d, vec3 p) {
  const float KEY_TRAVEL = .022;
  vec3 level = levelDeck(p);
  float row = clamp(round((level.z - KEY_FIRST_ROW_Z) / KEY_ROW_PITCH), 0., 2.);
  float column = nearestKeyColumn(p.x, row);
  float pressed = keyIsDown(row, column) ? KEY_TRAVEL : 0.;
  vec3 key = vec3(p.x - keyRowShift(row) - column * KEY_COLUMN_PITCH,
                  level.y + .578 + pressed,
                  level.z - KEY_FIRST_ROW_Z - row * KEY_ROW_PITCH);
  float taper = 1. - clamp((key.y + .03) * 1.8, 0., .12);
  key.xz /= taper;
  addPart(d, roundedBox(key, vec3(.081, .036, .079), .018) * .9, KEY);

  vec3 space = vec3(p.x - .05,
                    level.y + .578 + (spaceIsDown() ? KEY_TRAVEL : 0.),
                    level.z - KEY_FIRST_ROW_Z - 3. * KEY_ROW_PITCH);
  addPart(d, roundedBox(space, vec3(.55, .036, .079), .018), KEY);
  vec3 besideSpace = vec3(abs(p.x - .05) - .80, space.yz);
  addPart(d, roundedBox(besideSpace, vec3(.19, .036, .079), .018), KEY);
}

// Distance from a point in ship space to the ship. Also sets hitMaterial and hitShift.
float map(vec3 p) {
  float d = 9.;

  vec3 deck = enterLayer(p, DECK_SHIFT);
  addDeck(d, deck);
  addWings(d, deck);

  addDrive(d, enterLayer(p, BACK_SHIFT));
  addBelly(d, enterLayer(p, BELLY_SHIFT));
  if (uStack * uInside > .05) {
    addBoard(d, enterLayer(p, BOARD_SHIFT * uInside));
    addDrums(d, enterLayer(p, DRUM_SHIFT * uInside));
  }

  deck = enterLayer(p, DECK_SHIFT);
  addDeckFittings(d, deck);
  addPistons(d, deck);

  vec3 lidLayer = enterLayer(p, LID_SHIFT);
  addHinge(d, lidLayer);
  vec3 lid = toLid(lidLayer);
  if (seenFromBehind > .5) addLidShell(d, lid);
  addGlassArms(d, lid);

  addKeys(d, enterLayer(p, KEYS_SHIFT));

  // The slope of the deck and the cuts overstate the distance, so keep each step shorter.
  return d * .93;
}

// The loop starts at a number the compiler cannot know, so it writes map() out once and not four
// times. That halves the time the whole shader takes to compile.
vec3 surfaceNormal(vec3 p, float e) {
  vec3 sum = vec3(0);
  for (int i = min(int(uTime), 0); i < 4; i++) {
    vec3 way = 2. * vec3(((i + 3) >> 1) & 1, (i >> 1) & 1, i & 1) - 1.;
    sum += way * map(p + way * e);
  }
  return normalize(sum);
}

// 0 in shadow, 1 in full sun.
float sunShadow(vec3 p, vec3 sun) {
  float light = 1.;
  float t = .03;
  for (int i = 0; i < 26; i++) {
    float d = map(p + sun * t);
    light = min(light, 11. * d / t);
    t += clamp(d, .025, .22);
    if (light < .01 || t > 3.6) break;
  }
  light = clamp(light, 0., 1.);
  return light * light * (3. - 2. * light);
}

float ambientOcclusion(vec3 p, vec3 n) {
  float sum = 0.;
  float weight = 1.;
  // Not written out either, as in surfaceNormal().
  for (int i = 1 + min(int(uTime), 0); i < 5; i++) {
    float h = .05 * float(i * i) * .6;
    sum += (h - map(p + n * h)) * weight;
    weight *= .62;
  }
  return clamp(1. - 2.1 * sum, 0., 1.);
}

bool marchShip(Ray ray, out float depth, out float steps) {
  depth = 0.;
  steps = 0.;
  vec3 middle = vec3(0., .15, -.18 - .3 * uStack);
  vec3 halfSize = vec3(1.76 + .8 * uWing, 1.28 + 1.55 * uStack, 1.60 + .5 * uStack);
  vec3 inverse = 1. / ray.dir;
  vec3 a = (middle - halfSize - ray.origin) * inverse;
  vec3 b = (middle + halfSize - ray.origin) * inverse;
  vec3 entries = min(a, b);
  vec3 exits = max(a, b);
  float enter = max(max(entries.x, entries.y), entries.z);
  float leave = min(min(exits.x, exits.y), exits.z);
  if (enter >= leave || leave <= 0.) return false;

  depth = max(enter, 0.);
  for (int i = 0; i < 130; i++) {
    steps += 1.;
    float d = map(ray.origin + ray.dir * depth);
    if (d < .0006 * depth) return true;
    depth += d;
    if (depth > leave) break;
  }
  return false;
}

// ---- What the ship is made of ----

// How a place on the hull changes to the next pixel across and to the next pixel up, for choosing
// the mip level of the lettering.
//
// texture() would work this out itself, but the GPU does so in blocks of 2 x 2 pixels, and inside a
// branch that some pixels of the block do not take the result is undefined. The letters then get
// specks along the edges of the box they are in.
struct Footprint {
  vec2 across;
  vec2 up;
};

struct Surface {
  vec3 at;  // ship space
  vec3 local;  // the same with the shift of its layer taken away
  vec3 level;  // `local` with the slope of the deck undone
  vec3 normal;
  vec3 pixelAcross;  // how `at` changes to the next pixel across
  vec3 pixelUp;
  float depth;  // from the eye
  float occlusion;  // 0 in a deep corner, 1 in the open
  float edge;  // 1 on sharp outer edges, where paint wears off

  vec3 colour;
  vec3 light;  // that it gives off itself
  float gloss;  // power of the sun's highlight
  float shine;  // strength of the sun's highlight
  float mirror;  // how much of its surroundings it reflects
};

// One of the plates the hull is covered in.
struct Panel {
  float height;
  float tone;  // 0 to 1, different for each plate
  float seam;  // distance to its edge
};

vec2 faceCoords(vec3 p, vec3 n) {
  vec3 a = abs(n) * vec3(1., 1.06, 1.13);
  return a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy;
}

// Seams, bolts and slots: a height the light reacts to, and a tone for each panel.
Panel hullPanel(vec2 uv, float seed) {
  const vec2 PER_UNIT = vec2(1.9, 2.6);
  vec2 g = uv * PER_UNIT + seed;
  vec2 cell = floor(g);
  vec2 f = fract(g);
  float split = hash1(dot(cell, vec2(12.7, 31.1)) + seed);
  bool halvedAcross = split < .38;
  bool halvedUp = !halvedAcross && split < .62;
  if (halvedAcross) {
    f.x *= 2.;
    cell.x += .5 * step(1., f.x);
    f.x = fract(f.x);
  } else if (halvedUp) {
    f.y *= 2.;
    cell.y += .5 * step(1., f.y);
    f.y = fract(f.y);
  }

  vec2 size = vec2(1. / PER_UNIT.x, 1. / PER_UNIT.y) * vec2(halvedAcross ? .5 : 1., halvedUp ? .5 : 1.);
  vec2 inset = min(f, 1. - f) * size;
  float seam = min(inset.x, inset.y);
  float tone = hash1(dot(cell, vec2(7.3, 19.7)) + seed);

  float height = -.9 * smoothstep(.0075, .003, seam);
  if (tone > .35) {
    float bolt = length(inset - .028);
    float boltSlot = smoothstep(.0022, .0012, abs(inset.x - inset.y)) * step(bolt, .0055);
    height += .5 * smoothstep(.0085, .0055, bolt) - .45 * boltSlot;
  }
  if (tone > .86 && inset.x > .05 && inset.y > .04) {
    float louvre = abs(fract(f.y * size.y / .022) - .5);
    height -= smoothstep(.30, .16, louvre);
  }
  return Panel(height, tone, seam);
}

float hullHeight(vec3 p, vec3 n, bool isLid, float seed) {
  return hullPanel(faceCoords(isLid ? toLid(p) : p, n), seed).height;
}

// `q` runs from -1 to 1 over the part of the row that starts at `left` and is `width` wide, and
// `pixel` is how q changes from one pixel to the next.
float lettering(vec2 q, float left, float width, float row, Footprint pixel) {
  vec2 uv = vec2(left + (q.x * .5 + .5) * width, (q.y * .5 + .5 + row) / LETTERING_ROWS);
  vec2 scale = vec2(width, 1. / LETTERING_ROWS) * .5;
  return textureGrad(uLettering, uv, pixel.across * scale, pixel.up * scale).r;
}

// Text painted flat on the hull. `pixel` is how p changes from one pixel to the next.
float paintedText(vec2 p, vec2 middle, vec2 halfSize, float left, float width, float row, Footprint pixel) {
  vec2 q = (p - middle) / halfSize;
  if (max(abs(q.x), abs(q.y)) >= 1.) return 0.;
  return lettering(q, left, width, row, Footprint(pixel.across / halfSize, pixel.up / halfSize));
}

float stripeAt(float x) {
  float fromStripe = abs(x) - 1.27;
  if (abs(fromStripe) < .055) return PAINT_ACCENT;
  if (fromStripe > .075 && fromStripe < .10) return PAINT_BLACK;
  return PAINT_CREAM;
}

float bodyPaint(Surface s) {
  vec2 q = abs(s.level.xz - vec2(0., .245)) - vec2(1.15, .455);
  float outsideKeyWell = max(q.x, q.y);
  float x = abs(s.local.x);
  float paint = stripeAt(s.local.x);
  if (x > 1.98) paint = PAINT_ACCENT;
  if (s.normal.y > .5 && s.level.y > -.63 && outsideKeyWell < 0.) paint = PAINT_BLACK;
  if (abs(s.normal.y) < .5 && s.level.y < -.70 && s.local.z > -.3) paint = PAINT_BLACK;
  bool belly = s.local.y < -.81;
  bool roundDrive = s.local.z < -.955 && abs(s.local.y + .687) < .075 && x < 1.56;
  if (belly || roundDrive) paint = PAINT_BLACK;
  return paint;
}

// The name on the lid, lit like the badge on a laptop.
void paintLidName(inout Surface s, vec3 lid, vec3 cream) {
  vec2 plate = abs(vec2(lid.x, lid.y - .86)) - vec2(1.10, .150);
  if (max(max(plate.x, plate.y), (plate.x + plate.y + .07) * .7071) < 0.) {
    s.colour = vec3(.016);
    s.mirror = .9;
  }
  const vec2 NAME_HALF = vec2(.94, .092);
  vec2 q = vec2(-lid.x, .86 - lid.y) / NAME_HALF;
  if (max(abs(q.x), abs(q.y) * 1.15) < 1.) {
    vec3 lidAcross = toLid(s.local + s.pixelAcross) - lid;
    vec3 lidUp = toLid(s.local + s.pixelUp) - lid;
    float ink = lettering(q, 0., 1., 4., Footprint(-lidAcross.xy / NAME_HALF, -lidUp.xy / NAME_HALF));
    s.light = mix(uAccent, vec3(1), .45) * ink * 1.5 * uScreenLight;
    s.colour = mix(s.colour, cream, ink * .9);
  }
}

void paintDeckDetails(inout Surface s, vec3 letterColour, float scuffs) {
  vec3 p = s.local;
  vec3 q = s.level;
  float up = s.normal.y;
  vec2 fromBehind = vec2(-p.x, -p.z);
  Footprint pixel = Footprint(s.pixelAcross.xz, s.pixelUp.xz);
  Footprint pixelFromBehind = Footprint(-pixel.across, -pixel.up);

  if (up > .9) {
    float ink = mix(.55, .9, step(.22, scuffs));
    float name = paintedText(q.xz, vec2(-.86, 1.09), vec2(.40, .036), 0., 1., 4., pixel);
    float shipNumber = paintedText(q.xz, vec2(.93, 1.05), vec2(.30, .075), 0., .5, 5., pixel);
    // These two are read from behind the ship.
    float hotSurface = paintedText(fromBehind, vec2(.98, .86), vec2(.26, .030), .5, .5, 5., pixelFromBehind);
    float keepClear = paintedText(fromBehind, vec2(-.98, .86), vec2(.26, .030), 0., .5, 6., pixelFromBehind);
    s.colour = mix(s.colour, letterColour, name * ink);
    s.mirror *= 1. - .5 * name;
    s.colour = mix(s.colour, letterColour, shipNumber * ink);
    s.colour = mix(s.colour, letterColour, hotSurface * ink);
    s.colour = mix(s.colour, letterColour, keepClear * ink);
  }

  bool touchpad = up > .6 && abs(q.z - .99) < .225 && abs(p.x) < .51 && q.y < -.571;
  if (touchpad) {
    s.colour = vec3(.022);
    s.mirror = .75;
    s.gloss = 160.;
    vec2 edge = abs(vec2(p.x, q.z - .99)) - vec2(.498, .208);
    s.light = uAccent * .8 * smoothstep(.004, .0, abs(max(edge.x, edge.y) + .012)) * uScreenLight;
    bool splitBetweenButtons = abs(p.x) < .0025 && q.z > 1.12;
    if (splitBetweenButtons) s.colour *= .2;
  }

  bool underKeys = q.y < -.60 && q.y > -.64 && up > .5 && abs(p.x) < 1.09 && abs(q.z - .245) < .385;
  if (underKeys) {
    s.colour = vec3(.006);
    s.light = uAccent * .17 * uScreenLight;
    s.mirror = .2;
  }
}

// Painted plates: the body of the ship, and the arms and shell of the lid.
void paintHull(inout Surface s, bool isLid) {
  const float STEP = .0022;
  vec3 p = isLid ? toLid(s.local) : s.local;
  vec3 n = s.normal;
  float seed = isLid ? 9.1 : 2.7;
  bool isLidBack = isLid && p.z < -.015 && seenFromBehind > .5 && abs(p.x) < 1.531;

  Panel panel = Panel(0., .55, 1.);
  if (!isLidBack) {
    panel = hullPanel(faceCoords(p, n), seed);
    vec3 across = abs(n.y) > .7 ? vec3(1, 0, 0) : normalize(cross(vec3(0, 1, 0), n));
    vec3 up = cross(n, across);
    float riseAcross = hullHeight(s.local + across * STEP, n, isLid, seed) - panel.height;
    float riseUp = hullHeight(s.local + up * STEP, n, isLid, seed) - panel.height;
    float nearness = smoothstep(3.2, .9, s.depth * (.6 + s.depth * .0018));
    s.normal = normalize(n - (across * riseAcross + up * riseUp) * .34 * (.35 + .65 * nearness));
  }

  float blotches = valueNoise(s.local * vec3(9., 9., 9.));
  float scratches = smoothstep(.80, .92, valueNoise(s.local * vec3(5., 60., 190.))) * step(.45, blotches);
  float scuffs = valueNoise(s.local * vec3(31., 31., 27.));
  float drips = valueNoise(s.local * vec3(26., 26., 2.2) + 3.);

  float paint;
  if (!isLid) paint = bodyPaint(s);
  else if (isLidBack) paint = stripeAt(p.x);
  else paint = p.y > 1.58 || abs(p.y - .86) < .055 ? PAINT_ACCENT : PAINT_BLACK;

  vec3 cream = CREAM_PAINT * (.90 + .16 * panel.tone);
  if (paint == PAINT_CREAM) {
    s.colour = cream;
    s.mirror = .34;
    s.gloss = 120.;
  } else if (paint == PAINT_BLACK) {
    s.colour = mix(vec3(.020, .020, .024), vec3(.036, .034, .038), panel.tone);
    s.mirror = .8;
    s.gloss = 220.;
  } else {
    s.colour = ACCENT_PAINT * (.9 + .2 * panel.tone);
    s.mirror = .5;
    s.gloss = 220.;
  }
  s.shine = .7;

  float worn = clamp(smoothstep(.30, .75, s.edge * (.35 + scuffs) + scratches * .30), 0., 1.) * (isLidBack ? .35 : 1.);
  vec3 bareMetal = paint == PAINT_BLACK ? vec3(.24, .23, .22) : vec3(.075, .07, .068);
  s.colour = mix(s.colour, bareMetal, worn * .85);
  s.mirror = mix(s.mirror, .7, worn);

  if (paint != PAINT_BLACK) {
    float grime = smoothstep(.035, .0, panel.seam) * .30 +
                  smoothstep(.50, .95, drips) * .22 * smoothstep(.3, .7, blotches) +
                  (1. - s.occlusion) * .45;
    if (isLidBack) grime *= .4;
    s.colour *= 1. - grime * vec3(.75, .85, 1.);
  }

  float seam = smoothstep(.0075, .0028, panel.seam);
  s.colour *= 1. - .8 * seam;
  s.mirror *= 1. - .8 * seam;

  if (isLidBack) paintLidName(s, p, cream);
  if (!isLid) paintDeckDetails(s, paint == PAINT_BLACK ? cream : vec3(.03), scuffs);
}

void paintKeys(inout Surface s) {
  float x = s.local.x;
  float z = s.level.z - KEY_FIRST_ROW_Z;
  float row = clamp(round(z / KEY_ROW_PITCH), 0., 3.);
  float column = nearestKeyColumn(x, row);
  bool spaceRow = row > 2.5;
  bool isSpace = spaceRow && abs(x - .05) < .58;
  bool isLeftmost = !spaceRow && column < -4.5;
  bool isEnter = row == 1. && column > 4.5;
  bool besideSpace = spaceRow && abs(x - .05) > .58;
  bool isAccent = isLeftmost || isEnter || besideSpace;
  bool isDown = !spaceRow && keyIsDown(row, column) || isSpace && spaceIsDown();
  bool isTop = s.normal.y > .6;

  s.colour = isAccent ? ACCENT_PAINT : vec3(.028, .028, .032);
  s.colour *= 1. + s.edge * .9;
  s.mirror = .42;
  s.gloss = 70.;
  s.shine = .45;

  const float CAP_HALF = .066;
  vec2 cap = vec2(x - keyRowShift(row) - column * KEY_COLUMN_PITCH, z - row * KEY_ROW_PITCH) / CAP_HALF;
  if (!spaceRow && isTop && max(abs(cap.x), abs(cap.y)) < 1.) {
    const float WIDTH = 1. / LETTERING_KEYS_PER_ROW;
    Footprint pixel = Footprint(s.pixelAcross.xz / CAP_HALF, s.pixelUp.xz / CAP_HALF);
    float ink = lettering(cap, (column + 5.) * WIDTH, WIDTH, row, pixel);
    float brightness = isDown ? 2.6 : isAccent ? 0. : .85;
    s.light = mix(uAccent, vec3(1), .35) * ink * brightness * uScreenLight;
    s.colour *= 1. - .95 * ink;
  }
  if (isDown) s.light += uAccent * .35;
  if (spaceRow && isTop && abs(x - .05) < .16 && abs(z - 3. * KEY_ROW_PITCH) < .006)
    s.light = uAccent * .9 * uScreenLight;
}

// Tracks on the board, with light that runs along them.
void paintBoard(inout Surface s) {
  s.colour = vec3(.012, .03, .028);
  s.mirror = .5;
  vec2 g = s.local.xz * vec2(9., 9.);
  vec2 f = fract(g);
  float seed = hash1(dot(floor(g), vec2(5.3, 17.7)));
  bool runsAlongZ = seed < .5;
  float fromTrack = abs((runsAlongZ ? f.x : f.y) - .5);
  float onTrack = runsAlongZ ? f.y : f.x;
  float spark = smoothstep(.12, .0, abs(fract(uTime * .35 + seed * 3.) - onTrack));
  s.light = uAccent * smoothstep(.07, .02, fromTrack) * step(.35, fract(seed * 7.)) * step(.5, s.normal.y) *
            (.10 + .9 * spark) * uScreenLight;
}

void paintDeckLight(inout Surface s) {
  int index = int(nearestDeckLight(s.local.x));
  bool isOn = (int(uLights) >> index & 1) == 1;
  s.colour = vec3(.03);
  s.light = uAccent * (isOn ? 3.2 : .10) * uScreenLight;
}

void paintSurface(inout Surface s, float material) {
  s.colour = vec3(.013, .013, .016);
  s.light = vec3(0.);
  s.gloss = 260.;
  s.shine = .9;
  s.mirror = 1.;

  if (material == HULL || material == GLASS_ARM) {
    paintHull(s, material == GLASS_ARM);
  } else if (material == KEY) {
    paintKeys(s);
  } else if (material == CHIP) {
    s.colour = vec3(.03, .03, .034);
    s.gloss = 120.;
  } else if (material == LIT_STRIP) {
    s.light = mix(uAccent, vec3(1), .25) * 2.0 * uScreenLight;
  } else if (material == DARK_METAL) {
    s.colour = mix(vec3(.035, .034, .036), vec3(.3, .29, .27), s.edge * .4);
    s.gloss = 140.;
    s.mirror = .7;
  } else if (material == COPPER) {
    s.colour = vec3(.46, .25, .10);
    s.gloss = 190.;
    s.shine = 1.3;
    s.mirror = .8;
  } else if (material == DRIVE) {
    s.colour = vec3(.03);
    s.mirror = .3;
    s.light = mix(uAccent * .30 * uScreenLight, vec3(1., .62, .32) * 5., uBurn);
  } else if (material == TAIL_LAMP) {
    s.colour = vec3(.1, .01, .01);
    float blink = .35 + 2.4 * step(.5, fract(uTime * .6));
    s.light = vec3(1., .07, .03) * blink * step(.35, fract(s.local.x * 23.));
  } else if (material == SIDE_LAMP) {
    // Red on one side and green on the other, as on boats and aircraft.
    s.light = (s.local.x < 0. ? vec3(1., .09, .05) : vec3(.08, 1., .35)) * 1.9;
  } else if (material == DECK_LIGHT) {
    paintDeckLight(s);
  } else if (material == BOARD) {
    paintBoard(s);
  } else if (material == DRUM) {
    s.colour = vec3(.10, .10, .11);
    s.gloss = 200.;
    s.shine = 1.2;
    s.mirror = .9;
  }
}

// What the glass shows, seen as a blurred reflection in a glossy surface.
vec3 screenReflection(vec3 at, vec3 dir, float strength) {
  vec3 screenN = screenNormal();
  float facing = dot(dir, screenN);
  float t = dot(uScreenAt - at, screenN) / facing;
  if (facing >= 0. || t <= 0.) return vec3(0.);
  vec3 h = at + dir * t - uScreenAt;
  vec2 q = vec2(dot(h, uScreenRight), dot(h, uScreenUp)) / uScreenHalf;
  if (max(abs(q.x), abs(q.y)) >= 1.) return vec3(0.);
  return textureLod(uGlass, vec2(q.x, -q.y) * .5 + .5, 2.5).rgb * strength;
}

vec3 lightSurface(Surface s, Ray ray) {
  vec3 n = s.normal;
  float ao = s.occlusion;
  vec3 toEye = -ray.dir;
  vec3 sun = normalize(toShip(uSun));
  vec3 planetDir = normalize(toShip(planetCentre));

  float sunFacing = max(dot(n, sun), 0.);
  float shadow = sunFacing > 0. ? sunShadow(s.at + n * .006, sun) : 0.;
  vec3 light = vec3(1., .88, .74) * 2.5 * sunFacing * shadow;

  float planetFacing = pow(.5 + .5 * dot(n, planetDir), 1.7);
  vec3 planetTint = mix(planetDark, planetMid, .6);
  float planetGrey = dot(planetTint, vec3(.34));
  planetTint = mix(planetTint, vec3(planetGrey), .75 * seenFromBehind) * (1.5 - .6 * seenFromBehind);
  light += planetTint * planetFacing * ao * 1.25;

  // A soft lamp near the camera, so that the back of the ship is not a black shape.
  float lampFacing = max(dot(n, normalize(toEye + vec3(.3, .6, 0.))), 0.);
  light += vec3(1., .97, .93) * seenFromBehind * .75 * pow(lampFacing, 2.) * ao;
  light += mix(vec3(.05, .07, .12), planetLight * .18, .4) * ao * (.6 + .4 * n.y);

  // From the closest point of the glass
  vec3 fromScreen = s.at - uScreenAt;
  vec3 toGlass = uScreenAt + uScreenRight * clamp(dot(fromScreen, uScreenRight), -1.2, 1.2) +
                 uScreenUp * clamp(dot(fromScreen, uScreenUp), -.6, .6) - s.at;
  float glassDistSquared = dot(toGlass, toGlass);
  toGlass = normalize(toGlass);
  light += uGlow * uScreenLight * max(dot(n, toGlass) * .8 + .2, 0.) * max(-dot(toGlass, screenNormal()) + .35, 0.) *
           1.1 / (glassDistSquared * 2.2 + .28) * ao;

  if (uPulse.w > 0.) {
    vec3 toPulse = uPulse.xyz - s.at;
    float distSquared = dot(toPulse, toPulse);
    light += mix(uAccent, vec3(1), .3) * uPulse.w * max(dot(n, toPulse / sqrt(distSquared)) * .7 + .3, 0.) * .55 /
             (distSquared * 3. + .05) * ao;
  }

  vec3 halfway = normalize(sun + toEye);
  float eyeFacing = max(dot(n, toEye), 0.);
  float fresnel = .045 + .955 * pow(1. - eyeFacing, 5.);
  vec3 reflected = reflect(ray.dir, n);

  vec3 colour = s.colour * light + s.light +
                vec3(1., .9, .78) * pow(max(dot(n, halfway), 0.), s.gloss) * s.shine * 2.6 * shadow * (s.gloss * .012 + .35);
  colour += sky(toWorld(reflected), false) * (fresnel * 1.5 + .06) * s.mirror * (ao * .75 + .25);
  colour += mix(planetMid, vec3(1), .3) * pow(1. - eyeFacing, 3.5) * (.15 + .85 * max(dot(n, sun) * .5 + .5, 0.)) * .34 *
            ao * s.mirror;
  colour += screenReflection(s.at, reflected, (fresnel * 2. + .10) * s.mirror * uScreenLight * ao);
  return colour;
}

vec3 shadeShip(Ray ray, float depth, vec3 pixelAcross, vec3 pixelUp) {
  Surface s;
  s.depth = depth;
  s.at = ray.origin + ray.dir * depth;
  s.pixelAcross = pixelAcross;
  s.pixelUp = pixelUp;
  s.normal = surfaceNormal(s.at, .0010);

  // The samples for the normal have moved hitMaterial and hitShift, so ask again at the point.
  map(s.at);
  float material = hitMaterial;
  s.local = s.at - hitShift;
  s.level = levelDeck(s.local);

  s.occlusion = ambientOcclusion(s.at, s.normal);
  s.edge = smoothstep(.004, .0105, .012 + map(s.at - s.normal * .012));
  paintSurface(s, material);
  return lightSurface(s, ray);
}

// ---- Drawn over the ship and the sky ----

float rockDistance(vec3 p, float seed) {
  return length(p) - .62 - .42 * valueNoise(p * 1.7 + seed) - .16 * valueNoise(p * 4.3 + seed) - .05 * valueNoise(p * 11.);
}

void drawRock(vec4 rock, vec3 dir, inout vec3 colour, inout float depth, inout bool solid) {
  float size = rock.w;
  if (size <= 0.) return;
  vec3 fromRock = uEye - rock.xyz;
  float b = dot(fromRock, dir);
  float q = b * b - dot(fromRock, fromRock) + size * size * 1.7;
  if (q < 0. || b > 0.) return;
  q = sqrt(q);
  float t = max(-b - q, 0.);
  float leave = -b + q;
  if (t > depth) return;

  float seed = rock.x * 3. + floor(rock.x + 9.) * 7.;
  float angle = uTime * .5 + seed;
  mat2 tumble = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
  float d = 1.;
  vec3 p;
  for (int i = 0; i < 26; i++) {
    p = (fromRock + dir * t) / size;
    p.xz = tumble * p.xz;
    d = rockDistance(p, seed);
    if (d < .004 || t > leave) break;
    t += d * size * .8;
  }
  if (d > .02 || t > depth) return;

  vec2 e = vec2(.03, 0.);
  vec3 n = normalize(vec3(rockDistance(p + e.xyy, seed), rockDistance(p + e.yxy, seed), rockDistance(p + e.yyx, seed)) - d);
  n.xz = n.xz * tumble;
  float sunFacing = max(dot(n, normalize(uSun)), 0.);
  float grain = valueNoise(p * 7.);
  vec3 light = sunFacing * vec3(1., .86, .7) * 3.4 + planetMid * .5 * pow(.5 - .5 * n.z, 2.) + vec3(.05, .06, .09);
  vec3 rim = mix(planetMid, vec3(1), .4) * pow(1. - max(dot(n, -dir), 0.), 3.) * (.25 + sunFacing) * .8;
  vec3 lit = vec3(.17, .13, .11) * (.45 + grain) * light + rim;
  colour = mix(lit, vec3(.012, .012, .016), smoothstep(40., 105., t));
  depth = t;
  solid = true;
}

// Beads of light along the flame, and a glow round the nozzle when seen from behind.
void drawPlume(Ray ray, float depth, inout vec3 colour) {
  const float HALF_WIDTH = .95;
  float sum = 0.;
  // Squeezed in x, so that round beads become as wide as the drive.
  vec3 squeeze = vec3(.12 / HALF_WIDTH, 1., 1.);
  vec3 origin = ray.origin * squeeze;
  vec3 dir = ray.dir * squeeze;
  for (int i = 0; i < 18; i++) {
    float along = float(i) / 17.;
    vec3 toBead = vec3(0., -.687, -1.0 - along * 3.2) * squeeze - origin;
    float t = max(dot(toBead, dir) / dot(dir, dir), 0.);
    if (t > depth) continue;
    float miss = length(toBead - dir * t);
    float width = mix(.050, .19, along);
    sum += exp(-miss * miss / (width * width)) * (1. - along) * (1. - along) * (.86 + .14 * sin(uTime * 70. + along * 24.));
  }

  vec3 toNozzle = vec3(0., -.687, -1.0) - ray.origin;
  float t = dot(toNozzle, ray.dir);
  if (t < depth + .3 && t > 0.) {
    vec3 q = toNozzle - ray.dir * t;
    float miss = length(vec2(max(abs(q.x) - HALF_WIDTH * .9, 0.), q.y));
    sum += smoothstep(0., .9, normalize(toNozzle).z) * (.007 / (miss * miss + .007) + .10 * exp(-miss * 2.2));
  }
  vec3 flame = mix(vec3(1., .5, .2), vec3(1., .9, .8), clamp(sum * .35, 0., 1.));
  colour += (flame * sum * .6 + planetMid * sum * .12) * uBurn;
}

// To turn, one side fires backwards and the other sideways.
void drawJets(Ray ray, float depth, inout vec3 colour) {
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? 1. : -1.;
    bool firesBack = uJets * side > 0.;
    vec3 nozzle = firesBack ? vec3(side * 1.42, -.69, -1.) : vec3(side * 1.58, -.70, -.64);
    vec3 dir = firesBack ? vec3(0., 0., -1.) : vec3(side, 0., 0.);
    float sum = 0.;
    for (int k = 0; k < 6; k++) {
      float along = float(k) / 5.;
      vec3 toBead = nozzle + dir * along * .75 - ray.origin;
      float t = max(dot(toBead, ray.dir), 0.);
      if (t > depth) continue;
      float miss = length(toBead - ray.dir * t);
      float width = mix(.035, .17, along);
      sum += exp(-miss * miss / (width * width)) * (1. - along);
    }
    colour += vec3(.85, .9, 1.) * sum * .35 * min(abs(uJets), 1.);
  }
}

// Reflections on the front of the glass. Returns how much of the pixel is glass.
float drawGlass(Ray ray, float depth, inout vec3 colour) {
  vec3 n = screenNormal();
  float facing = dot(ray.dir, n);
  float t = dot(uScreenAt - ray.origin, n) / facing;
  if (t <= 0. || t >= depth || facing >= 0.) return 0.;

  vec3 h = ray.origin + ray.dir * t - uScreenAt;
  vec2 q = vec2(dot(h, uScreenRight), dot(h, uScreenUp));
  vec2 k = abs(q) - uScreenHalf;
  float edge = max(max(k.x, k.y), (k.x + k.y + .16) * .7071);
  if (edge >= 0.) return 0.;

  float fresnel = .03 + .97 * pow(1. - abs(facing), 5.);
  float smears = .65 + .7 * valueNoise(vec3(q * vec2(3., 7.), 2.));
  colour += sky(toWorld(reflect(ray.dir, n)), false) * fresnel * .9 * smears;
  colour += mix(uGlow, vec3(1), .4) * smoothstep(.006, .0, abs(edge + .03)) * .03 * uScreenLight;
  return .5 + .5 * smoothstep(.0, -.012, edge);
}

// The travelling light still shows, faintly, through whatever it is behind.
void drawPulse(Ray ray, float depth, inout vec3 colour) {
  for (int i = 0; i < 9; i++) {
    float along = float(i) / 8.;
    vec3 toBead = mix(uPulse.xyz, uPulseTail.xyz, along) - ray.origin;
    float t = dot(toBead, ray.dir);
    float miss = length(toBead - ray.dir * t);
    float width = mix(.07, .03, along);
    float glow = exp(-miss * miss / (width * width)) * 1.6 + .2 * exp(-miss * 6.);
    colour += mix(vec3(1), uAccent, .2 + .7 * along) * uPulse.w * (1. - along) * glow * (t > depth + .05 ? .25 : 1.);
  }
}

// How the picture is worked out: brighter where the ray took more steps, tinted by the normals.
vec3 mathsView(Ray ray, float depth, float steps, bool solid) {
  float effort = clamp(steps / 70., 0., 1.);
  vec3 colour = mix(vec3(.004, .006, .012), uAccent, effort * effort * 1.1);
  colour = mix(colour, vec3(1., .95, .85), smoothstep(.55, 1., effort));
  if (solid) {
    vec3 n = surfaceNormal(ray.origin + ray.dir * depth, .002);
    float rim = pow(1. - max(dot(n, -ray.dir), 0.), 2.);
    colour += (n * .5 + .5) * vec3(.10, .12, .2) + rim * uAccent * .5;
  } else {
    float contour = abs(fract(steps * .25) - .5);
    colour += uAccent * .05 * smoothstep(.1, .0, contour);
  }
  return colour;
}

vec3 toneMap(vec3 c) {
  c *= .82;
  return clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);
}

Ray eyeRay() {
  vec2 p = vClip * vec2(uResolution.x / uResolution.y, 1.);
  vec3 forward = normalize(uTarget - uEye);
  vec3 right = normalize(cross(forward, vec3(sin(uRoll), cos(uRoll), 0.)));
  vec3 up = cross(right, forward);
  vec3 worldDir = normalize(p.x * right + p.y * up + uFov * forward);
  return Ray(toShip(uEye), toShip(worldDir), worldDir);
}

void main() {
  loadWorld();
  Ray ray = eyeRay();
  seenFromBehind = step(0., dot(ray.dir, screenNormal()));

  float depth;
  float steps;
  vec3 colour;
  bool solid = marchShip(ray, depth, steps);
  // Taken here for every pixel, because inside the branch their result is undefined.
  vec3 at = ray.origin + ray.dir * depth;
  vec3 pixelAcross = dFdx(at);
  vec3 pixelUp = dFdy(at);
  if (solid) {
    colour = shadeShip(ray, depth, pixelAcross, pixelUp);
  } else {
    colour = sky(ray.worldDir, true);
    depth = FAR;
  }

  for (int i = 0; i < 8; i++) drawRock(uRocks[i], ray.worldDir, colour, depth, solid);
  if (uBurn > .01) drawPlume(ray, depth, colour);
  if (abs(uJets) > .02) drawJets(ray, depth, colour);
  float glass = drawGlass(ray, depth, colour);
  if (uPulse.w > 0.) drawPulse(ray, depth, colour);

  if (vClip.x < uXray) {
    colour = mathsView(ray, depth, steps, solid);
    glass = 0.;
  }
  fragColour = vec4(sqrt(toneMap(colour)), glass);
}
