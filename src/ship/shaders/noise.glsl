// Hashes, noise and the two solid shapes that more than one shader needs.

float hash1(float n) {
  return fract(sin(n) * 43758.5453);
}

float hash3(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

// Smooth noise from 0 to 1, one cell per unit.
float valueNoise(vec3 p) {
  vec3 cell = floor(p);
  vec3 f = fract(p);
  f = f * f * (3. - 2. * f);
  float x00 = mix(hash3(cell), hash3(cell + vec3(1, 0, 0)), f.x);
  float x10 = mix(hash3(cell + vec3(0, 1, 0)), hash3(cell + vec3(1, 1, 0)), f.x);
  float x01 = mix(hash3(cell + vec3(0, 0, 1)), hash3(cell + vec3(1, 0, 1)), f.x);
  float x11 = mix(hash3(cell + vec3(0, 1, 1)), hash3(cell + vec3(1, 1, 1)), f.x);
  return mix(mix(x00, x10, f.y), mix(x01, x11, f.y), f.z);
}

// Signed distances: negative inside. Rounding stays within the given half size.
float roundedBox(vec3 p, vec3 halfSize, float radius) {
  vec3 q = abs(p) - halfSize + radius;
  return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - radius;
}

// `across` is the position in the plane of the circle, `along` the position on the axis.
float roundedCylinder(vec2 across, float radius, float along, float halfLength, float rounding) {
  vec2 q = vec2(length(across) - radius, abs(along) - halfLength) + rounding;
  return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - rounding;
}
