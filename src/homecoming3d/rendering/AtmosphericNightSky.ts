import * as THREE from 'three';
import { LightingPhase } from '../types';

/**
 * Custom procedural BufferGeometry sky dome (strictly zero SphereGeometry/primitives).
 */
function buildCustomSkyDomeGeometry(radius = 165, lonSegs = 40, latSegs = 24): THREE.BufferGeometry {
  const vertexCount = (lonSegs + 1) * (latSegs + 1);
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  let pIdx = 0;
  let uIdx = 0;
  for (let lat = 0; lat <= latSegs; lat++) {
    const v = lat / latSegs;
    const theta = v * Math.PI * 0.62; // From zenith down below horizon
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let lon = 0; lon <= lonSegs; lon++) {
      const u = lon / lonSegs;
      const phi = u * Math.PI * 2;
      const x = -radius * Math.cos(phi) * sinT;
      const y = radius * cosT;
      const z = radius * Math.sin(phi) * sinT;

      positions[pIdx++] = x;
      positions[pIdx++] = y;
      positions[pIdx++] = z;

      uvs[uIdx++] = u;
      uvs[uIdx++] = 1 - v;
    }
  }

  for (let lat = 0; lat < latSegs; lat++) {
    for (let lon = 0; lon < lonSegs; lon++) {
      const a = lat * (lonSegs + 1) + lon;
      const b = a + lonSegs + 1;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, c);
      indices.push(c, b, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Custom cone-like procedural volumetric glow shell (via LatheGeometry, zero ConeGeometry).
 */
export function buildStreetLampHaloGeometry(topRadius = 0.2, bottomRadius = 2.1, height = 4.2): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(topRadius, 0),
    new THREE.Vector2(topRadius * 1.4, -height * 0.16),
    new THREE.Vector2(bottomRadius * 0.58, -height * 0.56),
    new THREE.Vector2(bottomRadius, -height),
  ];
  return new THREE.LatheGeometry(pts, 14);
}

interface SkyLookPreset {
  topColor: number;
  midColor: number;
  horizonColor: number;
  glowColor: number;
  glowDir: [number, number, number];
  glowPower: number;
  cloudTint: number;
  cloudShadow: number;
  cloudDensity: number;
  cloudSpeed: number;
  moonAmount: number;
  starAmount: number;
}

const SKY_LOOK_PRESETS: Record<LightingPhase, SkyLookPreset> = {
  // Image 17 / 19 style: warm pink-amber twilight horizon + misty purple-slate clouds
  morning: {
    topColor: 0x3b2d44,
    midColor: 0x7c495a,
    horizonColor: 0xe68466,
    glowColor: 0xffb37a,
    glowDir: [-0.55, 0.12, -0.82],
    glowPower: 0.72,
    cloudTint: 0xffbfa0,
    cloudShadow: 0x2c2033,
    cloudDensity: 0.55,
    cloudSpeed: 0.011,
    moonAmount: 0.0,
    starAmount: 0.05,
  },
  // Image 19 style: smoky rose-violet dusk clouds
  afternoon: {
    topColor: 0x453b52,
    midColor: 0x875866,
    horizonColor: 0xf28d68,
    glowColor: 0xffad73,
    glowDir: [-0.62, 0.14, -0.77],
    glowPower: 0.8,
    cloudTint: 0xffcaa8,
    cloudShadow: 0x38283e,
    cloudDensity: 0.58,
    cloudSpeed: 0.012,
    moonAmount: 0.0,
    starAmount: 0.03,
  },
  // Image 17 style: deep dramatic sunset/dusk pink-crimson glow fading into night
  dusk: {
    topColor: 0x1e182e,
    midColor: 0x56324d,
    horizonColor: 0xd96652,
    glowColor: 0xff8a5c,
    glowDir: [-0.45, 0.09, -0.88],
    glowPower: 0.85,
    cloudTint: 0xf08c6c,
    cloudShadow: 0x161124,
    cloudDensity: 0.62,
    cloudSpeed: 0.012,
    moonAmount: 0.25,
    starAmount: 0.22,
  },
  // Default Night Start (Image 18 style): moody deep night blue-indigo with drifting clouds & crescent moon
  evening: {
    topColor: 0x060e1f,
    midColor: 0x112240,
    horizonColor: 0x1e3554,
    glowColor: 0x4b6a94,
    glowDir: [-0.4, 0.22, -0.88],
    glowPower: 0.42,
    cloudTint: 0x395880,
    cloudShadow: 0x071122,
    cloudDensity: 0.64,
    cloudSpeed: 0.014,
    moonAmount: 0.85,
    starAmount: 0.62,
  },
  // Deep Fears-to-Fathom Horror Night (Image 18 darkest): stormy indigo clouds, faint moon & dark silhouette sky
  midnight: {
    topColor: 0x030712,
    midColor: 0x0a162b,
    horizonColor: 0x122238,
    glowColor: 0x2c486e,
    glowDir: [-0.38, 0.28, -0.88],
    glowPower: 0.34,
    cloudTint: 0x294466,
    cloudShadow: 0x040914,
    cloudDensity: 0.72,
    cloudSpeed: 0.017,
    moonAmount: 0.95,
    starAmount: 0.75,
  },
  // Early dawn (Image 17 warm calm morning after surviving the night)
  dawn: {
    topColor: 0x2b2840,
    midColor: 0x734b5c,
    horizonColor: 0xee926b,
    glowColor: 0xffbe88,
    glowDir: [0.5, 0.14, -0.85],
    glowPower: 0.78,
    cloudTint: 0xffcbb0,
    cloudShadow: 0x2a2033,
    cloudDensity: 0.5,
    cloudSpeed: 0.01,
    moonAmount: 0.0,
    starAmount: 0.04,
  },
};

