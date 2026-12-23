// Small animated scenes shown on the ship's screen, one for each piece of work.
//
// Each is a set of parts added to a distance map, lit by a sun, with moving light drawn over it.
// A scene is about 2.6 units wide, centred on the origin, with z towards the viewer.
//
// Many calls of smoothstep have their edges in falling order, to go from 1 down to 0.

uniform int uScene;
uniform float uStep;  // which step the scene is at: 0, 1 or 2, and between them while it changes
uniform float uLevel;  // 0 to 1: the scene's slider, or how much of the page has loaded in WEBSITES
uniform float uSince;  // seconds since the scene was started
uniform float uTime;
uniform vec3 uEye;  // the glass is the plane z = 0
uniform vec3 uAccent;
uniform vec3 uSun;
uniform vec3 uPlace;  // xy: middle of the scene on the glass, z: scale

in vec2 vClip;
out vec4 fragColour;  // premultiplied by its alpha

#include "noise.glsl"

const int WEBSITES = 1;
const int LARGEST_IMAGE = 2;
const int PLUGINS = 3;
const int PAYMENTS = 4;
const int REQUEST_TRACE = 5;
const int SALE = 6;
const int TICKET_BOARD = 7;
const int CAR_SCAN = 8;
const int AUCTION = 9;
const int CAR_REPAIR = 10;
const int WEATHER = 11;
const int MESSAGES = 12;
const int RELEASES = 13;
const int DEGREE = 14;
const int STORE = 15;
const int CAR_TURNTABLE = 16;
const int LETTER_AND_CRAFT = 17;

const float CREAM = 0.;
const float BLACK = 1.;
const float ACCENT = 2.;
const float LIT_ACCENT = 3.;
const float LIT_WHITE = 4.;
const float DARK_GLASS = 5.;
const float GROUND = 6.;
// The three pictures on the page in LARGEST_IMAGE
const float LEFT_PICTURE = 7.;
const float RIGHT_PICTURE = 8.;
const float LOWER_PICTURE = 9.;

const vec2 GLASS_HALF = vec2(1.5, .82);

// Set by addPart(): the material of what the last call of map() found closest.
float hitMaterial;

void addPart(inout float d, float part, float material) {
  if (part < d) {
    d = part;
    hitMaterial = material;
  }
}

void rotate(inout vec2 p, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

float smoothMin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.) / k;
  return min(a, b) - h * h * k * .25;
}

float cylinder(vec2 across, float radius, float along, float halfLength) {
  return roundedCylinder(across, radius, along, halfLength, .015);
}

// How far the window reaches down the page in LARGEST_IMAGE.
float windowBottom() {
  return mix(.02, -.66, uLevel);
}

// 0 to 1 once the lower picture is the largest one inside the window.
float lowerPictureWins() {
  return smoothstep(.62, .66, uLevel);
}

float scanLineX() {
  return mix(-1.25, 1.25, uLevel);
}

// uLevel as an angle round the day: 0 at six in the morning, a half turn at six in the evening.
float sunAngle() {
  return (uLevel * 24. - 6.) / 12. * 3.1416;
}

// ---- Things that more than one scene shows ----

// `apart` pulls its parts away from the body. The front is at -x, with a dent in one corner.
void addCar(inout float d, vec3 p, float apart) {
  vec3 side = vec3(p.xy, abs(p.z));
  float loosePanel = apart > .02 ? ACCENT : CREAM;

  vec3 wheel = vec3(abs(p.x) - .60, p.y + .20 + apart * .12, side.z - .35 - apart * .42);
  addPart(d, cylinder(wheel.xy, .175, wheel.z, .07), BLACK);
  addPart(d, cylinder(wheel.xy, .10, wheel.z - .015, .065), CREAM);

  float body = roundedBox(side, vec3(.98, .17, .40), .11);
  body = max(body, dot(p.xy - vec2(-.62, .165), normalize(vec2(-.22, 1.))));
  body = max(body, dot(p.xy - vec2(.75, .17), normalize(vec2(.16, 1.))));
  body += .07 * smoothstep(.42, 0., length(p - vec3(-.95, .04, .28))) * valueNoise(p * 9.);
  float wheelArch = length(vec2(abs(p.x) - .60, p.y + .20)) - .215;
  body = max(body, -wheelArch);
  bool sideTrim = abs(p.y + .02) < .018 && side.z > .39;
  addPart(d, body, sideTrim ? BLACK : CREAM);

  vec3 roof = p - vec3(.10, .29 + apart * .62, 0.);
  float slope = clamp((roof.y + .17) * 1.5, 0., .62);
  vec3 upright = vec3((roof.x - slope * .10) / (1. - slope * .72), roof.y, roof.z / (1. - slope * .42));
  bool atWindows = roof.y >= -.10 && roof.y <= .115;
  bool onSide = abs(roof.z) >= .30 - .1 * slope;
  bool betweenPillars = abs(roof.x - .02) >= .03 && abs(upright.x) < .50;
  bool isWindow = atWindows && (!onSide || betweenPillars);
  // Undoing the slope stretches space, so the distance is cut to match.
  addPart(d, roundedBox(upright, vec3(.60, .165, .375), .09) * .62, isWindow ? BLACK : CREAM);

  vec3 door = side - vec3(.09, .02, .393 + apart * .55);
  float doorGroove = abs(max(abs(door.x) - .262, abs(door.y) - .137)) - .003;
  addPart(d, max(roundedBox(door, vec3(.27, .145, .012), .012), -doorGroove), loosePanel);

  addPart(d, roundedBox(p - vec3(-.63, .185 + apart * .42, 0.), vec3(.27, .012, .33), .01), loosePanel);

  vec3 bumper = vec3(abs(p.x) - .985 - apart * .30, p.y + .06, p.z);
  addPart(d, roundedBox(bumper, vec3(.035, .055, .36), .03), BLACK);

  vec3 headlight = vec3(p.x + .965 + apart * .1, p.y - .05, side.z - .27);
  addPart(d, roundedBox(headlight, vec3(.03, .03, .075), .02), LIT_WHITE);
  vec3 tailLight = vec3(p.x - .965 - apart * .1, p.y - .06, side.z - .28);
  addPart(d, roundedBox(tailLight, vec3(.03, .028, .07), .02), LIT_ACCENT);
}

