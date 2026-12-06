import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.185.1/build/three.module.min.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const easing = (rate, delta) => 1 - Math.exp(-rate * delta);
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function emit(root, name, detail = {}) {
  root.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
}

function resolvedImage(url) {
  return new URL(url, window.location.origin).href;
}

class ShoperaVitrineRoom {
  constructor(root) {
    this.root = root;
    this.canvas = root.querySelector("[data-vitrine-canvas]");
    this.items = JSON.parse(root.dataset.items || "[]");
    this.bySlug = new Map(this.items.map((item) => [item.slug, item]));
    this.meshBySlug = new Map();
    this.hoveredSlug = null;
    this.selectedSlug = null;
    this.visible = true;
    this.frameId = 0;
    this.lastFrame = 0;
    this.destroyed = false;
    this.viewName = "store";
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.drag = null;
    this.focusTint = null;

    if (!this.canvas || !this.items.length || !window.WebGL2RenderingContext) {
      throw new Error("WebGL 2 is not available for the Shopera virtual store.");
    }

    const context = this.canvas.getContext("webgl2", {
      alpha: false,
      antialias: true,
      powerPreference: "high-performance",
    });
    if (!context) throw new Error("The browser could not create a WebGL 2 context.");

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      context,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.isSmall = window.matchMedia("(max-width: 760px)").matches
      || (navigator.hardwareConcurrency || 8) <= 4
      || (navigator.deviceMemory || 8) <= 4;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isSmall ? 1.35 : 1.8));
    this.renderer.shadowMap.enabled = !this.isSmall;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#d9ccbb");
    this.scene.fog = new THREE.Fog("#d9ccbb", 15, 34);
    this.camera = new THREE.PerspectiveCamera(this.isSmall ? 58 : 49, 1, 0.1, 55);
    this.camera.position.set(0, 2.45, 11);
    this.lookAt = new THREE.Vector3(0, 1.55, 0);
    this.desiredLook = this.lookAt.clone();
    this.desiredPosition = this.camera.position.clone();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.productMeshes = [];

    this.buildRoom();
    this.buildDisplays();
    this.resize();
    this.bind();
    this.observer = new IntersectionObserver((entries) => {
      this.visible = Boolean(entries[0]?.isIntersecting);
      if (this.visible) this.kick();
      else this.stop();
    }, { rootMargin: "120px" });
    this.observer.observe(this.root);
    this.root.dataset.vitrineInitialized = "true";
    emit(this.root, "shopera-vitrine:ready");
    this.kick();
  }

  makePlaster(base, seed = 1) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const context = canvas.getContext("2d");
    context.fillStyle = base;
    context.fillRect(0, 0, 512, 512);
    let value = seed;
    const random = () => {
      value = (value * 16807) % 2147483647;
      return value / 2147483647;
    };
    for (let index = 0; index < 240; index += 1) {
      const x = random() * 512;
      const y = random() * 512;
      const radius = 24 + random() * 85;
      const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, random() > 0.5 ? "rgba(255,255,255,.065)" : "rgba(55,38,22,.045)");
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      context.fillStyle = gradient;
      context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  textTexture(title, subtitle, tone = "light") {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 360;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.textAlign = "center";
    context.textBaseline = "middle";

    // Clothing sits against the deep-green feature wall; the other
    // displays use the darker ink colour against the light plaster.
    // This is text-only artwork: the canvas remains fully transparent.
    const palette = tone === "light"
      ? { title: "#fff8ed", price: "#e2c18b", rule: "#c49a5b", shadow: "rgba(0, 0, 0, 0.48)" }
      : { title: "#49372d", price: "#8c6848", rule: "#c2a477", shadow: "rgba(255, 255, 255, 0.22)" };

    const fitText = (value, font, maxWidth, maxLength = 64) => {
      let result = String(value ?? "").trim().slice(0, maxLength);
      context.font = font;
      while (result.length > 8 && context.measureText(result).width > maxWidth) {
        result = `${result.slice(0, -2).trimEnd()}…`;
      }
      return result;
    };

    const titleFont = "600 108px Georgia";
    context.fillStyle = palette.title;
    context.font = titleFont;
    context.shadowColor = palette.shadow;
    context.shadowBlur = 5;
    context.shadowOffsetY = 2;
    context.fillText(fitText(title, titleFont, 1120), canvas.width / 2, 91);

    context.shadowColor = "transparent";
    context.shadowBlur = 0;
    context.shadowOffsetY = 0;
    context.fillStyle = palette.rule;
    context.globalAlpha = 0.95;
    context.fillRect(canvas.width / 2 - 56, 178, 112, 4);

    const priceFont = "600 78px Arial";
    context.globalAlpha = 1;
    context.fillStyle = palette.price;
    context.font = priceFont;
    context.fillText(fitText(subtitle, priceFont, 1120, 42), canvas.width / 2, 278);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    return texture;
  }
  makeProductDisplayTexture(source) {
    try {
      const sourceWidth = source.naturalWidth || source.width;
      const sourceHeight = source.naturalHeight || source.height;
      if (!sourceWidth || !sourceHeight) return null;

      // Bound canvas work for phones and lower-powered devices.
      const scale = Math.min(1, 560 / Math.max(sourceWidth, sourceHeight));
      const width = Math.max(1, Math.round(sourceWidth * scale));
      const height = Math.max(1, Math.round(sourceHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return null;
      context.drawImage(source, 0, 0, width, height);

      const frame = context.getImageData(0, 0, width, height);
      const pixels = frame.data;
      const sampleCorner = (left, top) => {
        const samples = [];
        for (let y = 0; y < Math.min(10, height); y += 1) {
          for (let x = 0; x < Math.min(10, width); x += 1) {
            const px = top ? height - 1 - y : y;
            const py = left ? width - 1 - x : x;
            const offset = (px * width + py) * 4;
            samples.push([pixels[offset], pixels[offset + 1], pixels[offset + 2]]);
          }
        }
        return [0, 1, 2].map((channel) => {
          const values = samples.map((sample) => sample[channel]).sort((x, y) => x - y);
          return values[Math.floor(values.length / 2)] || 0;
        });
      };
      const corners = [
        sampleCorner(false, false),
        sampleCorner(true, false),
        sampleCorner(false, true),
        sampleCorner(true, true),
      ];
      const background = [0, 1, 2].map((channel) =>
        corners.reduce((sum, corner) => sum + corner[channel], 0) / corners.length,
      );
      const cornerVariation = Math.max(...corners.map((corner) =>
        Math.hypot(
          corner[0] - background[0],
          corner[1] - background[1],
          corner[2] - background[2],
        ),
      ));

      // Only key a consistent studio backdrop shared by all four corners.
      // It may be white, cream, grey or dark; saturated/varied scenes are
      // preserved rather than risking removal of the garment itself.
      if (cornerVariation > 34) return null;
      const tolerance = clamp(28 + cornerVariation * 0.9, 30, 48);
      const total = width * height;
      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;
      const colourDistance = (index) => {
        const offset = index * 4;
        return Math.hypot(
          pixels[offset] - background[0],
          pixels[offset + 1] - background[1],
          pixels[offset + 2] - background[2],
        );
      };
      const enqueue = (index) => {
        if (index < 0 || index >= total || visited[index] || colourDistance(index) > tolerance) return;
        visited[index] = 1;
        queue[tail] = index;
        tail += 1;
      };

      for (let x = 0; x < width; x += 1) {
        enqueue(x);
        enqueue((height - 1) * width + x);
      }
      for (let y = 0; y < height; y += 1) {
        enqueue(y * width);
        enqueue(y * width + width - 1);
      }

      while (head < tail) {
        const index = queue[head++];
        const offset = index * 4;
        pixels[offset + 3] = 0;
        const x = index % width;
        const y = Math.floor(index / width);
        if (x > 0) enqueue(index - 1);
        if (x + 1 < width) enqueue(index + 1);
        if (y > 0) enqueue(index - width);
        if (y + 1 < height) enqueue(index + width);
      }

      // Lightly feather pixels bordering the removed backdrop to avoid a
      // hard rectangular halo around the garment silhouette.
      const feather = 24;
      for (let index = 0; index < total; index += 1) {
        if (visited[index]) continue;
        const x = index % width;
        const y = Math.floor(index / width);
        const touchesBackdrop =
          (x > 0 && visited[index - 1])
          || (x + 1 < width && visited[index + 1])
          || (y > 0 && visited[index - width])
          || (y + 1 < height && visited[index + width]);
        if (!touchesBackdrop) continue;
        const distance = colourDistance(index);
        if (distance < tolerance + feather) {
          const offset = index * 4;
          const softness = clamp((distance - tolerance) / feather, 0, 1);
          pixels[offset + 3] = Math.round(pixels[offset + 3] * softness);
        }
      }

      // Ignore tiny accidental edge matches rather than changing a product.
      if (tail < total * 0.018) return null;
      context.putImageData(frame, 0, 0);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      texture.needsUpdate = true;
      return texture;
    } catch (error) {
      // Cross-origin images without canvas permission keep their original map.
      return null;
    }
  }

  plane(width, height, material, position, rotation = [0, 0, 0]) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  box(width, height, depth, material, position, castShadow = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(...position);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  buildRoom() {
    const wallTexture = this.makePlaster("#e9e1d5", 19);
    const featureTexture = this.makePlaster("#2d3c35", 47);
    const floorTexture = this.makePlaster("#b9a992", 83);
    floorTexture.repeat.set(2, 3);
    const wall = new THREE.MeshStandardMaterial({ map: wallTexture, color: "#eee8de", roughness: 0.95 });
    const feature = new THREE.MeshStandardMaterial({ map: featureTexture, color: "#d9d2c6", roughness: 0.82 });
    const floor = new THREE.MeshStandardMaterial({ map: floorTexture, color: "#c4b59f", roughness: 0.42 });
    const ceiling = new THREE.MeshStandardMaterial({ color: "#eee9e0", roughness: 1 });
    const brass = new THREE.MeshStandardMaterial({ color: "#b8955d", metalness: 0.82, roughness: 0.27 });
    const oak = new THREE.MeshStandardMaterial({ color: "#a77e53", roughness: 0.68 });
    const dark = new THREE.MeshStandardMaterial({ color: "#28231e", roughness: 0.55 });
    const trim = new THREE.MeshStandardMaterial({ color: "#d4c5ae", roughness: 0.7 });

    this.box(10.2, 0.18, 12.2, floor, [0, -0.1, 0], false);
    this.plane(10, 4.2, feature, [0, 2.05, -6], [0, 0, 0]);
    this.plane(10, 4.2, wall, [0, 2.05, 6], [0, Math.PI, 0]);
    this.plane(12, 4.2, wall, [-5, 2.05, 0], [0, Math.PI / 2, 0]);
    this.plane(12, 4.2, wall, [5, 2.05, 0], [0, -Math.PI / 2, 0]);
    this.plane(10, 12, ceiling, [0, 4.2, 0], [Math.PI / 2, 0, 0]);

    for (const x of [-4.4, -2.2, 0, 2.2, 4.4]) {
      this.box(0.035, 0.035, 10.6, brass, [x, 4.12, 0], false);
    }
    this.box(10, 0.09, 0.14, dark, [0, 0.045, -5.92], false);
    this.box(10, 0.09, 0.14, dark, [0, 0.045, 5.92], false);

    this.scene.add(new THREE.HemisphereLight("#fff5e6", "#6c5948", 1.05));
    const key = new THREE.DirectionalLight("#fff0dc", 2.15);
    key.position.set(-2.5, 7, 5);
    key.castShadow = !this.isSmall;
    key.shadow.mapSize.set(1024, 1024);
    this.scene.add(key);

    for (const [x, z, targetX, targetZ] of [
      [-2.7, -1.8, 0, -4.8],
      [2.7, -1.8, 0, -4.8],
      [-2.8, 2.2, -4.6, 0],
      [2.8, 2.2, 4.6, 0],
    ]) {
      const spot = new THREE.SpotLight("#ffe2b5", 34, 13, 0.62, 0.82, 1.4);
      spot.position.set(x, 3.95, z);
      spot.target.position.set(targetX, 1.1, targetZ);
      this.scene.add(spot, spot.target);
    }

    this.box(8.7, 0.08, 0.2, oak, [0, 0.05, -5.67]);
    this.box(8.7, 0.04, 0.06, brass, [0, 0.12, -5.56], false);

    const logoCanvas = document.createElement("canvas");
    logoCanvas.width = 1400;
    logoCanvas.height = 260;
    const logoContext = logoCanvas.getContext("2d");
    logoContext.fillStyle = "#eee3d1";
    logoContext.font = "500 138px Georgia";
    logoContext.textAlign = "center";
    logoContext.textBaseline = "middle";
    logoContext.letterSpacing = "24px";
    logoContext.fillText("SHOPERA", 700, 130);
    const logoTexture = new THREE.CanvasTexture(logoCanvas);
    logoTexture.colorSpace = THREE.SRGBColorSpace;
    const logo = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.72),
      new THREE.MeshBasicMaterial({ map: logoTexture, transparent: true, depthWrite: false }),
    );
    logo.position.set(0, 3.15, -5.88);
    this.scene.add(logo);

    // A dressed, abstract mannequin display gives the room a human-scale focal point.
    const mannequin = new THREE.Group();
    mannequin.position.set(4.18, 0, 2.25);
    mannequin.scale.setScalar(0.72);
    this.scene.add(mannequin);
    const bodyMat = new THREE.MeshStandardMaterial({ color: "#d7c6af", roughness: 0.9 });
    const standMat = new THREE.MeshStandardMaterial({ color: "#44362c", metalness: 0.35, roughness: 0.5 });
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.31, 0.09, 28), standMat);
    pedestal.position.y = 0.05;
    mannequin.add(pedestal);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.78, 5, 14), bodyMat);
    torso.position.y = 1.42;
    mannequin.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), bodyMat);
    head.position.y = 2.12;
    mannequin.add(head);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.58, 4, 10), bodyMat);
      arm.position.set(side * 0.39, 1.46, 0);
      arm.rotation.z = side * -0.22;
      mannequin.add(arm);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.58, 4, 10), bodyMat);
      leg.position.set(side * 0.14, 0.57, 0);
      mannequin.add(leg);
    }
    const outfit = new THREE.MeshStandardMaterial({ color: "#654a38", roughness: 0.88 });
    const jacket = new THREE.Mesh(new THREE.CapsuleGeometry(0.31, 0.55, 5, 14), outfit);
    jacket.scale.set(1.1, 1, 0.82);
    jacket.position.y = 1.52;
    mannequin.add(jacket);

    // Framed abstract campaign prints, in place of optional Shopify poster uploads.
    const posterColours = [
      ["#34463d", "#d6a16b", "#eee4d6"],
      ["#a55f43", "#dfd1bd", "#4b5c50"],
      ["#c6a47d", "#273a32", "#eee7dc"],
    ];
    posterColours.forEach((colours, index) => {
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 430;
      const context = canvas.getContext("2d");
      context.fillStyle = colours[2];
      context.fillRect(0, 0, 320, 430);
      context.fillStyle = colours[0];
      context.beginPath();
      context.arc(160, 158, 92, Math.PI, 0);
      context.lineTo(252, 400);
      context.lineTo(68, 400);
      context.fill();
      context.fillStyle = colours[1];
      context.beginPath();
      context.arc(index === 1 ? 105 : 215, 118, 43, 0, Math.PI * 2);
      context.fill();
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 1.14, 0.07),
        dark,
      );
      frame.position.set(-4.94, 2.3, 2.8 - index * 1.2);
      frame.rotation.y = Math.PI / 2;
      this.scene.add(frame);
      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(0.74, 1.04),
        new THREE.MeshBasicMaterial({ map: texture }),
      );
      art.position.set(-4.89, 2.3, 2.8 - index * 1.2);
      art.rotation.y = Math.PI / 2;
      this.scene.add(art);
    });

    this.materials = { brass, oak, dark, trim, wall, feature };
  }

  shelf(position, width, rotation = 0) {
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.055, 0.42),
      this.materials.oak,
    );
    shelf.position.set(...position);
    shelf.rotation.y = rotation;
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    this.scene.add(shelf);
    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.018, 0.035),
      this.materials.brass,
    );
    edge.position.set(position[0], position[1] - 0.02, position[2] + 0.18);
    edge.rotation.y = rotation;
    this.scene.add(edge);
  }

  makeLabel(item, position, rotation, width) {
    const tone = item.wall === "clothing" ? "light" : "dark";
    const texture = this.textTexture(item.title, item.price, tone);
    const labelHeight = width >= 1.2 ? 0.66 : 0.42;
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(width, labelHeight),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    label.position.set(...position);
    label.rotation.y = rotation;
    label.renderOrder = 2;
    this.scene.add(label);
  }

  buildDisplays() {
    const groups = {
      clothing: this.items.filter((item) => item.wall === "clothing"),
      caps: this.items.filter((item) => item.wall === "caps"),
      shoes: this.items.filter((item) => item.wall === "shoes"),
      bags: this.items.filter((item) => item.wall === "bags"),
      objects: this.items.filter((item) => item.wall === "objects"),
    };

    // Clothing rail on the feature wall.
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 8.5, 24),
      this.materials.brass,
    );
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, 2.62, -5.45);
    rail.castShadow = true;
    this.scene.add(rail);
    for (const x of [-4.1, 4.1]) {
      const support = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 1.25, 12),
        this.materials.brass,
      );
      support.position.set(x, 2.02, -5.48);
      this.scene.add(support);
    }

    // Pegboard and shelving fixtures.
    const pegboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 2.55, 4.9),
      new THREE.MeshStandardMaterial({ color: "#bc9d75", roughness: 0.68 }),
    );
    pegboard.position.set(-4.86, 2.0, -0.65);
    this.scene.add(pegboard);

    for (let index = 0; index < 3; index += 1) {
      this.shelf([4.78, 0.82 + index * 1.08, -0.3], 4.6);
    }
    for (let index = 0; index < 2; index += 1) {
      this.shelf([-0.9 + index * 1.9, 0.85 + index * 0.6, 5.72], 1.7, Math.PI);
    }

    groups.clothing.forEach((item, index) => {
      const count = groups.clothing.length;
      const x = count <= 1 ? 0 : -3.65 + (index * 7.3) / (count - 1);
      // Each room cut-out already contains the garment's wooden hanger and hook.
      // Use the full hanger-to-hem image at a readable scale. The hook's curved
      // lower section meets the brass rail at y=2.62; no second hanger is added.
      const garmentHeight = 1.95;
      const garmentTop = 2.86;
      const garmentCentre = garmentTop - garmentHeight / 2;
      this.addProductPiece(item, [x, garmentCentre, -5.33], [0, 0, 0], 1.5, garmentHeight, "hanging");
    });

    groups.caps.forEach((item, index) => {
      const columns = 3;
      const row = Math.floor(index / columns);
      const col = index % columns;
      const z = -2.05 + col * 1.42;
      const y = 2.7 - row * 0.9;
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.28, 12), this.materials.brass);
      peg.rotation.z = Math.PI / 2;
      peg.position.set(-4.65, y - 0.22, z);
      this.scene.add(peg);
      this.addProductPiece(item, [-4.45, y, z], [0, Math.PI / 2, 0], 0.72, 0.62, "cap");
    });

    groups.shoes.forEach((item, index) => {
      const row = index % 3;
      const column = Math.floor(index / 3);
      const z = -2.65 + column * 1.72;
      const y = 1.0 + row * 1.08;
      this.shelf([4.7, y - 0.23, z], 0.95, Math.PI / 2);
      this.addProductPiece(item, [4.56, y + 0.18, z], [0, -Math.PI / 2, 0], 0.82, 0.5, "shoe");
    });

    groups.bags.forEach((item, index) => {
      const row = Math.floor(index / 3);
      const col = index % 3;
      const x = -2.95 + col * 2.95;
      const y = 1.45 + (1 - row) * 1.24;
      this.addProductPiece(item, [x, y, 5.52], [0, Math.PI, 0], 0.82, 0.92, "bag");
      this.makeLabel(item, [x, y - 0.61, 5.48], Math.PI, 0.92);
    });

    groups.objects.forEach((item, index) => {
      const col = index % 3;
      const row = Math.floor(index / 3);
      const x = 2.25 + col * 0.86;
      const y = 1.05 + (row % 2) * 1.1;
      const z = 4.95 - Math.floor(col / 2) * 0.4;
      this.addProductPiece(item, [x, y, z], [0, Math.PI, 0], 0.66, 0.82, "object");
    });
  }

  addProductPiece(item, position, rotation, width, height, shape) {
    const group = new THREE.Group();
    group.position.set(...position);
    group.rotation.set(...rotation);
    group.userData.slug = item.slug;
    group.userData.basePosition = group.position.clone();
    group.userData.shape = shape;
    this.scene.add(group);

    const material = new THREE.MeshBasicMaterial({
      color: "#ffffff",
      transparent: true,
      opacity: 1,
      alphaTest: 0.035,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.userData.slug = item.slug;
    group.add(mesh);

    // A plain translucent plane reads as a rectangular card behind transparent
    // product cut-outs. Keep a shadow mesh only as a holder for an alpha-shaped
    // shadow texture generated from the actual garment silhouette below.
    const shadowMaterial = new THREE.MeshBasicMaterial({
      color: "#ffffff",
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 1.16, height * 1.16),
      shadowMaterial,
    );
    shadow.position.set(0.025, -0.025, -0.025);
    shadow.visible = false;
    group.add(shadow);

    const textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin("anonymous");
    textureLoader.load(
      resolvedImage(item.image),
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        const imageWidth = texture.image.width;
        const imageHeight = texture.image.height;
        // Shopera Vitrine cut-outs already have a real transparent alpha channel.
        // Keep it intact instead of running the studio-background key over the garment.
        const displayTexture = item.isCutout ? null : this.makeProductDisplayTexture(texture.image);
        material.map = displayTexture || texture;
        if (displayTexture) texture.dispose();
        material.needsUpdate = true;

        if (item.isCutout) {
          // Build a soft drop shadow from the garment's alpha silhouette. This
          // follows the jacket and its hanger; it cannot create a rectangular card.
          const padX = Math.ceil(imageWidth * 0.08);
          const padY = Math.ceil(imageHeight * 0.08);
          const paddedWidth = imageWidth + padX * 2;
          const paddedHeight = imageHeight + padY * 2;
          const silhouette = document.createElement("canvas");
          silhouette.width = paddedWidth;
          silhouette.height = paddedHeight;
          const silhouetteContext = silhouette.getContext("2d");
          if (silhouetteContext) {
            silhouetteContext.drawImage(texture.image, padX, padY);
            silhouetteContext.globalCompositeOperation = "source-in";
            silhouetteContext.fillStyle = "#000000";
            silhouetteContext.fillRect(0, 0, paddedWidth, paddedHeight);

            const shadowCanvas = document.createElement("canvas");
            shadowCanvas.width = paddedWidth;
            shadowCanvas.height = paddedHeight;
            const shadowContext = shadowCanvas.getContext("2d");
            if (shadowContext) {
              shadowContext.shadowColor = "rgba(28, 18, 10, 0.34)";
              shadowContext.shadowBlur = Math.max(10, imageWidth * 0.026);
              shadowContext.shadowOffsetX = Math.max(3, imageWidth * 0.01);
              shadowContext.shadowOffsetY = Math.max(4, imageHeight * 0.012);
              shadowContext.drawImage(silhouette, 0, 0);
              const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
              shadowTexture.colorSpace = THREE.SRGBColorSpace;
              shadowTexture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
              shadow.material.map = shadowTexture;
              shadow.material.needsUpdate = true;
              shadow.visible = true;
            }
          }
        }

        const ratio = imageWidth / Math.max(1, imageHeight);
        const nextWidth = clamp(height * ratio, 0.34, shape === "hanging" ? 1.62 : 1.0);
        mesh.scale.x = nextWidth / width;
        shadow.scale.x = nextWidth / width;
        this.kick();
      },
      undefined,
      () => {
        // Keep the store usable if an individual product image cannot be fetched.
        material.color.set("#c5b29c");
        this.kick();
      },
    );

    if (shape !== "bag" && shape !== "object") {
      const labelWidth = Math.max(0.7, width * (shape === "hanging" ? 1.18 : 1.12));
      const labelHeight = labelWidth >= 1.2 ? 0.66 : 0.42;
      const labelGap = 0.07;
      const labelY = position[1] - height / 2 - labelHeight / 2 - labelGap;
      this.makeLabel(item, [position[0], labelY, position[2] + 0.015], rotation[1], labelWidth);
    }

    const record = { item, group, mesh, material, shadow, base: group.position.clone(), baseTint: new THREE.Color("#ffffff"), scale: 1, lift: 0, opacity: 1 };
    this.meshBySlug.set(item.slug, record);
    this.productMeshes.push(mesh);
  }

  bind() {
    this.onSection = (event) => {
      const section = event.detail?.section;
      if (section) this.goTo(section);
    };
    this.onFocus = (event) => {
      const slug = event.detail?.slug;
      if (slug) this.focusProduct(slug);
    };
    this.onClose = () => this.closeProduct();
    this.onVariant = (event) => {
      const { slug } = event.detail || {};
      const record = this.meshBySlug.get(slug);
      if (!record) return;
      // These room images are photographs, not monochrome 3D materials.
      // Tinting a value such as "Black & Orange" blackened the entire cut-out.
      // Preserve the source artwork until a true variant-specific room image exists.
      record.material.color.set("#ffffff");
      this.kick();
    };
    this.onAdd = (event) => this.flyToCart(event.detail?.slug);

    this.root.addEventListener("shopera-vitrine:section", this.onSection);
    this.root.addEventListener("shopera-vitrine:focus", this.onFocus);
    this.root.addEventListener("shopera-vitrine:close", this.onClose);
    this.root.addEventListener("shopera-vitrine:variant", this.onVariant);
    this.root.addEventListener("shopera-vitrine:add", this.onAdd);

    this.pointerDown = (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      this.drag = {
        x: event.clientX,
        y: event.clientY,
        moved: 0,
        startYaw: this.orbitYaw,
        startPitch: this.orbitPitch,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        captured: false,
      };
      // Mouse drags capture immediately. Touch is left to the browser until
      // the gesture is clearly horizontal, so vertical swipes can scroll.
      if (event.pointerType === "mouse") {
        this.canvas.setPointerCapture?.(event.pointerId);
        this.drag.captured = true;
      }
      this.kick();
    };
    this.pointerMove = (event) => {
      if (!this.drag) {
        if (event.pointerType === "mouse") this.updateHover(event);
        return;
      }
      const dx = event.clientX - this.drag.x;
      const dy = event.clientY - this.drag.y;
      this.drag.moved = Math.max(this.drag.moved, Math.hypot(dx, dy));

      if (this.drag.pointerType !== "mouse") {
        // Let a predominantly vertical gesture scroll the document. Horizontal
        // swipes stay in the canvas and rotate the showroom.
        if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx) * 1.12) {
          this.drag = null;
          return;
        }
        if (!this.drag.captured && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.12) {
          this.canvas.setPointerCapture?.(this.drag.pointerId);
          this.drag.captured = true;
        }
      }

      if (!this.drag) return;
      this.orbitYaw = this.drag.startYaw - (dx / Math.max(1, this.root.clientWidth)) * 1.85;
      this.orbitPitch = clamp(this.drag.startPitch + (dy / Math.max(1, this.root.clientHeight)) * 0.48, -0.22, 0.34);
      this.kick();
    };
    this.pointerUp = (event) => {
      if (!this.drag) return;
      const moved = this.drag.moved;
      this.drag = null;
      if (event.type !== "pointercancel" && moved < 8) {
        const item = this.pick(event);
        if (item) emit(this.root, "shopera-vitrine:select", { slug: item.slug });
      }
      this.kick();
    };
    this.keyDown = (event) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const candidates = [...this.meshBySlug.values()].filter((record) =>
          record.group.visible && (this.viewName === "store" || record.item.wall === this.viewName),
        );
        if (!candidates.length) return;
        event.preventDefault();
        const currentSlug = this.selectedSlug || this.hoveredSlug;
        const currentIndex = candidates.findIndex((record) => record.item.slug === currentSlug);
        const direction = event.key === "ArrowRight" ? 1 : -1;
        const nextIndex = currentIndex < 0
          ? (direction > 0 ? 0 : candidates.length - 1)
          : (currentIndex + direction + candidates.length) % candidates.length;
        const next = candidates[nextIndex];
        this.hoveredSlug = next.item.slug;
        this.focusProduct(next.item.slug);
      } else if (event.key === "Enter" || event.key === " ") {
        const firstVisible = [...this.meshBySlug.values()].find((record) => record.group.visible);
        const item = this.bySlug.get(this.selectedSlug || this.hoveredSlug) || firstVisible?.item;
        if (item) {
          event.preventDefault();
          this.canvas.blur();
          emit(this.root, "shopera-vitrine:select", { slug: item.slug });
        }
      } else if (event.key === "Escape" && this.selectedSlug) {
        event.preventDefault();
        this.closeProduct();
      }
    };
    this.canvas.addEventListener("keydown", this.keyDown);
    this.canvas.addEventListener("pointerdown", this.pointerDown);
    window.addEventListener("pointermove", this.pointerMove);
    window.addEventListener("pointerup", this.pointerUp);
    window.addEventListener("pointercancel", this.pointerUp);

    this.resizeObserver = new ResizeObserver(() => {
      this.resize();
      this.kick();
    });
    this.resizeObserver.observe(this.root);
  }

  getView(name) {
    const views = {
      store: { position: [0, 3.05, 13.15], look: [0, 1.68, 0.15] },
      clothing: { position: [0, 2.18, 7.2], look: [0, 1.75, -5.3] },
      caps: { position: [-2.2, 2.05, -0.35], look: [-4.65, 1.85, -0.5] },
      shoes: { position: [2.25, 2.03, -0.15], look: [4.62, 1.62, -0.3] },
      bags: { position: [0, 2.18, 2.15], look: [0, 1.7, 5.5] },
      objects: { position: [2.15, 1.95, 2.7], look: [4.3, 1.55, 4.9] },
    };
    return views[name] || views.store;
  }

  goTo(name) {
    this.selectedSlug = null;
    this.hoveredSlug = null;
    this.viewName = name;
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    const view = this.getView(name);
    this.desiredPosition.set(...view.position);
    this.desiredLook.set(...view.look);
    this.meshBySlug.forEach((record, slug) => {
      record.group.visible = name === "store" || record.item.wall === name;
      record.material.opacity = 1;
      record.material.transparent = true;
      if (record.material.color) record.material.color.set("#ffffff");
      if (slug === this.hoveredSlug) record.scale = 1;
    });
    this.kick();
  }

  focusProduct(slug) {
    const record = this.meshBySlug.get(slug);
    if (!record) return;
    this.selectedSlug = slug;
    this.viewName = record.item.wall;
    this.meshBySlug.forEach((itemRecord, itemSlug) => {
      itemRecord.group.visible = true;
      itemRecord.material.opacity = itemSlug === slug ? 1 : 0.12;
    });

    const position = record.group.position;
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(record.group.quaternion);
    const smallScreen = window.matchMedia("(max-width: 760px)").matches;
    const focusDistance = smallScreen ? 3.55 : 2.95;

    // Move in close enough to inspect the garment, while leaving a little
    // breathing room above it. On phones, aim slightly below the garment so
    // the selected piece remains visible above the product bottom sheet.
    this.desiredLook.copy(position);
    this.desiredLook.y = Math.max(0.85, position.y - (smallScreen ? 0.38 : 0.06));
    this.desiredPosition.copy(position).addScaledVector(normal, focusDistance);
    this.desiredPosition.y = position.y + (smallScreen ? 0.58 : 0.34);
    if (record.item.wall === "caps") this.desiredPosition.x += 0.8;
    if (record.item.wall === "shoes") this.desiredPosition.x -= 0.8;
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.kick();
  }

  closeProduct() {
    this.selectedSlug = null;
    this.focusTint = null;
    this.goTo(this.viewName || "store");
  }

  pick(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const visibleMeshes = this.productMeshes.filter((mesh) => mesh.parent?.visible);
    const hit = this.raycaster.intersectObjects(visibleMeshes, false)[0];
    const slug = hit?.object?.userData?.slug;
    return slug ? this.bySlug.get(slug) : null;
  }

  updateHover(event) {
    const item = this.pick(event);
    const slug = item?.slug || null;
    if (slug !== this.hoveredSlug) {
      this.hoveredSlug = slug;
      this.canvas.style.cursor = slug ? "pointer" : "grab";
      this.kick();
    }
  }

  flyToCart(slug) {
    if (prefersReducedMotion()) return;
    const record = this.meshBySlug.get(slug);
    if (!record) return;
    const rect = this.canvas.getBoundingClientRect();
    const projected = record.group.position.clone().project(this.camera);
    const startX = rect.left + ((projected.x + 1) / 2) * rect.width;
    const startY = rect.top + ((1 - projected.y) / 2) * rect.height;
    const cartIcon = document.querySelector(".storefront-cart-trigger");
    const target = cartIcon?.getBoundingClientRect() || { left: innerWidth - 56, top: 16, width: 36, height: 36 };
    const image = document.createElement("img");
    image.src = resolvedImage(record.item.image);
    image.alt = "";
    image.className = "shopera-vitrine-fly";
    image.style.width = "76px";
    image.style.height = "100px";
    document.body.appendChild(image);
    const destinationX = target.left + target.width / 2;
    const destinationY = target.top + target.height / 2;
    const curveX = (startX + destinationX) / 2;
    const curveY = Math.min(startY, destinationY) - 105;
    const frames = [];
    for (let index = 0; index <= 22; index += 1) {
      const progress = index / 22;
      const inverse = 1 - progress;
      const x = inverse * inverse * startX + 2 * inverse * progress * curveX + progress * progress * destinationX;
      const y = inverse * inverse * startY + 2 * inverse * progress * curveY + progress * progress * destinationY;
      frames.push({
        transform: `translate3d(${x - 38}px,${y - 50}px,0) scale(${1 - progress * 0.82})`,
        opacity: progress > 0.86 ? 1 - ((progress - 0.86) / 0.14) * 0.75 : 1,
        offset: progress,
      });
    }
    image.animate(frames, { duration: 720, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }).finished
      .then(() => image.remove(), () => image.remove());
  }

  resize() {
    const width = Math.max(1, this.root.clientWidth);
    const height = Math.max(1, this.root.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = width < 760 ? 59 : 49;
    this.camera.updateProjectionMatrix();
  }

  kick() {
    if (this.destroyed || !this.visible || this.frameId) return;
    this.frameId = requestAnimationFrame((time) => this.frame(time));
  }

  stop() {
    if (this.frameId) cancelAnimationFrame(this.frameId);
    this.frameId = 0;
    this.lastFrame = 0;
  }

  frame(time) {
    this.frameId = 0;
    if (this.destroyed || !this.visible) return;
    const delta = Math.min(0.04, this.lastFrame ? (time - this.lastFrame) / 1000 : 0.016);
    this.lastFrame = time;
    const calm = prefersReducedMotion();
    const view = this.selectedSlug
      ? null
      : this.getView(this.viewName);
    if (view) {
      const baseLook = new THREE.Vector3(...view.look);
      const basePosition = new THREE.Vector3(...view.position);
      const direction = basePosition.sub(baseLook);
      const radius = direction.length();
      direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.orbitYaw);
      direction.y = clamp(direction.y + this.orbitPitch * radius, 0.35, 4.8);
      direction.setLength(radius);
      this.desiredLook.copy(baseLook);
      this.desiredPosition.copy(baseLook).add(direction);
    }

    const cameraEase = calm ? 1 : easing(this.drag ? 13 : 3.5, delta);
    this.camera.position.lerp(this.desiredPosition, cameraEase);
    this.lookAt.lerp(this.desiredLook, cameraEase);
    this.camera.lookAt(this.lookAt);

    let moving = this.camera.position.distanceTo(this.desiredPosition) > 0.004
      || this.lookAt.distanceTo(this.desiredLook) > 0.004;
    this.meshBySlug.forEach((record, slug) => {
      const isFocus = slug === this.selectedSlug;
      const isHover = !this.selectedSlug && slug === this.hoveredSlug;
      const targetScale = isFocus ? 1.16 : isHover ? 1.08 : 1;
      const targetLift = isFocus ? 0.16 : isHover ? 0.08 : 0;
      const ease = calm ? 1 : easing(8, delta);
      record.scale += (targetScale - record.scale) * ease;
      record.lift += (targetLift - record.lift) * ease;
      record.group.scale.setScalar(record.scale);
      record.group.position.y = record.base.y + record.lift;
      if (Math.abs(targetScale - record.scale) > 0.004 || Math.abs(targetLift - record.lift) > 0.004) moving = true;
    });

    this.renderer.render(this.scene, this.camera);
    if (moving || this.drag) this.kick();
    else this.lastFrame = 0;
  }

  destroy() {
    this.destroyed = true;
    this.stop();
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
    this.root.removeEventListener("shopera-vitrine:section", this.onSection);
    this.root.removeEventListener("shopera-vitrine:focus", this.onFocus);
    this.root.removeEventListener("shopera-vitrine:close", this.onClose);
    this.root.removeEventListener("shopera-vitrine:variant", this.onVariant);
    this.root.removeEventListener("shopera-vitrine:add", this.onAdd);
    this.canvas.removeEventListener("keydown", this.keyDown);
    this.canvas.removeEventListener("pointerdown", this.pointerDown);
    window.removeEventListener("pointermove", this.pointerMove);
    window.removeEventListener("pointerup", this.pointerUp);
    window.removeEventListener("pointercancel", this.pointerUp);
    this.scene.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => {
          if (material.map) material.map.dispose();
          material.dispose();
        });
      }
    });
    this.renderer.dispose();
    delete this.root.dataset.vitrineInitialized;
  }
}

const instances = new WeakMap();

function initRooms() {
  document.querySelectorAll("[data-shopera-vitrine-room]").forEach((root) => {
    if (instances.has(root) || root.dataset.vitrineInitialized === "true") return;
    try {
      const instance = new ShoperaVitrineRoom(root);
      instances.set(root, instance);
    } catch (error) {
      console.warn("Shopera virtual store: using the product grid fallback.", error);
      emit(root, "shopera-vitrine:error", { message: "3D could not be started" });
    }
  });
}

window.addEventListener("shopera-vitrine:mount", initRooms);
window.addEventListener("shopera-vitrine:unmount", (event) => {
  const root = event.detail?.root;
  if (!root) return;
  const instance = instances.get(root);
  if (instance) {
    instance.destroy();
    instances.delete(root);
  }
});
initRooms();