export interface AtmosphericNightSkyHandle {
  mesh: THREE.Mesh;
  update: (
    dt: number,
    phase: LightingPhase,
    cameraPos: THREE.Vector3,
    chaseDim01?: number
  ) => void;
  dispose: () => void;
}

export function createAtmosphericNightSky(): AtmosphericNightSkyHandle {
  const geo = buildCustomSkyDomeGeometry(165, 40, 24);
  const initial = SKY_LOOK_PRESETS.evening;

  const uniforms = {
    uTime: { value: 0 },
    uTopColor: { value: new THREE.Color(initial.topColor) },
    uMidColor: { value: new THREE.Color(initial.midColor) },
    uHorizonColor: { value: new THREE.Color(initial.horizonColor) },
    uGlowColor: { value: new THREE.Color(initial.glowColor) },
    uGlowDir: { value: new THREE.Vector3(...initial.glowDir).normalize() },
    uGlowPower: { value: initial.glowPower },
    uCloudTint: { value: new THREE.Color(initial.cloudTint) },
    uCloudShadow: { value: new THREE.Color(initial.cloudShadow) },
    uCloudDensity: { value: initial.cloudDensity },
    uCloudSpeed: { value: initial.cloudSpeed },
    uMoonAmount: { value: initial.moonAmount },
    uStarAmount: { value: initial.starAmount },
    uChaseDim: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGlowColor;
      uniform vec3 uGlowDir;
      uniform float uGlowPower;
      uniform vec3 uCloudTint;
      uniform vec3 uCloudShadow;
      uniform float uCloudDensity;
      uniform float uCloudSpeed;
      uniform float uMoonAmount;
      uniform float uStarAmount;
      uniform float uChaseDim;

      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = rot * p * 2.04 + vec2(13.1, 7.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.1, 1.0);

        // Multi-stop night/dusk atmospheric sky ramp
        float midMix = smoothstep(-0.02, 0.28, h);
        float topMix = smoothstep(0.18, 0.82, h);
        vec3 sky = mix(uHorizonColor, uMidColor, midMix);
        sky = mix(sky, uTopColor, topMix);

        // Low directional twilight / moon-side glow (matches Images 17, 18, 19)
        float glowDot = max(0.0, dot(dir, normalize(uGlowDir)));
        float horizonMask = 1.0 - smoothstep(-0.04, 0.52, h);
        float glowBand = pow(glowDot, 4.0) * horizonMask * uGlowPower;
        float wideGlow = pow(glowDot, 1.8) * (1.0 - smoothstep(0.0, 0.65, h)) * 0.45 * uGlowPower;
        sky += uGlowColor * (glowBand + wideGlow);

        // Subtle crisp crescent moon in high night sky (Image 18 reference)
        if (uMoonAmount > 0.01) {
          vec3 moonDir = normalize(vec3(-0.34, 0.34, -0.87));
          float mDot = dot(dir, moonDir);
          float moonDisc = smoothstep(0.9991, 0.99955, mDot);
          vec3 moonCutDir = normalize(moonDir + vec3(0.014, 0.008, 0.0));
          float cutDisc = smoothstep(0.99912, 0.9995, dot(dir, moonCutDir));
          float crescent = clamp(moonDisc - cutDisc * 0.96, 0.0, 1.0);
          float halo = pow(max(0.0, mDot), 48.0) * 0.22;
          sky += vec3(0.84, 0.91, 1.0) * (crescent * 0.92 + halo) * uMoonAmount * (1.0 - uChaseDim * 0.45);
        }

        // Subtle stars masked by cloud cover & horizon
        if (uStarAmount > 0.01 && h > 0.08) {
          vec2 starUv = dir.xz / (dir.y + 0.35) * 32.0;
          vec2 cell = floor(starUv);
          vec2 f = fract(starUv) - 0.5;
          float rnd = hash21(cell);
          if (rnd > 0.985) {
            float d = length(f - (vec2(hash21(cell + 7.1), hash21(cell + 19.3)) - 0.5) * 0.45);
            float twinkle = 0.7 + 0.3 * sin(uTime * 1.8 + rnd * 60.0);
            float star = smoothstep(0.14, 0.01, d) * twinkle * smoothstep(0.08, 0.32, h);
            sky += vec3(0.85, 0.9, 1.0) * star * uStarAmount * 0.55;
          }
        }

        // Slow-drifting volumetric night clouds projected on upper sky plane
        if (h > 0.015) {
          vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.35;
          vec2 drift = vec2(uTime * uCloudSpeed, uTime * uCloudSpeed * 0.42);
          float n1 = fbm(cloudUv + drift);
          float n2 = fbm(cloudUv * 2.1 - drift * 0.6 + vec2(4.2, -2.7));
          float cloudVal = n1 * 0.68 + n2 * 0.32;

          float densityThresh = mix(0.62, 0.38, uCloudDensity);
          float cloudMask = smoothstep(densityThresh, densityThresh + 0.28, cloudVal);
          cloudMask *= smoothstep(0.015, 0.14, h); // soft fade right above horizon mist

          float cloudLit = smoothstep(0.32, 0.78, n2 + glowDot * 0.35);
          vec3 cloudCol = mix(uCloudShadow, uCloudTint, cloudLit * (1.0 - uChaseDim * 0.4));
          sky = mix(sky, cloudCol, cloudMask * 0.78);
        }

        // Subtle atmospheric horizon mist & chase darkening
        float mistBand = 1.0 - smoothstep(-0.02, 0.12, h);
        sky = mix(sky, uHorizonColor * 0.85, mistBand * 0.45);
        sky *= 1.0 - uChaseDim * 0.32;

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'procedural_night_sky_dome';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  let elapsed = 0;
  const targetTop = new THREE.Color();
  const targetMid = new THREE.Color();
  const targetHor = new THREE.Color();
  const targetGlow = new THREE.Color();
  const targetCloudTint = new THREE.Color();
  const targetCloudShadow = new THREE.Color();
  const targetGlowDir = new THREE.Vector3();

  return {
    mesh,
    update: (dt, phase, cameraPos, chaseDim01 = 0) => {
      elapsed += dt;
      mesh.position.copy(cameraPos);

      const p = SKY_LOOK_PRESETS[phase] ?? SKY_LOOK_PRESETS.evening;
      const k = Math.min(1, dt * 2.6);

      targetTop.setHex(p.topColor);
      targetMid.setHex(p.midColor);
      targetHor.setHex(p.horizonColor);
      targetGlow.setHex(p.glowColor);
      targetCloudTint.setHex(p.cloudTint);
      targetCloudShadow.setHex(p.cloudShadow);
      targetGlowDir.set(p.glowDir[0], p.glowDir[1], p.glowDir[2]).normalize();

      uniforms.uTime.value = elapsed;
      uniforms.uTopColor.value.lerp(targetTop, k);
      uniforms.uMidColor.value.lerp(targetMid, k);
      uniforms.uHorizonColor.value.lerp(targetHor, k);
      uniforms.uGlowColor.value.lerp(targetGlow, k);
      uniforms.uCloudTint.value.lerp(targetCloudTint, k);
      uniforms.uCloudShadow.value.lerp(targetCloudShadow, k);
      uniforms.uGlowDir.value.lerp(targetGlowDir, k).normalize();

      uniforms.uGlowPower.value += (p.glowPower - uniforms.uGlowPower.value) * k;
      uniforms.uCloudDensity.value += (p.cloudDensity - uniforms.uCloudDensity.value) * k;
      uniforms.uCloudSpeed.value += (p.cloudSpeed - uniforms.uCloudSpeed.value) * k;
      uniforms.uMoonAmount.value += (p.moonAmount - uniforms.uMoonAmount.value) * k;
      uniforms.uStarAmount.value += (p.starAmount - uniforms.uStarAmount.value) * k;
      uniforms.uChaseDim.value += (THREE.MathUtils.clamp(chaseDim01, 0, 1) - uniforms.uChaseDim.value) * Math.min(1, dt * 4.5);
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}