void addLetter(inout float d, vec3 p) {
  float fold = .012 * smoothstep(.018, .0, abs(p.y - .02 - abs(p.x) * .52 + .05));
  addPart(d, roundedBox(p, vec3(.42, .28, .03), .025) + fold, fold > .004 ? BLACK : CREAM);
  addPart(d, length(p - vec3(0., .0, .03)) - .045, ACCENT);
}

// A small craft that gains an engine by release 1 and fins by release 2.
void addCraft(inout float d, vec3 p, float release) {
  float engineAway = 1. - smoothstep(.0, 1., release);
  float finsAway = 1. - smoothstep(1., 2., release);

  float hullRadius = .25 - .21 * smoothstep(.18, .72, p.y);
  float hull = max(length(p.xz) - hullRadius, abs(p.y - .30) - .42);
  addPart(d, hull * .8, abs(p.y - .02) < .03 ? ACCENT : CREAM);
  addPart(d, length(p - vec3(0., .30, .20)) - .075, LIT_ACCENT);

  if (release > .01) {
    vec3 engine = p + vec3(0., .42 + engineAway * .7, 0.);
    addPart(d, cylinder(engine.xz, .255, engine.y, .27), abs(engine.y) < .03 ? ACCENT : BLACK);
    float nozzleRadius = .13 + .12 * smoothstep(-.26, -.45, engine.y);
    addPart(d, max(length(engine.xz) - nozzleRadius, abs(engine.y + .36) - .09) * .8, DARK_GLASS);
  }
  if (release > 1.) {
    vec3 fin = vec3(abs(p.x) - .25 - finsAway * .8, p.y + .42, p.z);
    float cutOff = fin.x * 1.1 + fin.y + .05;
    float plate = roundedBox(fin - vec3(.27, -.08, 0.), vec3(.28, .26, .016), .01);
    addPart(d, max(plate, cutOff - .12) * .7, fin.x > .40 ? ACCENT : CREAM);
  }
}

// ---- The shapes of each scene ----

// A web page. The largest picture inside the window comes forward.
void addLargestImage(inout float d, vec3 p) {
  float lowerWins = lowerPictureWins();
  addPart(d, roundedBox(p, vec3(.80, .62, .02), .02), DARK_GLASS);
  addPart(d, roundedBox(vec3(p.x, p.y - .55, p.z - .02), vec3(.76, .035, .012), .01), BLACK);
  vec3 left = p - vec3(-.29, .27, .04 + .05 * (1. - lowerWins));
  vec3 right = p - vec3(.49, .27, .04);
  vec3 lower = p - vec3(-.02, -.30, .04 + .05 * lowerWins);
  addPart(d, roundedBox(left, vec3(.45, .21, .02), .015), LEFT_PICTURE);
  addPart(d, roundedBox(right, vec3(.245, .21, .02), .015), RIGHT_PICTURE);
  addPart(d, roundedBox(lower, vec3(.72, .22, .02), .015), LOWER_PICTURE);
}

// A core that one part docks with at step 1, and another at step 2.
void addPlugins(inout float d, vec3 p) {
  rotate(p.yz, uTime * .25);
  float firstAway = (1. - smoothstep(0., 1., uStep)) * .2;
  float secondAway = (1. - smoothstep(1., 2., uStep)) * .2;

  addPart(d, cylinder(p.yz, .30, p.x, .34), abs(abs(p.x) - .20) < .03 ? BLACK : CREAM);
  addPart(d, roundedBox(vec3(abs(p.x) - .30, abs(p.y) - .30, p.z), vec3(.05, .05, .06), .01), DARK_GLASS);

  vec3 first = p + vec3(.66 + firstAway, 0., 0.);
  addPart(d, cylinder(first.yz, .34, first.x, .24), abs(first.x + .05) < .05 ? BLACK : ACCENT);
  addPart(d, cylinder(first.yz, .16, first.x - .27, .06), LIT_ACCENT);

  vec3 second = p - vec3(.64 + secondAway, 0., 0.);
  float cone = max(length(second.yz) - .30 + .20 * smoothstep(.05, .42, second.x), abs(second.x - .09) - .33);
  addPart(d, cone * .85, abs(second.x) < .035 ? BLACK : ACCENT);
  addPart(d, cylinder(second.yz, .16, second.x + .27, .06), LIT_ACCENT);
  addPart(d, roundedBox(vec3(second.x + .05, abs(second.y) - .38, second.z), vec3(.14, .12, .012), .01), CREAM);
}

