// Paints a planet once into two maps, which the scene shader then wraps round a ball.
// u is longitude and v is latitude, so the maps are twice as wide as they are high.

uniform vec2 uSize;  // of the whole map in pixels, also when only a strip of it is drawn
uniform float uKind;
uniform vec3 uDark;
uniform vec3 uMid;
uniform vec3 uLight;
uniform vec3 uStormAt;  // direction from the planet's centre, in the space of `p` in main()

layout(location = 0) out vec4 outColour;  // rgb: square root of the colour, a: height
layout(location = 1) out vec4 outExtra;  // r: cloud, g: glow, b: gloss

#include "noise.glsl"

const float GAS_GIANT = 0.;
const float LIVING_WORLD = 1.;
const float STORMY_GAS_GIANT = 2.;
const float HOT_ROCK = 3.;
const float PALE_GAS_GIANT = 4.;
// Any other kind is painted as ice.

struct Ground {
  vec3 colour;
  float height;
  float cloud;
  float glow;
  float gloss;
};

float fractalNoise(vec3 p) {
  float amount = .5;
  float sum = 0.;
  for (int i = 0; i < 8; i++) {
    sum += amount * valueNoise(p);
    p = p * 2.03 + 7.1;
    amount *= .52;
  }
  return sum;
}

// Close to 1 along sharp lines, for hills and canyons.
float ridgedNoise(vec3 p) {
  float amount = .5;
  float sum = 0.;
  for (int i = 0; i < 6; i++) {
    sum += amount * (1. - abs(2. * valueNoise(p) - 1.));
    p = p * 2.1 + 3.7;
    amount *= .5;
  }
  return sum;
}

// Round holes with raised rims. x: height, y: bright rays thrown from the newest ones.
vec2 craters(vec3 p, float frequency) {
  vec3 q = p * frequency;
  vec3 middle = floor(q);
  vec2 sum = vec2(0.);
  for (int i = 0; i < 27; i++) {
    vec3 cell = middle + vec3(i % 3, (i / 3) % 3, i / 9) - 1.;
    float seed = hash3(cell + frequency);
    if (seed < .45) continue;
    vec3 centre = cell + vec3(hash3(cell + 3.1), hash3(cell + 5.7), hash3(cell + 9.2));
    float size = .12 + .42 * pow(hash3(cell + 11.), 3.);
    float d = length(q - centre) / size;
    if (d < 2.6) {
      sum.x += (d < 1. ? -1. + 1.5 * d * d : .5 * exp(-(d - 1.) * 3.5)) * size;
      sum.y += step(.93, seed) * exp(-d * 1.1) * size * 2.;
    }
  }
  return sum;
}

vec3 rotateAbout(vec3 p, vec3 axis, float angle) {
  return p * cos(angle) + cross(axis, p) * sin(angle) + axis * dot(axis, p) * (1. - cos(angle));
}

