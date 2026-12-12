import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  makeCore,
  makeResearchSignal,
  makeSignal,
  makeVouchers,
} from "./objects";

type Frame = {
  index: number;
  progress: number;
  pointer: { x: number; y: number };
  reduced: boolean;
  time: number;
  delta: number;
};

export type PitchWorld = {
  render: (frame: Frame) => void;
  setVoucher: (index: number) => void;
  dispose: () => void;
};

const { clamp, lerp, smoothstep, damp } = T.MathUtils;

function mediaPlane(element: HTMLElement) {
  const portrait = element.classList.contains("p-impact-portrait");
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uImage: { value: null as T.Texture | null },
      uCover: { value: new T.Vector2(1, 1) },
      uScreen: { value: new T.Vector2() },
      uPointer: { value: new T.Vector2() },
      uProgress: { value: 0 },
      uPortrait: { value: portrait ? 1 : 0 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D uImage;
      uniform vec2 uCover, uPointer, uScreen;
      uniform float uProgress, uPortrait, uTime;
      float hash(vec2 p) { return fract(sin(dot(p,vec2(41.7,289.1))) * 43758.5453); }
      void main() {
        vec2 cell = floor(vUv * uScreen / 6.);
        float n = hash(cell);
        float threshold = n * .66 + (1.-vUv.x)*.34;
        float pixel = step(threshold,uProgress);
        float distortion = sin(uProgress * 3.14159) * .10;
        vec2 uv = (vUv-.5) * uCover + .5;
        uv.x += distortion * (hash(vec2(cell.y, 3.))- .5)
          + uPortrait * .012 * uPointer.x * sin(vUv.y*16.+uTime);
        uv.y += distortion * (n-.5) * .45;
        vec4 photo = texture2D(uImage,uv);
        float brightness = dot(photo.rgb,vec3(.2126,.7152,.0722));
        vec3 graded = mix(photo.rgb, vec3(brightness*1.12,brightness*.8,brightness*.61),.38);
        photo.rgb = mix(photo.rgb, graded, uPortrait);
        float edge = smoothstep(.02,.49,vUv.x)*smoothstep(0.,.11,vUv.y);
        gl_FragColor = vec4(photo.rgb, pixel * mix(1.,edge*.93,uPortrait));
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), material);
  mesh.visible = false;
  mesh.renderOrder = -2;
  return { mesh, element, portrait, material, started: false };
}