// One payment that comes apart into four, one after the other.
void addPayments(inout float d, vec3 p) {
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    float moved = smoothstep(k * .12, .64 + k * .12, uStep);
    vec3 together = vec3(-.615 + k * .41, 0., 0.);
    vec3 spread = vec3(-.78 + k * .52, -.08 + k * .05, .42 - k * .42);
    vec3 halfSize = mix(vec3(.206, .20, .14), vec3(.20, .20, .14), moved);
    float part = roundedBox(p - mix(together, spread, moved), halfSize, .02);
    addPart(d, part, i == 0 || uStep < .02 ? LIT_ACCENT : ACCENT);
  }
}

// One bar that splits into its five spans at step 1. The slow one shrinks at step 2.
void addRequestTrace(inout float d, vec3 p) {
  const int SLOW_SPAN = 2;
  const float SLOW_WIDTH = 1.35;
  float left = -1.32;
  float split = smoothstep(0., 1., uStep);
  float rebuilt = smoothstep(1., 2., uStep);
  for (int i = 0; i < 5; i++) {
    bool isSlow = i == SLOW_SPAN;
    float width = i == 0 ? .24 : i == 1 ? .34 : isSlow ? mix(SLOW_WIDTH, .26, rebuilt) : i == 3 ? .36 : .30;
    float y = (.52 - float(i) * .26) * split;
    float span = roundedBox(p - vec3(left + width * .5, y, 0.), vec3(width * .5 - .012 * split, .075, .075), .02);
    addPart(d, span, isSlow && split > .05 ? LIT_ACCENT : uStep < .03 ? LIT_WHITE : CREAM);
    if (isSlow && rebuilt > .01) {
      vec3 savedTime = p - vec3(left + width * .5 + .675, y, -.02);
      addPart(d, roundedBox(savedTime, vec3(.675 - width * .5 + .05, .012, .012), .01), BLACK);
    }
    left += width;
  }
  // The answer
  addPart(d, roundedBox(p - vec3(left + .05, 0., 0.), vec3(.012, .56 * max(split, .25), .05), .01), LIT_ACCENT);
}

// Three gates: the shop, WP Engine and Stripe.
void addSale(inout float d, vec3 p) {
  for (int i = 0; i < 3; i++) {
    float k = float(i) - 1.;
    vec3 q = p - vec3(k * .92, abs(k) * .08, -.35 + abs(k) * .35);
    rotate(q.xz, k * .35);
    float radius = length(q.yz);
    addPart(d, length(vec2(radius - .43, q.x)) - .05, BLACK);
    addPart(d, length(vec2(radius - .385, q.x)) - .012, LIT_ACCENT);
    float quarter = abs(fract(atan(q.y, q.z) * 1.273 + .5) - .5);
    addPart(d, max(length(vec2(radius - .45, q.x)) - .062, quarter - .30), CREAM);
  }
}

// Which column a ticket is in: 0 to do, 1 doing, 2 done. `cycle` runs from 0 to 1.
float ticketColumn(float cycle) {
  return smoothstep(.24, .36, cycle) + smoothstep(.60, .72, cycle);
}

float ticketSize(float cycle) {
  return smoothstep(0., .06, cycle) * smoothstep(1., .94, cycle);
}

// Six tickets that cross three columns: in batches of three at step 0, one at a time at step 1.
void addTicketBoard(inout float d, vec3 p) {
  vec3 column = p;
  column.x -= clamp(round(column.x / .72), -1., 1.) * .72;
  float frame = roundedBox(column, vec3(.33, .62, .03), .03);
  addPart(d, max(frame, -roundedBox(column, vec3(.31, .60, .2), .03)), BLACK);
  addPart(d, roundedBox(column + vec3(0., 0., .06), vec3(.33, .62, .01), .01), DARK_GLASS);

  for (int i = 0; i < 6; i++) {
    float k = float(i);
    float alone = fract(uTime * .075 + k / 6.);
    float batched = fract(uTime * .075 + (i < 3 ? 0. : .5));
    float size = mix(ticketSize(batched), ticketSize(alone), uStep);
    float x = mix(ticketColumn(batched), ticketColumn(alone), uStep);
    if (size > .02) {
      float lift = sin(3.1416 * fract(x));
      vec3 q = p - vec3((x - 1.) * .72, .36 - mod(k, 3.) * .36, .08 + .10 * lift);
      addPart(d, roundedBox(q, vec3(.27, .13, .028) * size, .02), x > 1.95 ? LIT_ACCENT : ACCENT);
    }
  }
}

void addCarOnTurntable(inout float d, vec3 p) {
  addCar(d, p, 0.);
  bool isRim = abs(length(p.xz) - 1.2) < .02;
  addPart(d, cylinder(p.xz, 1.28, p.y + .43, .03), isRim ? LIT_ACCENT : BLACK);
}

// Two screens: yours, and another person's.
void addAuction(inout float d, vec3 p) {
  for (int i = 0; i < 2; i++) {
    vec3 q = p - (i == 0 ? vec3(-.78, -.17, .06) : vec3(.76, .17, -.10));
    float frame = roundedBox(q, vec3(.64, .50, .035), .04);
    float opening = roundedBox(q - vec3(0., 0., .04), vec3(.59, .45, .03), .03);
    addPart(d, max(frame, -opening), i == 0 ? CREAM : ACCENT);
    addPart(d, roundedBox(q - vec3(0., 0., .012), vec3(.60, .46, .01), .01), DARK_GLASS);
  }
}