// Bands pulled into curls, with storms that turn.
Ground paintGasGiant(vec3 p, vec3 storm, float fromStorm) {
  bool pale = uKind == PALE_GAS_GIANT;
  float stormSize = uKind == STORMY_GAS_GIANT ? .30 : uKind == GAS_GIANT ? .13 : .0;
  vec3 q = p;
  if (stormSize > 0.) q = rotateAbout(p, storm, 5.5 * exp(-fromStorm * fromStorm / (stormSize * stormSize * .5)));
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    vec3 centre = normalize(vec3(sin(k * 2.4 + 1.), (hash1(k + 2.) - .5) * 1.3, cos(k * 2.4 + 1.)));
    float d = length(p - centre);
    q = rotateAbout(q, centre, 3. * exp(-d * d * (150. + 200. * hash1(k))));
  }

  float turbulence = pale ? .35 : 1.;
  vec3 warp = vec3(fractalNoise(q * vec3(3., 8., 3.)),
                   fractalNoise(q * vec3(3., 8., 3.) + 9.),
                   fractalNoise(q * vec3(7., 20., 7.) + 4.)) - .5;
  float y = q.y + (warp.x * .10 + warp.z * .035) * turbulence;
  float bandCount = pale ? 22. : 11.;
  // The kind is a seed here: another number would give other bands.
  float bands = fractalNoise(vec3(y * bandCount, warp.y * 1.6 * turbulence, uKind)) * .75 +
                .25 * fractalNoise(vec3(y * bandCount * 4., warp.x * 3. * turbulence, 2.));
  float fine = fractalNoise(q * vec3(5., 60., 5.) + warp * 7. * turbulence);

  Ground ground;
  vec3 colour = mix(uDark, uMid, smoothstep(.27, .62, bands));
  float lightBands = smoothstep(.52, .74, fractalNoise(vec3(y * bandCount * 1.3 + 4., warp.z * 2., 7.)));
  colour = mix(colour, uLight, lightBands * .8);
  colour *= .72 + .6 * fine;
  if (stormSize > 0.) {
    float inStorm = smoothstep(stormSize * .62, stormSize * .30, fromStorm + warp.z * .05);
    vec3 stormColour = mix(uLight, uMid, smoothstep(.35, .65, fractalNoise(q * vec3(14., 30., 14.))));
    colour = mix(colour, stormColour, inStorm * .75);
    colour *= 1. - .45 * exp(-pow((fromStorm - stormSize * .62) / .03, 2.));
  }
  if (pale) colour = mix(colour, uLight, .35 * smoothstep(.55, .95, abs(p.y)));

  ground.colour = colour;
  ground.height = .5 + (bands - .5) * .25 + (fine - .5) * .15;
  ground.cloud = 0.;
  ground.glow = smoothstep(.70, .86, fractalNoise(q * 9. + 3.)) * smoothstep(.35, .6, bands);
  ground.gloss = 0.;
  return ground;
}

// Sea, coast, hills, cloud, and a light for each town.
Ground paintLivingWorld(vec3 p, vec3 storm, float fromStorm) {
  const float SEA_LEVEL = .515;
  vec3 warp = vec3(fractalNoise(p * 2.2 + 1.), fractalNoise(p * 2.2 + 5.), fractalNoise(p * 2.2 + 8.)) - .5;
  float height = fractalNoise(p * 1.7 + warp * 1.7 + 2.6) + .10 * (ridgedNoise(p * 7. + warp) - .5);
  float isLand = smoothstep(SEA_LEVEL - .004, SEA_LEVEL + .006, height);
  float aboveSea = (height - SEA_LEVEL) * 6.;

  vec3 land = mix(uMid * .62, uMid * vec3(1.05, .78, .62),
                  smoothstep(.0, .35, aboveSea + (fractalNoise(p * 14.) - .5) * .6));
  land = mix(land, uLight, smoothstep(.62, .95, aboveSea + (fractalNoise(p * 20.) - .5) * .5));
  land *= .6 + .8 * fractalNoise(p * 42.);
  vec3 water = mix(uDark * .55, uDark * 1.5 + uMid * .10, smoothstep(SEA_LEVEL - .10, SEA_LEVEL, height));

  Ground ground;
  ground.colour = mix(water, land, isLand);
  float polarIce = smoothstep(.86, .93, abs(p.y) + (fractalNoise(p * 9.) - .5) * .16);
  ground.colour = mix(ground.colour, uLight, polarIce);
  ground.height = isLand * (.35 + clamp(aboveSea, 0., 1.) * .45 + .2 * ridgedNoise(p * 16.));
  ground.gloss = 1. - isLand;

  vec3 q = rotateAbout(p, storm, 2.2 * exp(-fromStorm * fromStorm * 9.));
  float cloud = fractalNoise(q * vec3(2.6, 4.4, 2.6) + warp * 2.4 + 11.);
  ground.cloud = smoothstep(.50, .74, cloud + (fractalNoise(q * 17.) - .5) * .30);

  vec3 g = p * 95.;
  float settled = smoothstep(.46, .62, fractalNoise(p * 6. + 20.)) * isLand * (1. - smoothstep(.5, .9, aboveSea));
  float town = step(1. - settled * .42, hash3(floor(g))) * smoothstep(.62, .1, length(fract(g) - .5));
  ground.glow = town + settled * .12 * fractalNoise(p * 60.);
  return ground;
}