export function createWorld(host: HTMLElement, root: HTMLElement): PitchWorld {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  host.append(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(36, 1, 0.1, 50);
  camera.position.z = 8.5;
  const fill = new T.HemisphereLight("#ffdfbe", "#5a3020", 2);
  const key = new T.DirectionalLight("#f9e3be", 3);
  key.position.set(-3, 5, 6);
  const kicker = new T.DirectionalLight("#f58556", 2.6);
  kicker.position.set(6, -2, 2);
  scene.add(fill, key, kicker);

  const environment = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const reflection = pmrem.fromScene(environment, 0.08);
  scene.environment = reflection.texture;
  scene.environmentIntensity = 0.9;
  environment.dispose();
  pmrem.dispose();

  const core = makeCore();
  const particles = makeSignal();
  const vouchers = makeVouchers();
  const research = makeResearchSignal();
  const media = [
    ...root.querySelectorAll<HTMLElement>("[data-shader-media]"),
  ].map(mediaPlane);
  const hero = root.querySelector<HTMLElement>("[data-core-anchor]")!;
  const end = root.querySelector<HTMLElement>("[data-final-anchor]")!;
  const voucherStage = root.querySelector<HTMLElement>(
    "[data-voucher-anchor]",
  )!;
  const researchAnchor = root.querySelector<HTMLElement>(
    "[data-research-anchor]",
  )!;
  scene.add(
    core.group,
    particles,
    vouchers.group,
    research.mesh,
    ...media.map((item) => item.mesh),
  );

  let width = 0;
  let height = 0;
  let dpr = 1;
  let degraded = false;
  let lost = false;
  let rendered = false;
  let disposed = false;
  let previousIndex = -1;
  let previousProgress = -1;
  let previousReduced = false;
  let revealTime = 0;
  let endTime = 0;
  let voucherPhase = 0;
  let voucherIndex = 0;
  let requestedVoucher = 0;
  let frameAverage = 16.7;
  let slowFrames = 0;
  let lastFrameTime = 0;
  let portraitEntrance = 0;
  const pointer = new T.Vector2();
  const textureLoader = new T.TextureLoader();

  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    dpr = Math.min(
      window.devicePixelRatio || 1,
      degraded ? 1 : width < 720 ? 1.45 : 1.65,
    );
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    previousProgress = -1;
  }

  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    root.dataset.renderer = "fallback";
    media.forEach(({ element }) => delete element.dataset.texture);
  };
  const onRestored = () => {
    lost = false;
    rendered = false;
    previousProgress = -1;
    resize();
  };
  renderer.domElement.addEventListener("webglcontextlost", onLost);
  renderer.domElement.addEventListener("webglcontextrestored", onRestored);

  function worldUnits(z: number) {
    return (
      (2 *
        (camera.position.z - z) *
        Math.tan(T.MathUtils.degToRad(camera.fov) * 0.5)) /
      height
    );
  }

  function place(object: T.Object3D, x: number, y: number, z = 0) {
    const unit = worldUnits(z);
    object.position.set(
      (x - width / 2) * unit + camera.position.x,
      (height / 2 - y) * unit + camera.position.y,
      z,
    );
    return unit;
  }

  function alignMedia(frame: Frame, time: number) {
    for (const item of media) {
      const expectedScene = item.portrait ? 6 : 2;
      if (!item.started && Math.abs(frame.index - expectedScene) <= 1) {
        item.started = true;
        textureLoader.load(
          item.element.dataset.shaderMedia!,
          (texture) => {
            if (disposed) {
              texture.dispose();
              return;
            }
            texture.colorSpace = T.SRGBColorSpace;
            item.material.uniforms.uImage.value = texture;
            previousProgress = -1;
          },
          undefined,
          () => {
            /* Keep the native image visible. */
          },
        );
      }
      const texture = item.material.uniforms.uImage.value;
      if (!texture) continue;
      const rect = item.element.getBoundingClientRect();
      item.mesh.visible =
        rect.bottom > 0 &&
        rect.top < height &&
        rect.width > 0 &&
        rect.height > 0;
      if (!item.mesh.visible) continue;
      const unit = place(
        item.mesh,
        rect.x + rect.width * 0.5,
        rect.y + rect.height * 0.5,
        -0.8,
      );
      item.mesh.scale.set(rect.width * unit, rect.height * unit, 1);
      const ratio =
        rect.width / rect.height / (texture.image.width / texture.image.height);
      item.material.uniforms.uCover.value.set(
        Math.min(1, ratio),
        Math.min(1, 1 / ratio),
      );
      item.material.uniforms.uScreen.value.set(rect.width, rect.height);
      item.material.uniforms.uPointer.value.copy(pointer);
      item.material.uniforms.uTime.value = time;
      const progress = smoothstep((height - rect.top) / height, 0.08, 0.74);
      item.material.uniforms.uProgress.value = frame.reduced ? 1 : progress;
      item.element.dataset.texture = "ready";
    }
  }

  return {
    render(frame) {
      if (lost || !width || !height || document.hidden) return;
      const { index, progress, reduced, time, delta } = frame;
      const currentTime = reduced ? 0 : time;
      const dt = Math.min(delta, 45) / 1000;
      const mobile = width <= 800;
      const previous = previousIndex;
      const changed = index !== previous;
      const newPreference = previousReduced !== reduced;
      const idle =
        reduced ||
        (index !== 0 &&
          index !== 1 &&
          index !== 2 &&
          index !== 5 &&
          index !== 8);
      if (
        idle &&
        rendered &&
        !changed &&
        !newPreference &&
        progress === previousProgress &&
        requestedVoucher === voucherIndex
      )
        return;
      previousIndex = index;
      previousProgress = progress;
      previousReduced = reduced;

      if (lastFrameTime && time - lastFrameTime < 0.08 && !reduced) {
        frameAverage = lerp(frameAverage, Math.min(delta, 65), 0.035);
        slowFrames =
          frameAverage > 27 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
        if (!degraded && dpr > 1 && slowFrames > 75) {
          degraded = true;
          resize();
        }
      }
      lastFrameTime = time;
      if (reduced) pointer.set(0, 0);
      else {
        pointer.x = damp(pointer.x, frame.pointer.x, 6, dt);
        pointer.y = damp(pointer.y, frame.pointer.y, 6, dt);
      }
      const heroRect = hero.getBoundingClientRect();
      const finalRect = end.getBoundingClientRect();
      const voucherRect = voucherStage.getBoundingClientRect();
      const researchRect = researchAnchor.getBoundingClientRect();
      camera.position.z =
        8.55 -
        (reduced
          ? 0
          : index === 0
            ? clamp(progress, 0, 1) * 0.75
            : index === 8
              ? clamp(progress + 0.3, 0, 1) * 0.5
              : 0.25);
      camera.position.x = pointer.x * 0.14;
      camera.position.y = pointer.y * 0.1;
      key.position.x = -3 + pointer.x * 2.3;
      key.position.y = 5 + pointer.y * 1.9;

      core.group.visible = index < 3 || index >= 7;
      particles.visible = core.group.visible;
      if (root.dataset.loading) revealTime = time;
      const intro = reduced ? 1 : smoothstep(time - revealTime, 0.02, 0.99);
      let morph = 0;
      if (index >= 7) {
        if (changed || !endTime) endTime = time;
        const enter = smoothstep(
          (height - finalRect.top) / Math.max(height, 1),
          0.06,
          0.62,
        );
        morph = reduced ? 1 : enter * smoothstep(time - endTime, 0.04, 1.05);
        const unit = place(
          core.group,
          finalRect.x + finalRect.width / 2,
          finalRect.y + finalRect.height / 2,
        );
        core.group.scale.setScalar(
          finalRect.width * unit * 0.15 * (1 - morph * 0.98),
        );
        core.group.rotation.set(0.35 + morph * 2.1, -0.4 + morph * 1.15, -0.17);
        particles.position.copy(core.group.position);
        particles.scale.setScalar(
          finalRect.width * unit * (mobile ? 0.21 : 0.18),
        );
        particles.material.uniforms.uOpacity.value = enter;
      } else {
        const transition =
          index === 0
            ? smoothstep(progress, 0.18, 0.99) * 0.62
            : index === 1
              ? 0.63 + smoothstep(progress, -0.25, 0.6) * 0.31
              : 0.99;
        const follow = index === 0 ? clamp(progress, 0, 1) : 1;
        const unit = place(
          core.group,
          heroRect.x + heroRect.width / 2 + transition * (mobile ? 19 : 54),
          heroRect.y +
            heroRect.height / 2 +
            Math.max(0, -heroRect.y) * follow * 0.54 -
            (reduced ? 0 : transition * height * 0.17),
        );
        const collapse = reduced ? 0 : transition;
        const diameter =
          Math.min(heroRect.width, heroRect.height) * (mobile ? 0.87 : 0.89);
        core.group.scale.setScalar(
          ((diameter * unit) / 4.25) * (1 - collapse * 0.58),
        );
        core.group.rotation.set(
          0.3 - pointer.y * 0.11 + collapse * 1.28,
          -0.41 + pointer.x * 0.16 - collapse * 0.65,
          -0.18 + collapse * 0.56,
        );
        core.base.position.set(
          -0.42 * (1 - intro),
          -0.3 * (1 - intro),
          -0.64 * (1 - intro),
        );
        core.dial.position.set(
          0.35 * (1 - intro),
          0.22 * (1 - intro),
          0.38 * (1 - intro),
        );
        core.lens.position.set(
          -0.43 * (1 - intro),
          0.71 * (1 - intro),
          1.05 * (1 - intro),
        );
        core.orbit.rotation.z = currentTime * -0.12 - collapse * 2;
        core.orbit.scale.setScalar(1 + 0.38 * (1 - intro) + collapse * 0.72);
        core.dial.rotation.z = currentTime * 0.14 + collapse * 2.5;
        core.lens.rotation.z = -0.14 + pointer.x * 0.14;
        particles.position.copy(core.group.position);
        particles.scale.setScalar(diameter * unit * 0.218);
        particles.material.uniforms.uOpacity.value =
          0.64 * (1 - smoothstep(collapse, 0.64, 0.99));
      }
      core.metal.uniforms.uPointer.value.copy(pointer);
      core.metal.uniforms.uTime.value = currentTime;
      core.wave(currentTime * 2, 0.5 + Math.abs(pointer.x) * 0.5);
      particles.material.uniforms.uMorph.value = morph;
      particles.material.uniforms.uTime.value = currentTime;
      particles.material.uniforms.uScatter.value = 1 + 0.18 * (1 - intro);
      particles.material.uniforms.uSize.value =
        dpr * (morph > 0.15 ? (mobile ? 1.75 : 2.35) : 1.48);

      research.mesh.visible =
        researchRect.bottom > 0 && researchRect.top < height;
      if (research.mesh.visible) {
        const unit = place(
          research.mesh,
          researchRect.x + researchRect.width * 0.61,
          researchRect.y + researchRect.height * 0.5,
        );
        research.mesh.scale.setScalar(researchRect.width * unit * 0.077);
        research.mesh.rotation.set(
          0.16 - pointer.y * 0.09,
          pointer.x * 0.12,
          0,
        );
        const organize = reduced
          ? 1
          : smoothstep((height - researchRect.top) / height, 0, 0.35);
        research.arrange(organize, currentTime);
      }
      vouchers.group.visible =
        voucherRect.bottom > 0 &&
        voucherRect.top < height &&
        index >= 4 &&
        index <= 6;
      if (vouchers.group.visible) {
        if (requestedVoucher !== voucherIndex && voucherPhase === 0)
          voucherPhase = 1;
        if (voucherPhase > 0) {
          voucherPhase = Math.max(0, voucherPhase - dt * 2.4);
          if (
            (voucherPhase < 0.53 || reduced) &&
            requestedVoucher !== voucherIndex
          ) {
            voucherIndex = requestedVoucher;
            vouchers.face.map = vouchers.faces[voucherIndex];
          }
          if (reduced) voucherPhase = 0;
        }
        const unit = place(
          vouchers.group,
          voucherRect.x + voucherRect.width * 0.5,
          voucherRect.y + voucherRect.height * 0.49,
        );
        vouchers.group.scale.setScalar(
          (Math.min(voucherRect.width * 0.9, voucherRect.height * 1.42) *
            unit) /
            4.45,
        );
        vouchers.group.rotation.set(
          0.16 - pointer.y * 0.17,
          -0.22 + pointer.x * 0.24,
          -0.1,
        );
        vouchers.plates.forEach((plate, i) => {
          const phase = reduced ? 0 : Math.sin(voucherPhase * Math.PI);
          plate.position.set(
            (i - 1) * 0.21 + (i === 2 ? phase * 0.44 : 0),
            (i - 1) * 0.19,
            i * 0.12,
          );
          plate.rotation.set(
            0,
            i === 2 ? phase * -0.78 : 0,
            (i - 1) * 0.15 + (i === 2 ? phase * 0.11 : 0),
          );
        });
      }
      if (changed && index === 6) portraitEntrance = currentTime;
      alignMedia(frame, currentTime - portraitEntrance);
      renderer.render(scene, camera);
      if (!rendered) {
        rendered = true;
        root.dataset.renderer = "webgl";
      }
    },
    setVoucher(index) {
      requestedVoucher = index;
      previousProgress = -1;
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      renderer.domElement.removeEventListener(
        "webglcontextrestored",
        onRestored,
      );
      const geometries = new Set<T.BufferGeometry>();
      const materials = new Set<T.Material>();
      scene.traverse((node) => {
        if (!(node instanceof T.Mesh || node instanceof T.Points)) return;
        geometries.add(node.geometry);
        const assigned = Array.isArray(node.material)
          ? node.material
          : [node.material];
        assigned.forEach((material) => materials.add(material));
        if (node instanceof T.InstancedMesh) node.dispose();
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      vouchers.faces.forEach((face) => face.dispose());
      media.forEach(({ element, material }) => {
        material.uniforms.uImage.value?.dispose();
        delete element.dataset.texture;
      });
      reflection.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      delete root.dataset.renderer;
    },
  };
}