// A round piece of land with a map pin, and a cloud that thickens while it rains.
void addWeather(inout float d, vec3 p) {
  float radius = length(p.xz);
  float hills = .16 * valueNoise(vec3(p.xz * 2.2, 3.)) * smoothstep(.95, .5, radius) +
                .10 * valueNoise(vec3(p.xz * 6., 1.)) * smoothstep(.95, .4, radius);
  addPart(d, max(max(p.y + .42 - hills, radius - .95), -p.y - .55) * .7, GROUND);
  addPart(d, cylinder(p.xz, .98, p.y + .50, .10), BLACK);

  vec3 pin = p - vec3(.12, -.04, .25);
  float pinPoint = max(length(pin.xz) - .02 - .05 * smoothstep(-.25, .0, pin.y), abs(pin.y + .13) - .13);
  addPart(d, min(length(pin) - .085, pinPoint), LIT_ACCENT);

  float cloud = 9.;
  for (int i = 0; i < 7; i++) {
    float k = float(i);
    vec3 centre = vec3(-.52 + k * .17 + .12 * sin(uTime * .1), .42 + .06 * sin(k * 2.1), -.1 + .10 * cos(k * 3.));
    float puff = length((p - centre) * vec3(.8, 1.15, 1.)) - .12 - .05 * sin(k * 1.7 + 1.);
    cloud = smoothMin(cloud, puff, .22);
  }
  float thinning = (1. - smoothstep(.24, .32, uLevel) * smoothstep(.86, .76, uLevel)) * .34;
  addPart(d, cloud + thinning, CREAM);
}

// A ring that fills to 70% of the way round, clockwise from the top.
void addDegree(inout float d, vec3 p) {
  rotate(p.xz, .35 * sin(uTime * .4));
  float angle = atan(p.x, p.y);
  angle = angle < 0. ? angle + 6.2832 : angle;
  bool filled = angle <= 4.398 * smoothstep(0., 1.8, uSince);
  float ring = length(vec2(length(p.xy) - .66, p.z)) - .10 * (filled ? 1. : .55);
  addPart(d, ring, filled ? LIT_ACCENT : BLACK);
}

// Three boxes, one raised at each step, and the four of us in front.
void addStore(inout float d, vec3 p) {
  addPart(d, roundedBox(p + vec3(0., .42, 0.), vec3(1.05, .05, .5), .04), BLACK);
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float raised = 1. - smoothstep(0., 1., abs(uStep - k));
    vec3 q = p - vec3(k * .68 - .68, -.13 + raised * .26, 0.);
    float material = abs(q.y + .05) < .02 ? BLACK : raised > .5 ? LIT_ACCENT : CREAM;
    addPart(d, roundedBox(q, vec3(.28, .24, .28), .05), material);
  }
  for (int i = 0; i < 4; i++) {
    vec3 head = p - vec3(float(i) * .3 - .45, -.28, .68);
    float material = i == 0 ? LIT_ACCENT : CREAM;
    addPart(d, length(head) - .075, material);
    addPart(d, length((head + vec3(0., .17, 0.)) * vec3(1., .8, 1.)) - .10, material);
  }
}

// Each is drawn at its own scale, so distances are scaled to match.
void addLetterAndCraft(inout float d, vec3 p) {
  const float LETTER_SCALE = .95;
  const float CRAFT_SCALE = .34;
  vec3 q = (p - vec3(-1.28, -.05, 0.)) / LETTER_SCALE;
  rotate(q.xz, -.3);
  addLetter(d, q);
  d *= LETTER_SCALE;

  q = (p - vec3(1.05, -.02, 0.)) / CRAFT_SCALE;
  rotate(q.xz, uTime * .3);
  float scaled = d / CRAFT_SCALE;
  addCraft(scaled, q, 2.);
  d = scaled * CRAFT_SCALE;
}

void addReleases(inout float d, vec3 p) {
  rotate(p.xz, uTime * .3);
  addCraft(d, p - vec3(0., .12, 0.), uStep);
}

// Distance to the current scene. Also sets hitMaterial.
float map(vec3 p) {
  float d = 9.;
  if (uScene == LARGEST_IMAGE) addLargestImage(d, p);
  else if (uScene == PLUGINS) addPlugins(d, p);
  else if (uScene == PAYMENTS) addPayments(d, p);
  else if (uScene == REQUEST_TRACE) addRequestTrace(d, p);
  else if (uScene == SALE) addSale(d, p);
  else if (uScene == TICKET_BOARD) addTicketBoard(d, p);
  else if (uScene == CAR_SCAN) addCar(d, p, 0.);
  else if (uScene == CAR_REPAIR) addCar(d, p, uStep);
  else if (uScene == CAR_TURNTABLE) addCarOnTurntable(d, p);
  else if (uScene == AUCTION) addAuction(d, p);
  else if (uScene == WEATHER) addWeather(d, p);
  else if (uScene == MESSAGES) addLetter(d, p - vec3(-.86, 0., .2));
  else if (uScene == RELEASES) addReleases(d, p);
  else if (uScene == DEGREE) addDegree(d, p);
  else if (uScene == STORE) addStore(d, p);
  else if (uScene == LETTER_AND_CRAFT) addLetterAndCraft(d, p);
  return d;
}

