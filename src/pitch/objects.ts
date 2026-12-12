import * as T from "three";
import { bountySteps } from "./story";

const tau = Math.PI * 2;

export function makeCore() {
  const group = new T.Group();
  const gold = new T.MeshStandardMaterial({
    color: 0xc98e51,
    metalness: 0.88,
    roughness: 0.27,
  });
  const copper = new T.MeshStandardMaterial({
    color: 0x9d462d,
    metalness: 0.68,
    roughness: 0.29,
  });
  const black = new T.MeshStandardMaterial({
    color: 0x271d18,
    metalness: 0.67,
    roughness: 0.34,
  });
  const edge = new T.MeshStandardMaterial({
    color: 0xe7bd7c,
    metalness: 0.71,
    roughness: 0.25,
  });
  const darkGold = new T.MeshStandardMaterial({
    color: 0x67452b,
    metalness: 0.64,
    roughness: 0.44,
  });
  const signal = new T.MeshStandardMaterial({
    color: 0xffc57b,
    emissive: 0xce7239,
    emissiveIntensity: 0.8,
    metalness: 0.33,
    roughness: 0.4,
  });

  const base = new T.Group();
  const dial = new T.Group();
  const lens = new T.Group();
  const orbit = new T.Group();
  group.add(base, dial, lens, orbit);

  function cylinder(
    parent: T.Group,
    radius: number,
    depth: number,
    z: number,
    material: T.Material,
  ) {
    const mesh = new T.Mesh(
      new T.CylinderGeometry(radius, radius, depth, 112),
      material,
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.z = z;
    parent.add(mesh);
    return mesh;
  }
  function ring(
    parent: T.Group,
    radius: number,
    tube: number,
    z: number,
    material: T.Material,
    arc = tau,
    phase = 0,
  ) {
    const mesh = new T.Mesh(
      new T.TorusGeometry(radius, tube, 7, arc === tau ? 128 : 64, arc),
      material,
    );
    mesh.position.z = z;
    mesh.rotation.z = phase;
    parent.add(mesh);
    return mesh;
  }

  cylinder(base, 2.03, 0.17, -0.08, copper);
  cylinder(base, 2.09, 0.09, 0.008, gold);
  ring(base, 2.079, 0.032, 0.058, edge);
  ring(base, 2.025, 0.014, -0.169, darkGold);
  ring(base, 1.99, 0.015, -0.139, gold);
  cylinder(dial, 1.99, 0.08, 0.049, black);
  ring(dial, 1.984, 0.019, 0.125, gold);
  ring(dial, 1.922, 0.009, 0.127, darkGold);
  ring(dial, 1.81, 0.014, 0.116, copper);

  const metal = new T.ShaderMaterial({
    uniforms: { uPointer: { value: new T.Vector2() }, uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform vec2 uPointer;
      uniform float uTime;
      float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main() {
        vec2 p = (vUv - .5) * 2.;
        float r = length(p);
        float a = atan(p.y,p.x);
        float rotate = a + uPointer.x*.35;
        float grooves = .58 + .25*sin(r*563. + 2.0*sin(3.*a)) + .10*sin(r*239.);
        float bands = .61 + .19*sin(r*62.) + .13*sin(r*95.) + .07*sin(r*173.);
        float sheen = pow(max(0., cos(rotate - .85 + uPointer.y*.25)), 22.);
        float foil = pow(max(0., cos(rotate + 2.2)), 15.);
        float whiteLight = pow(max(0., cos(rotate - 1.31)), 95.);
        float bounce = pow(max(0., cos(rotate + .4)), 8.);
        float etch = smoothstep(.94,.951,r) * (1.-smoothstep(.974,.98,r));
        float marks = step(.87,fract((a + 3.14159) * 18.46)) * etch;
        float etchedRim = exp(-abs(r-.926)*420.) + exp(-abs(r-.899)*415.);
        vec3 color = mix(vec3(.019,.016,.013),vec3(.11,.065,.037),bands*grooves);
        color += vec3(.32,.213,.124)*sheen*grooves*(.54+.46*bands);
        color += vec3(.21,.132,.075)*foil*grooves + vec3(.16,.104,.063)*whiteLight*bands;
        color += vec3(.135,.049,.021)*bounce*(.65+.35*sin(r*35.));
        color += vec3(.44,.27,.12)*(marks*.43+etchedRim*.20);
        color += (grain(gl_FragCoord.xy + floor(uTime * 9.)) - .5)*.009;
        gl_FragColor = vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const surface = new T.Mesh(new T.CircleGeometry(1.96, 128), metal);
  surface.position.z = 0.111;
  dial.add(surface);

  for (let i = 0; i < 6; i++) {
    const angle = (i * tau) / 6;
    ring(orbit, 2.25, 0.011, 0.06, edge, 0.37, angle + 0.2);
    ring(orbit, 2.36, 0.008, -0.02, copper, 0.13, angle + 0.4);
    ring(dial, 1.73, 0.013, 0.133, i % 2 ? darkGold : gold, 0.15, angle + 0.27);
  }
  for (let i = 0; i < 12; i++) {
    const angle = (i * tau) / 12;
    const bolt = cylinder(
      dial,
      i % 3 === 0 ? 0.032 : 0.019,
      0.025,
      0.148,
      i % 3 === 0 ? gold : darkGold,
    );
    bolt.position.x = Math.cos(angle) * 1.89;
    bolt.position.y = Math.sin(angle) * 1.89;
  }

  cylinder(lens, 0.792, 0.18, 0.16, gold);
  cylinder(lens, 0.752, 0.095, 0.263, copper);
  ring(lens, 0.744, 0.027, 0.307, edge);
  ring(lens, 0.682, 0.022, 0.32, copper);
  ring(lens, 0.632, 0.011, 0.343, gold);
  cylinder(lens, 0.625, 0.055, 0.295, black);
  ring(lens, 0.492, 0.008, 0.333, darkGold);
  ring(lens, 0.388, 0.006, 0.334, copper);

  const bars = new T.InstancedMesh(
    new T.BoxGeometry(0.012, 1, 0.018),
    signal,
    37,
  );
  const marker = new T.Object3D();
  bars.position.z = 0.357;
  lens.add(bars);
  function wave(t: number, intensity: number) {
    for (let i = 0; i < bars.count; i++) {
      const x = (i - 18) / 18;
      const envelope = Math.pow(1 - Math.abs(x), 0.7);
      const shape = Math.abs(
        Math.sin(i * 1.79 + t) * Math.sin(i * 0.49 - t * 0.5),
      );
      marker.position.set(x * 0.5, 0, 0);
      marker.scale.set(
        1,
        0.025 + envelope * shape * (0.38 + intensity * 0.22),
        1,
      );
      marker.updateMatrix();
      bars.setMatrixAt(i, marker.matrix);
    }
    bars.instanceMatrix.needsUpdate = true;
  }
  wave(0, 0.6);
  return { group, base, dial, lens, orbit, metal, wave };
}

function ticketTexture(label: string, index: number, tone: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, 768, 384);
  ctx.strokeStyle = "#392318";
  ctx.lineWidth = 3;
  ctx.strokeRect(17, 16, 734, 351);
  ctx.strokeRect(25, 24, 718, 335);
  ctx.lineWidth = 1;
  for (let i = 0; i < 64; i++) {
    ctx.strokeStyle = i % 2 ? "#704a3433" : "#fcf0ce35";
    ctx.beginPath();
    ctx.ellipse(376, 192, 335 - i * 4.7, 152 - i * 2.1, 0, 0, tau);
    ctx.stroke();
  }
  ctx.strokeStyle = "#472a20";
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.moveTo(597, 16);
  ctx.lineTo(597, 366);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#302118";
  ctx.font = "600 21px monospace";
  ctx.fillText("HITLAB / RESEARCH PASS", 49, 74);
  ctx.font = "900 57px 'Barlow Condensed', 'Arial Narrow', sans-serif";
  ctx.fillText(label, 49, 191, 518);
  ctx.font = "600 18px monospace";
  ctx.fillText("PRIVATE AUDIENCE INTELLIGENCE", 49, 307);
  ctx.font = "700 39px monospace";
  ctx.fillText(String(index + 1).padStart(2, "0"), 634, 225);
  for (let i = 0; i < 22; i++)
    ctx.fillRect(632 + i * 3.6, 248, (i % 3) + 0.8, 41);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function makeVouchers() {
  const group = new T.Group();
  const shape = new T.Shape();
  shape.moveTo(-2, -0.97);
  shape.lineTo(2, -0.97);
  shape.lineTo(2, -0.22);
  shape.quadraticCurveTo(1.65, 0, 2, 0.22);
  shape.lineTo(2, 0.97);
  shape.lineTo(-2, 0.97);
  shape.lineTo(-2, 0.22);
  shape.quadraticCurveTo(-1.65, 0, -2, -0.22);
  shape.closePath();

  const geometry = new T.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelSize: 0.013,
    bevelThickness: 0.012,
    bevelSegments: 2,
    curveSegments: 12,
    steps: 1,
  });
  const faceGeometry = new T.ShapeGeometry(shape, 12);
  const uv = faceGeometry.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (uv.getX(i) + 2) / 4, (uv.getY(i) + 0.97) / 1.94);

  const faces = bountySteps.map((step, index) =>
    ticketTexture(step.stamp, index, "#dcb575"),
  );
  const plates = ["#5b3324", "#b46543", "#d9b272"].map((tone, index) => {
    const holder = new T.Group();
    holder.add(
      new T.Mesh(
        geometry,
        new T.MeshStandardMaterial({
          color: tone,
          metalness: 0.49,
          roughness: 0.5,
        }),
      ),
    );
    if (index === 2) {
      const face = new T.Mesh(
        faceGeometry,
        new T.MeshBasicMaterial({ map: faces[0] }),
      );
      face.position.z = 0.073;
      holder.add(face);
    }
    group.add(holder);
    return holder;
  });
  const face = plates[2].children[1] as T.Mesh<
    T.ShapeGeometry,
    T.MeshBasicMaterial
  >;
  return { group, plates, face: face.material, faces };
}

export function makeSignal() {
  const canvas = document.createElement("canvas");
  canvas.width = 490;
  canvas.height = 190;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "900 171px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("hitlab.", 245, 152);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const target: number[] = [];
  for (let y = 19; y < 159; y += 3) {
    for (let x = 20; x < 470; x += 3) {
      if (pixels[(y * canvas.width + x) * 4 + 3] > 170)
        target.push((x / 490 - 0.5) * 5.3, (0.5 - y / 190) * 2.08, 0.13);
    }
  }
  const scatter = new Float32Array(target.length);
  const colors = new Float32Array(target.length);
  for (let i = 0; i < target.length; i += 3) {
    const angle = i * 2.399963;
    const distance = 1.05 + (Math.sin(i * 0.79) * 0.5 + 0.5) * 1.96;
    scatter[i] = Math.cos(angle) * distance;
    scatter[i + 1] = Math.sin(angle) * distance;
    scatter[i + 2] = Math.sin(i * 0.818) * 0.42;
    const color = new T.Color(
      target[i] > 1.56 ? "#e38a64" : i % 6 === 0 ? "#fff0bc" : "#eab978",
    );
    color.toArray(colors, i);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(scatter, 3));
  geo.setAttribute("aWord", new T.BufferAttribute(new Float32Array(target), 3));
  geo.setAttribute("aColor", new T.BufferAttribute(colors, 3));
  const mat = new T.ShaderMaterial({
    uniforms: {
      uMorph: { value: 0 },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSize: { value: 2.0 },
      uScatter: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 aWord;
      attribute vec3 aColor;
      varying vec3 vColor;
      uniform float uMorph, uTime, uOpacity, uSize, uScatter;
      varying float vAlpha;
      void main() {
        float s = fract(sin(dot(position.xy,vec2(12.9898,78.233))) * 43758.5453);
        float m = smoothstep(s * .4, .58 + s * .42, uMorph);
        vec3 p = position * uScatter;
        p.xy += (1. - m) * .10 * vec2(sin(uTime + position.y * 5.), cos(uTime + position.x * 4.));
        p = mix(p, aWord, m);
        vColor = aColor;
        vAlpha = uOpacity * mix(step(.86,s) * (.55 + .45 * sin(uTime*2.7 + s*40.)), 1., m);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        gl_PointSize = uSize * mix(.65 + .7*s, 1.1, m);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float a = 1. - smoothstep(.23,.48,length(gl_PointCoord-.5));
        gl_FragColor = vec4(vColor, a * vAlpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

export function makeResearchSignal() {
  const count = 31;
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(0.035, 1, 0.035),
    new T.MeshStandardMaterial({
      color: "#ac4e36",
      metalness: 0.34,
      roughness: 0.53,
    }),
    count,
  );
  const point = new T.Object3D();
  mesh.frustumCulled = false;
  function arrange(progress: number, time: number) {
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const angle = t * tau * 1.82;
      const amplitude =
        (0.12 +
          Math.abs(Math.sin(i * 1.72) * Math.cos(i * 0.49 + time * 0.24)) *
            0.65) *
        Math.sin(t * Math.PI);
      point.position.set(
        T.MathUtils.lerp(
          Math.cos(angle) * (0.27 + t * 1.55),
          (t - 0.5) * 4.2,
          progress,
        ),
        Math.sin(angle) * 0.55 * (1 - progress),
        Math.sin(i * 1.47) * 0.45 * (1 - progress),
      );
      point.rotation.z = angle * (1 - progress);
      point.scale.set(1, 0.07 + amplitude * progress, 1);
      point.updateMatrix();
      mesh.setMatrixAt(i, point.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  arrange(1, 0);
  return { mesh, arrange };
}