// Old holes, long canyons, and heat showing through the cracks.
Ground paintHotRock(vec3 p) {
  vec3 warp = vec3(fractalNoise(p * 3.), fractalNoise(p * 3. + 5.), fractalNoise(p * 3. + 8.)) - .5;
  float height = fractalNoise(p * 2.4 + warp * 1.4);
  vec2 large = craters(p + warp * .03, 5.);
  vec2 medium = craters(p, 13.);
  vec2 small = craters(p, 31.);
  float canyon = smoothstep(.80, .93, ridgedNoise(p * 2.1 + warp * 1.3 + 3.));

  Ground ground;
  ground.height = .45 + (height - .5) * .9 + large.x * .55 + medium.x * .30 + small.x * .14 - canyon * .28 +
                  .10 * (ridgedNoise(p * 22.) - .5);
  vec3 colour = mix(uDark * 1.3, uMid, smoothstep(.30, .68, height + (fractalNoise(p * 18.) - .5) * .35));
  float dust = smoothstep(.56, .80, fractalNoise(p * vec3(3., 7., 3.) + warp * 3. + 9.));
  colour = mix(colour, uLight, dust * .65);
  colour *= .55 + .9 * fractalNoise(p * 38.);
  colour *= 1. - .55 * canyon;
  colour += uLight * (large.y + medium.y) * .10;
  ground.colour = colour;

  float fromCrack = abs(valueNoise(p * 9. + warp * 7.) - .5) + abs(valueNoise(p * 23. + warp * 9.) - .5) * .35;
  float heat = smoothstep(.055, .0, fromCrack) + .35 * smoothstep(.16, .0, fromCrack);
  ground.glow = heat * smoothstep(.54, .40, height + warp.x * .3);
  ground.cloud = smoothstep(.62, .85, fractalNoise(p * vec3(2.5, 8., 2.5) + warp * 2.)) * .35;
  ground.gloss = 0.;
  return ground;
}

// Smooth plains, long cracks that cross, and fresh holes with bright rays.
Ground paintIce(vec3 p) {
  vec3 warp = vec3(fractalNoise(p * 2.5), fractalNoise(p * 2.5 + 5.), fractalNoise(p * 2.5 + 8.)) - .5;
  float height = fractalNoise(p * 2. + warp);
  vec2 large = craters(p, 4.);
  vec2 medium = craters(p, 11.);
  vec2 small = craters(p, 27.);
  float crack = 0.;
  for (int i = 0; i < 3; i++) {
    float frequency = 2.6 + float(i) * 2.3;
    float fromCrack = abs(valueNoise(p * frequency + warp * 1.1 + float(i) * 9.) - .5);
    crack = max(crack, smoothstep(.018 * frequency * .35, .0, fromCrack) * (1. - .22 * float(i)));
  }

  Ground ground;
  vec3 colour = mix(mix(uMid, uLight, .45), uLight, smoothstep(.35, .7, height + (fractalNoise(p * 12.) - .5) * .3));
  colour = mix(colour, uDark * 1.6, crack * .72);
  float stain = smoothstep(.55, .75, fractalNoise(p * 3.4 + warp * 2. + 6.));
  colour = mix(colour, uDark * 1.2 + uMid * .3, stain * .55);
  colour *= .7 + .55 * fractalNoise(p * 34.);
  colour += (large.y + medium.y) * .30;
  ground.colour = colour;
  ground.height = .55 + (height - .5) * .35 + large.x * .5 + medium.x * .35 + small.x * .16 - crack * .16;
  ground.cloud = 0.;
  ground.glow = 0.;
  ground.gloss = .35 * (1. - crack);
  return ground;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  float longitude = (uv.x - .5) * 6.28318;
  float latitude = (uv.y - .5) * 3.14159;
  vec3 p = vec3(cos(latitude) * cos(longitude), sin(latitude), cos(latitude) * sin(longitude));

  vec3 storm = normalize(uStormAt + vec3(0., -.22, 0.));
  float fromStorm = acos(clamp(dot(p, storm), -1., 1.));

  Ground ground;
  if (uKind == GAS_GIANT || uKind == STORMY_GAS_GIANT || uKind == PALE_GAS_GIANT)
    ground = paintGasGiant(p, storm, fromStorm);
  else if (uKind == LIVING_WORLD)
    ground = paintLivingWorld(p, storm, fromStorm);
  else if (uKind == HOT_ROCK)
    ground = paintHotRock(p);
  else
    ground = paintIce(p);

  outColour = vec4(sqrt(clamp(ground.colour, 0., 1.)), clamp(ground.height, 0., 1.));
  outExtra = vec4(ground.cloud, ground.glow, ground.gloss, 1.);
}