// How far each scene is turned: x about the upright axis, y towards looking down on it.
vec2 viewAngles() {
  if (uScene == LARGEST_IMAGE) return vec2(-.36, .10);
  if (uScene == PLUGINS) return vec2(.30, .16);
  if (uScene == PAYMENTS) return vec2(.30, .26);
  if (uScene == REQUEST_TRACE) return vec2(-.20, .12);
  if (uScene == SALE) return vec2(-.42, .14);
  if (uScene == TICKET_BOARD) return vec2(.34, .10);
  if (uScene == CAR_SCAN) return vec2(.42, .20);
  if (uScene == CAR_REPAIR) return vec2(.55, .26);
  if (uScene == WEATHER) return vec2(.3, .42);
  if (uScene == MESSAGES) return vec2(-.16, .12);
  if (uScene == RELEASES) return vec2(0., .12);
  if (uScene == STORE) return vec2(-.42, .34);
  if (uScene == CAR_TURNTABLE) return vec2(.55 + .12 * sin(uTime * .3), .28);
  return vec2(0.);
}

// ---- Light on the shapes ----

float sunShadow(vec3 p, vec3 sun) {
  float light = 1.;
  float t = .03;
  for (int i = 0; i < 16; i++) {
    float d = map(p + sun * t);
    light = min(light, 9. * d / t);
    t += clamp(d, .03, .2);
    if (light < .01 || t > 2.) break;
  }
  light = clamp(light, 0., 1.);
  return light * light * (3. - 2. * light);
}

vec3 surfaceNormal(vec3 p) {
  vec2 k = vec2(1, -1) * .0015;
  return normalize(k.xyy * map(p + k.xyy) + k.yyx * map(p + k.yyx) + k.yxy * map(p + k.yxy) + k.xxx * map(p + k.xxx));
}

float bandNoise(vec3 p) {
  return .5 * valueNoise(p) + .28 * valueNoise(p * 2.1 + 3.) + .15 * valueNoise(p * 4.3) + .08 * valueNoise(p * 9.);
}

// The picture on every example page: a planet of radius 1, and dark sky round it.
vec3 planetPicture(vec2 u, float seed) {
  float r = dot(u, u);
  vec3 n = vec3(u, sqrt(max(0., 1. - r)));
  float light = max(dot(n, normalize(vec3(-.5, .6, .6))), 0.);
  vec3 bands = mix(uAccent, vec3(1., .88, .7), bandNoise(n * vec3(3., 7., 3.) + seed));
  float cover = smoothstep(.34, .62, bandNoise(n * vec3(1.6, 3., 1.6) + seed * 3.));
  vec3 planet = mix(vec3(.03, .02, .09), bands, cover) * (light * 1.3 + .03);
  vec3 space = vec3(.012, .010, .035) + uAccent * .12 * exp(-(sqrt(r) - 1.) * 5.);
  return r < 1. ? planet : space;
}

vec3 materialColour(float material) {
  if (material == CREAM) return vec3(.60, .52, .43);
  if (material == BLACK) return vec3(.028, .028, .033);
  if (material == ACCENT) return uAccent * .62;
  if (material == LIT_ACCENT) return uAccent;
  if (material == LIT_WHITE) return vec3(1., .95, .88);
  if (material == DARK_GLASS) return vec3(.012, .013, .02);
  return vec3(.05, .07, .045);
}

vec3 pagePicture(vec3 p, float material) {
  vec2 u;
  vec2 shape;  // width by height, in halves of the height
  float isLargest = 0.;
  if (material == LEFT_PICTURE) {
    u = (p.xy - vec2(-.29, .27)) / vec2(.45, .21);
    shape = vec2(2.14, 1.);
    isLargest = smoothstep(.66, .62, uLevel);
  } else if (material == RIGHT_PICTURE) {
    u = (p.xy - vec2(.49, .27)) / vec2(.245, .21);
    shape = vec2(1.17, 1.);
  } else {
    u = (p.xy - vec2(-.02, -.30)) / vec2(.72, .22);
    shape = vec2(3.27, 1.);
    isLargest = lowerPictureWins();
  }
  vec3 picture = planetPicture((u * shape - vec2(0., -.25)) / 1.05, material * 2.);
  vec2 q = abs(u);
  float edge = min((1. - q.x) * shape.x, 1. - q.y);
  return mix(picture * .55, picture * 1.5, isLargest) + uAccent * 2. * isLargest * smoothstep(.075, .05, edge);
}

bool hasPanelSeams() {
  return uScene == PLUGINS || uScene == PAYMENTS || uScene == SALE || uScene == RELEASES || uScene == STORE ||
         uScene == LETTER_AND_CRAFT || uScene == CAR_REPAIR && uStep > .02;
}

vec3 addPanelSeams(vec3 colour, vec3 p, vec3 n) {
  vec3 w = abs(n);
  vec3 q = p * vec3(3.1, 3.7, 3.1) + .21;
  vec2 u = w.y > w.x && w.y > w.z ? q.xz : w.x > w.z ? q.zy : q.xy;
  vec2 inset = min(fract(u), 1. - fract(u));
  colour *= .80 + .34 * hash1(dot(floor(u), vec2(7.3, 19.7)));
  colour *= 1. - .65 * smoothstep(.022, .008, min(inset.x, inset.y));
  return colour;
}

// The line of light on the car, and the damage it leaves marked behind it.
vec3 addScan(vec3 colour, vec3 p) {
  float x = scanLineX();
  colour += mix(uAccent, vec3(1), .5) * smoothstep(.012, .0, abs(p.x - x)) * 2.;
  for (int i = 0; i < 2; i++) {
    vec3 damage = i == 0 ? vec3(-.95, .04, .28) : vec3(.14, .0, .42);
    float dist = length((p - damage) * vec3(1., 1.2, .7));
    float found = smoothstep(0., .12, x - damage.x);
    vec3 ripples = uAccent * (1.1 + .4 * sin(dist * 60. - uTime * 4.));
    colour = mix(colour, ripples, found * smoothstep(.24, .20, dist) * .75);
  }
  return colour;
}

vec3 shade(vec3 p, vec3 dir, vec3 sun) {
  vec3 n = surfaceNormal(p);
  // The samples for the normal have moved hitMaterial, so ask again at the point.
  map(p);
  float material = hitMaterial;

  float ao = clamp(1. - 1.6 * (.12 - map(p + n * .12)) / .12 * .6, .15, 1.);
  float sunFacing = max(dot(n, sun), 0.) * sunShadow(p + n * .008, sun);
  float rim = pow(1. - max(dot(n, -dir), 0.), 3.);
  if (material == BLACK) rim *= 1.6;

  vec3 colour;
  if (material >= LEFT_PICTURE) {
    colour = pagePicture(p, material);
  } else if (material == LIT_ACCENT || material == LIT_WHITE) {
    colour = materialColour(material) * (.42 + .75 * sunFacing) + mix(uAccent, vec3(1), .4) * (rim * 1.3);
  } else {
    vec3 paint = materialColour(material);
    bool canHaveSeams = material == CREAM || material == BLACK || material == ACCENT;
    if (canHaveSeams && hasPanelSeams()) paint = addPanelSeams(paint, p, n);
    vec3 light = sunFacing * vec3(1., .88, .74) * 2.1 + uAccent * (.10 + .30 * max(-n.y, 0.)) +
                 vec3(.05, .065, .11) * (.7 + .5 * n.y);
    float highlight = pow(max(dot(n, normalize(sun - dir)), 0.), 90.) * sunFacing * (material == CREAM ? .35 : .8);
    colour = paint * light * ao + mix(uAccent, vec3(1.), .3) * rim * .34 * ao + vec3(1., .92, .8) * highlight;
    if (material == GROUND) {
      float contour = smoothstep(.10, .03, abs(fract(p.y * 26.) - .5));
      colour += uAccent * .55 * contour * smoothstep(.94, .9, length(p.xz));
    }
  }

  if (uScene == CAR_SCAN) colour = addScan(colour, p);
  if (uScene == WEATHER) colour *= .16 + smoothstep(-.15, .35, sun.y);
  if (uScene == LARGEST_IMAGE && p.y < windowBottom()) colour *= .10;
  return colour;
}

// ---- Light that passes through each scene ----

// A small light at `at`, seen along the ray.
float smallLight(vec3 eye, vec3 dir, vec3 at, float width) {
  vec3 q = at - eye;
  float d = length(q - dir * max(dot(q, dir), 0.));
  return exp(-d * d / (width * width)) + .10 * exp(-d * d / (width * width * 14.));
}

vec3 paleAccent() {
  return mix(uAccent, vec3(1), .55);
}

vec3 windowLine(vec3 eye, vec3 dir) {
  float t = -(eye.z - .1) / dir.z;
  vec2 at = eye.xy + dir.xy * t;
  return paleAccent() * smoothstep(.012, .0, abs(at.y - windowBottom())) * step(abs(at.x), 1.0) * 1.6;
}

vec3 requestLight(vec3 eye, vec3 dir) {
  float x = fract(uTime * .35) * 2.7 - 1.35;
  return paleAccent() * smallLight(eye, dir, vec3(x, 0., .12), .06) * (1. - uStep) * 2.;
}

// Three seconds out through the gates, and three back.
vec3 saleLight(vec3 eye, vec3 dir) {
  float time = min(uSince, 5.99);
  bool outward = time < 3.;
  float along = outward ? time / 3. : 2. - time / 3.;
  vec3 light = vec3(0.);
  for (int i = 0; i < 10; i++) {
    float x = clamp(along + (outward ? -1. : 1.) * float(i) * .012, 0., 1.) * 2.6 - 1.3;
    vec3 at = vec3(x, (outward ? .10 : -.12) + abs(x) * .06, -.35 + abs(x) * .38);
    light += mix(vec3(1.), uAccent, float(i) / 9.) * smallLight(eye, dir, at, .075 - .005 * float(i)) *
             (1. - float(i) * .09) * smoothstep(6., 5.7, uSince);
  }
  return light;
}

// The sheet of light that the scanner throws across the car.
vec3 scannerLight(vec3 eye, vec3 dir, float carDepth, float carCover) {
  float t = (scanLineX() - eye.x) / dir.x;
  if (t <= 0. || carCover >= .5 && t >= carDepth) return vec3(0.);
  vec3 at = eye + dir * t;
  return uAccent * .16 * smoothstep(1., .95, uLevel) * step(abs(at.z), .62) * step(-.4, at.y) * smoothstep(.75, .5, at.y);
}

vec3 bidLight(vec3 eye, vec3 dir) {
  float along = smoothstep(0., .8, uSince);
  vec3 at = mix(vec3(-.30, -.36, .2), vec3(.50, .40, .0), along);
  at.y += .25 * sin(along * 3.14);
  return paleAccent() * smallLight(eye, dir, at, .05) * 2. * step(.001, along) * smoothstep(.95, .8, uSince);
}

vec3 weatherLight(vec3 eye, vec3 dir, float depth) {
  float angle = sunAngle();
  vec3 sunAt = vec3(-cos(angle) * 1.0, sin(angle) * .85 - .1, -.5);
  vec3 moonAt = vec3(cos(angle) * 1.0, -sin(angle) * .85 - .1, -.5);
  vec3 light = vec3(1., .8, .5) * smallLight(eye, dir, sunAt, .11) * 2. * smoothstep(-.1, .1, sin(angle));
  light += vec3(.7, .8, 1.) * smallLight(eye, dir, moonAt, .07) * smoothstep(-.1, .1, -sin(angle));

  float rain = smoothstep(.40, .44, uLevel) * smoothstep(.68, .64, uLevel);
  if (rain > 0.) {
    for (int i = 0; i < 34; i++) {
      float k = float(i);
      float y = .34 - fract(uTime * 1.1 + hash1(k)) * .68;
      vec3 q = vec3(hash1(k * 3.1) * .95 - .5, y, hash1(k * 5.3) * .4 - .25) - eye;
      float t = dot(q, dir);
      vec3 miss = q - dir * t;
      light += vec3(.5, .7, 1.) * smoothstep(.007, .0, length(miss.xz)) * smoothstep(.07, .0, abs(miss.y)) * rain *
               step(t, depth + .1);
    }
  }
  return light;
}

// Forty people, and a message on its way to each: one after the other at step 0, all at once at
// step 1. Draws the people into `colour` and `cover`, and the messages into `light`.
void drawPeople(vec3 eye, vec3 dir, vec3 sun, inout vec3 colour, inout float cover, inout vec3 light) {
  const float RADIUS_SQUARED = .0044;
  bool oneByOne = uStep < .5;
  for (int i = 0; i < 40; i++) {
    float k = float(i);
    float angle = k * 2.39996;
    float spread = sqrt(k + .6) * .118;
    vec3 person = vec3(.62 + spread * cos(angle) * 1.02, spread * sin(angle) * .86, -.35 + .35 * spread);
    float sentAt = oneByOne ? k * .42 : .1 + .05 * length(person.xy - vec2(-.4, 0.));
    float along = smoothstep(sentAt, sentAt + (oneByOne ? .42 : .7), uSince);

    vec3 q = person - eye;
    float t = dot(q, dir);
    float miss = length(q - dir * t);
    float received = step(.999, along);
    if (miss < .066) {
      vec3 n = normalize(eye + dir * (t - sqrt(RADIUS_SQUARED - miss * miss)) - person);
      colour = mix(vec3(.30, .27, .24), uAccent * 1.5, received) * (max(dot(n, sun), 0.) * 1.2 + .25 + received * .4);
      cover = 1.;
    }
    if (along > 0. && along < 1.) {
      vec3 at = mix(vec3(-.45, 0., .25), person, along) + vec3(0., .22 * sin(along * 3.14) * sin(angle), 0.);
      light += paleAccent() * smallLight(eye, dir, at, .030) * 1.4;
    }
  }
}

// One page for each of 100,000 websites, in orbit: 100 rings of 1,000. At step 0 all of them are
// seen from the side, and at step 1 the eye is close to one page, which loads as uLevel rises.
vec4 websites(vec3 eye, vec3 dir) {
  const float RINGS_PER_UNIT = 50.;
  const float INNER_RADIUS = 1.5;
  const float MY_RING = 50.;
  const float PAGE_ANGLE = 6.2832 / 1000.;
  const float PAGE_SIZE = .0072;
  const float FULL_ZOOM = 5.15;  // natural logarithm of the magnification
  const float MY_RADIUS = 2.51;

  float zoom = smoothstep(0., 1., uStep);
  float tilt = mix(1.17, 0., zoom);
  rotate(eye.yz, -tilt);
  rotate(dir.yz, -tilt);
  float t = -eye.z / dir.z;
  vec2 h = (eye + dir * t).xy * 3.1;
  float magnified = exp(zoom * FULL_ZOOM);
  h = h / magnified + vec2(0., MY_RADIUS) * (1. - 1. / magnified) / (1. - 1. / exp(FULL_ZOOM));
  rotate(h, -.25 * (1. - zoom));

  float radius = length(h);
  // Before the early return: past it, the change to a pixel that has returned is undefined.
  float pixel = max(fwidth(radius), 1e-6);
  float across = (radius - INNER_RADIUS) * RINGS_PER_UNIT;
  float ring = floor(across);
  if (t < 0. || ring < 0. || ring > 99.) return vec4(0.);

  bool isMyRing = ring == MY_RING;
  float turned = (ring - MY_RING) * .35 * uTime * .10 + hash1(ring) * (isMyRing ? 0. : 1.);
  float around = atan(h.x, h.y) / PAGE_ANGLE + (turned + .5);
  float index = floor(around);
  bool isMine = isMyRing && abs(index) < .5;
  float seed = hash1(index * 1.7 + ring * 31.);

  // u is the place on the page, in halves of its height
  vec2 u = vec2((fract(around) - .5) * PAGE_ANGLE * radius, (fract(across) - .5) * .02) / PAGE_SIZE;
  float edge = max(abs(u.x) - .86, abs(u.y) - 1.12);
  float body = smoothstep(pixel / PAGE_SIZE, -pixel / PAGE_SIZE, edge);

  // From far away, each page is a light.
  vec3 colour = mix(uAccent, vec3(1., .93, .85), seed) * (.12 + 1.3 * seed * seed) *
                (.25 + 1.2 * valueNoise(vec3(ring * .16, 3., 1.)) + .5 * hash1(ring)) *
                (1. - .85 * smoothstep(2., .5, abs(ring - 66.)));

  // Close up, each light is a page.
  vec3 page = vec3(.030, .030, .036) * (1. + 2. * seed);
  float inMargins = step(abs(u.x), .74);
  page += .35 * inMargins * step(abs(u.y - 1.), .03) * step(u.x, -.2);
  for (int i = 0; i < 4; i++) {
    float lineEnd = i == 3 ? .7 - .6 : .7;
    page += .16 * inMargins * step(abs(u.y + .42 + float(i) * .17), .028) * step(u.x, lineEnd);
  }
  vec2 f = u - vec2(0., .30);
  if (max(abs(f.x) - .74, abs(f.y) - .5) < 0.) {
    float loaded = isMine ? uLevel : 1.;
    vec3 picture = planetPicture((f - vec2(0., -.12)) / .42, isMine ? 0. : seed * 9.);
    vec3 waiting = vec3(.05, .045, .07);
    if (isMine) waiting += uAccent * .05 * (.5 + .5 * sin(u.x * 3. - uTime * 4.));
    page = mix(waiting, picture * 1.1, smoothstep(.0, 1., loaded));
  }
  page *= isMine ? 1. : isMyRing ? .16 : .05;
  if (isMine) page += uAccent * smoothstep(.05, .0, abs(edge + .02)) * .8;

  float isFar = smoothstep(.0015, .006, pixel);
  float isClose = smoothstep(.0016, .0004, pixel);
  colour = mix(colour * mix(body, .42, isFar) * .8, page * body * 1.6, isClose);
  float ringFade = smoothstep(0., 2.5, ring) * smoothstep(100., 97., ring);
  return vec4(sqrt(colour) * ringFade, body * isClose);
}

void main() {
  vec3 onGlass = vec3(vClip * GLASS_HALF, 0.);
  vec3 eye = (uEye - vec3(uPlace.xy, -.45)) / uPlace.z;
  vec3 dir = normalize(onGlass - uEye);
  if (uScene == WEBSITES) {
    fragColour = websites(eye, dir);
    return;
  }

  vec2 view = viewAngles();
  rotate(eye.xz, view.x);
  rotate(dir.xz, view.x);
  rotate(eye.yz, -view.y);
  rotate(dir.yz, -view.y);

  vec3 sun = normalize(uSun + vec3(0., .3, .9));
  if (uScene == WEATHER) sun = normalize(vec3(-cos(sunAngle()), sin(sunAngle()), .45));

  // Every scene fits in a ball of this radius.
  const float REACH = 2.1;
  float along = dot(eye, dir);
  float q = along * along - dot(eye, eye) + REACH * REACH;
  float depth = 0.;
  float cover = 0.;
  vec3 colour = vec3(0.);
  if (q > 0.) {
    q = sqrt(q);
    depth = max(-along - q, 0.);
    float leave = -along + q;
    float pixel = .0011 / uPlace.z * 1.2;  // size of a pixel at a distance of 1
    float closest = 9.;  // the nearest the ray came to a shape, in pixels
    bool hit = false;
    for (int i = 0; i < 90; i++) {
      float d = map(eye + dir * depth);
      closest = min(closest, d / (pixel * depth + 1e-4));
      if (d < .0004 * depth) {
        hit = true;
        break;
      }
      depth += d * .9;
      if (depth > leave) break;
    }
    if (hit) {
      colour = shade(eye + dir * depth, dir, sun);
      cover = 1.;
    } else if (closest < 1.) {
      // A soft edge for pixels that a shape only just misses.
      cover = (1. - closest) * .5;
      colour = vec3(.25) * cover;
    }
  }

  vec3 light = vec3(0.);
  if (uScene == LARGEST_IMAGE) light = windowLine(eye, dir);
  else if (uScene == REQUEST_TRACE && uStep < .9) light = requestLight(eye, dir);
  else if (uScene == SALE) light = saleLight(eye, dir);
  else if (uScene == CAR_SCAN) light = scannerLight(eye, dir, depth, cover);
  else if (uScene == AUCTION) light = bidLight(eye, dir);
  else if (uScene == WEATHER) light = weatherLight(eye, dir, depth);
  else if (uScene == MESSAGES) drawPeople(eye, dir, sun, colour, cover, light);

  colour = (colour * cover + light) * .9;
  colour = (colour * (2.51 * colour + .03)) / (colour * (2.43 * colour + .59) + .14);
  fragColour = vec4(sqrt(clamp(colour, 0., 1.)), max(cover, min(.8, dot(light, vec3(.3)))));
}
