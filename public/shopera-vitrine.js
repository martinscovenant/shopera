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
    // The enlarged boutique keeps the original fixture relationships while
    // giving the customer a full-width floor and a long, navigable aisle.
    this.roomScaleX = 1.65;
    this.roomScaleZ = 1.65;
    this.walkOffsetX = 0;
    this.walkOffsetZ = 0;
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
    this.renderer.toneMappingExposure = 1.28;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#272019");
    this.scene.fog = new THREE.Fog("#34291f", 15, 34);
    this.camera = new THREE.PerspectiveCamera(this.isSmall ? 59 : 56, 1, 0.1, 55);
    const initialView = this.getView("store");
    this.camera.position.set(...initialView.position);
    this.lookAt = new THREE.Vector3(...initialView.look);
    this.desiredLook = this.lookAt.clone();
    this.desiredPosition = this.camera.position.clone();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.productMeshes = [];

    this.buildRoom();
    this.buildLuxuryBoutique();
    this.buildDisplays();
    this.scene.scale.set(this.roomScaleX, 1, this.roomScaleZ);
    this.scene.fog = new THREE.Fog("#34291f", 25, 58);
    this.resize();
    this.bind();
    this.observer = new IntersectionObserver((entries) => {
      this.visible = Boolean(entries[0]?.isIntersecting);
      if (this.visible) this.kick();
      else this.stop();
    }, { rootMargin: "120px" });
    this.observer.observe(this.root);
    // Draw the actual room at its final initial camera position before the
    // React layer reveals the canvas as ready. This avoids flashing a blank
    // or stale frame while the first animation frame is scheduled.
    this.renderer.render(this.scene, this.camera);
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

  textTexture(title, subtitle, tone = "light", style = "standard") {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 360;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.textAlign = "center";
    context.textBaseline = "middle";

    const palettes = {
      light: { title: "#fff8ed", price: "#e5c997", rule: "#c49a5b", shadow: "rgba(0, 0, 0, 0.48)" },
      dark: { title: "#49372d", price: "#8c6848", rule: "#c2a477", shadow: "rgba(255, 255, 255, 0.2)" },
    };
    const palette = palettes[tone] || palettes.light;
    const titleSize = { clothing: 108, caps: 88, shoes: 90, bags: 96, objects: 86, objectsCompact: 58 }[style] || 88;
    const priceSize = { clothing: 78, caps: 62, shoes: 64, bags: 68, objects: 60, objectsCompact: 44 }[style] || 62;
    const titleFont = `600 ${titleSize}px Georgia`;
    const priceFont = `600 ${priceSize}px Arial`;

    const wrapTitle = (value, font, maxWidth) => {
      const words = String(value ?? "").trim().split(/\s+/).filter(Boolean);
      context.font = font;
      const lines = [];
      let line = "";
      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (line && context.measureText(candidate).width > maxWidth) {
          lines.push(line);
          line = word;
        } else {
          line = candidate;
        }
      }
      if (line) lines.push(line);
      if (lines.length > 2) {
        lines.length = 2;
        let last = lines[1];
        while (last.length > 5 && context.measureText(`${last}…`).width > maxWidth) {
          last = last.slice(0, -1).trimEnd();
        }
        lines[1] = `${last}…`;
      }
      return lines.length ? lines : [""];
    };

    const titleLines = wrapTitle(title, titleFont, 1100);
    context.font = titleFont;
    context.fillStyle = palette.title;
    context.shadowColor = palette.shadow;
    context.shadowBlur = 5;
    context.shadowOffsetY = 2;
    const titlePositions = titleLines.length > 1 ? [62, 142] : [105];
    titleLines.forEach((line, index) => {
      context.fillText(line, canvas.width / 2, titlePositions[index]);
    });

    context.shadowColor = "transparent";
    context.shadowBlur = 0;
    context.shadowOffsetY = 0;
    context.fillStyle = palette.rule;
    context.globalAlpha = 0.95;
    const ruleY = titleLines.length > 1 ? 202 : 174;
    context.fillRect(canvas.width / 2 - 52, ruleY, 104, 4);

    context.globalAlpha = 1;
    context.fillStyle = palette.price;
    context.font = priceFont;
    context.fillText(String(subtitle ?? "").trim().slice(0, 42), canvas.width / 2, 282);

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
    const wallTexture = this.makePlaster("#bba993", 19);
    const featureTexture = this.makePlaster("#30251e", 47);
    const floorTexture = this.makePlaster("#8a7560", 83);
    floorTexture.repeat.set(1.35, 2.1);
    const wall = new THREE.MeshStandardMaterial({ map: wallTexture, color: "#dfd0bc", roughness: 0.82 });
    const feature = new THREE.MeshStandardMaterial({ map: featureTexture, color: "#f1e5d5", roughness: 0.78 });
    const floor = new THREE.MeshStandardMaterial({ map: floorTexture, color: "#d2b99a", roughness: 0.24, metalness: 0.07 });
    const ceiling = new THREE.MeshStandardMaterial({ color: "#342820", roughness: 0.9 });
    const brass = new THREE.MeshStandardMaterial({ color: "#b8955d", metalness: 0.82, roughness: 0.27 });
    const oak = new THREE.MeshStandardMaterial({ color: "#a77e53", roughness: 0.68 });
    const dark = new THREE.MeshStandardMaterial({ color: "#28231e", roughness: 0.55 });
    const trim = new THREE.MeshStandardMaterial({ color: "#d4c5ae", roughness: 0.7 });

    this.box(10.2, 0.18, 12.2, floor, [0, -0.1, 0], false);
    this.plane(10, 4.2, feature, [0, 2.05, -6], [0, 0, 0]);
    // The front elevation is intentionally open: the customer camera sits
    // just inside the entry and must look straight into the boutique.
    this.plane(12, 4.2, wall, [-5, 2.05, 0], [0, Math.PI / 2, 0]);
    this.plane(12, 4.2, wall, [5, 2.05, 0], [0, -Math.PI / 2, 0]);
    // Leave a 5.6m x 8.1m opening for the glazed roof; opaque ceiling panels
    // frame the glass instead of sitting behind it and muting the skylight.
    this.plane(2.2, 12, ceiling, [-3.9, 4.2, 0], [Math.PI / 2, 0, 0]);
    this.plane(2.2, 12, ceiling, [3.9, 4.2, 0], [Math.PI / 2, 0, 0]);
    this.plane(5.6, 1.95, ceiling, [0, 4.2, -5.025], [Math.PI / 2, 0, 0]);
    this.plane(5.6, 1.95, ceiling, [0, 4.2, 5.025], [Math.PI / 2, 0, 0]);

    for (const x of [-4.4, -2.2, 0, 2.2, 4.4]) {
      this.box(0.035, 0.035, 10.6, brass, [x, 4.12, 0], false);
    }
    this.box(10, 0.09, 0.14, dark, [0, 0.045, -5.92], false);
    this.box(10, 0.09, 0.14, dark, [0, 0.045, 5.92], false);

    this.scene.add(new THREE.HemisphereLight("#fff8ed", "#806d58", 1.35));
    const key = new THREE.DirectionalLight("#fff4e4", 2.5);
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


    // Framed abstract campaign prints, in place of optional Shopify poster uploads.
    const posterColours = [
      ["#34463d", "#d6a16b", "#eee4d6"],
      ["#a55f43", "#dfd1bd", "#4b5c50"],
      ["#c6a47d", "#273a32", "#eee7dc"],
    ];
    const campaignArtMeshes = [];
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
      campaignArtMeshes.push(art);
    });

    // Botanical floor arrangements below provide the showroom greenery and flowers.

    // Botanical floor arrangements soften the room and frame the entrance.
    // Leaves and flowers are individual meshes so they read as 3D decor,
    // not flat stickers pasted onto the walls.
    const botanicalGreen = new THREE.MeshStandardMaterial({ color: "#53684c", roughness: 0.88 });
    const leafLight = new THREE.MeshStandardMaterial({ color: "#87936b", roughness: 0.9 });
    const petalIvory = new THREE.MeshStandardMaterial({ color: "#f1e6d4", roughness: 0.82 });
    const petalBlush = new THREE.MeshStandardMaterial({ color: "#c98d83", roughness: 0.84 });
    const flowerCentre = new THREE.MeshStandardMaterial({ color: "#c5a267", metalness: 0.28, roughness: 0.55 });
    const ceramic = new THREE.MeshStandardMaterial({ color: "#ded2c0", roughness: 0.38 });
    const addFlower = (parent, x, y, z, scale, petalMaterial) => {
      const flower = new THREE.Group();
      flower.position.set(x, y, z);
      flower.scale.setScalar(scale);
      for (let petal = 0; petal < 6; petal += 1) {
        const angle = (petal / 6) * Math.PI * 2;
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), petalMaterial);
        bloom.scale.set(0.72, 1.28, 0.42);
        bloom.position.set(Math.cos(angle) * 0.075, Math.sin(angle) * 0.075, 0);
        flower.add(bloom);
      }
      const centre = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), flowerCentre);
      flower.add(centre);
      parent.add(flower);
    };
    const addPlanter = (x, z, variant = 0) => {
      const plant = new THREE.Group();
      plant.position.set(x, 0, z);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.38, 24), ceramic);
      pot.position.y = 0.19;
      plant.add(pot);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.025, 8, 24), this.materials?.brass || brass);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.37;
      plant.add(rim);
      for (let stem = 0; stem < 5; stem += 1) {
        const angle = (stem / 5) * Math.PI * 2 + variant * 0.4;
        const height = 0.62 + (stem % 3) * 0.12;
        const top = new THREE.Vector3(Math.cos(angle) * 0.2, 0.38 + height, Math.sin(angle) * 0.2);
        const base = new THREE.Vector3(0, 0.35, 0);
        const stemCurve = new THREE.LineCurve3(base, top);
        plant.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 8, 0.012, 6, false), botanicalGreen));
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), stem % 2 ? leafLight : botanicalGreen);
        leaf.scale.set(0.55, 1.55, 0.42);
        leaf.position.set(Math.cos(angle) * 0.15, 0.55 + height * 0.42, Math.sin(angle) * 0.15);
        leaf.rotation.z = Math.cos(angle) * 0.55;
        leaf.rotation.x = Math.sin(angle) * 0.45;
        plant.add(leaf);
        addFlower(plant, top.x, top.y, top.z, 0.9, (stem + variant) % 2 ? petalBlush : petalIvory);
      }
      this.scene.add(plant);
    };
    addPlanter(-3.75, 4.45, 0);
    addPlanter(3.75, 4.45, 1);

    // Upgrade the wall art with botanical campaign illustrations.
    // Keep the existing framed-gallery placement and replace only its art.
    const botanicalArt = posterColours.map((colours, index) => {
      const canvas = document.createElement("canvas");
      canvas.width = 420;
      canvas.height = 560;
      const context = canvas.getContext("2d");
      context.fillStyle = colours[2];
      context.fillRect(0, 0, 420, 560);
      context.strokeStyle = colours[0];
      context.lineWidth = 7;
      context.beginPath();
      context.moveTo(210, 510);
      context.bezierCurveTo(190, 380, 260, 250, 205, 70);
      context.stroke();
      for (let leaf = 0; leaf < 7; leaf += 1) {
        const y = 430 - leaf * 54;
        const side = leaf % 2 ? -1 : 1;
        context.fillStyle = leaf % 2 ? colours[1] : colours[0];
        context.beginPath();
        context.ellipse(210 + side * (32 + leaf * 4), y, 27, 58, side * -0.62, 0, Math.PI * 2);
        context.fill();
      }
      const flowerX = index === 1 ? 245 : 165;
      context.fillStyle = colours[1];
      for (let petal = 0; petal < 8; petal += 1) {
        const angle = (petal / 8) * Math.PI * 2;
        context.beginPath();
        context.ellipse(flowerX + Math.cos(angle) * 28, 110 + Math.sin(angle) * 28, 17, 29, angle, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = colours[0];
      context.beginPath();
      context.arc(flowerX, 110, 13, 0, Math.PI * 2);
      context.fill();
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    });
    campaignArtMeshes.forEach((art, index) => {
      art.material.map = botanicalArt[index];
      art.material.needsUpdate = true;
    });

    this.materials = { brass, oak, dark, trim, wall, feature };
  }

  addBoutiqueArch(position, rotation, width, height, panelColour = "#33443a") {
    const group = new THREE.Group();
    group.position.set(...position);
    group.rotation.y = rotation;
    this.scene.add(group);

    const radius = width / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-radius, 0);
    shape.lineTo(-radius, height - radius);
    shape.absarc(0, height - radius, radius, Math.PI, 0, true);
    shape.lineTo(radius, 0);
    shape.closePath();

    const panel = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({
        color: panelColour,
        roughness: 0.84,
        side: THREE.DoubleSide,
      }),
    );
    panel.position.z = -0.095;
    group.add(panel);

    const points = [
      new THREE.Vector3(-radius, 0.05, 0.015),
      new THREE.Vector3(-radius, height - radius, 0.015),
    ];
    for (let index = 0; index <= 24; index += 1) {
      const angle = Math.PI - (Math.PI * index) / 24;
      points.push(new THREE.Vector3(
        Math.cos(angle) * radius,
        height - radius + Math.sin(angle) * radius,
        0.015,
      ));
    }
    points.push(new THREE.Vector3(radius, 0.05, 0.015));

    const frameCurve = new THREE.CatmullRomCurve3(points, false, "centripetal");
    const brassFrame = new THREE.Mesh(
      new THREE.TubeGeometry(frameCurve, 64, 0.038, 9, false),
      this.boutiqueBrass,
    );
    group.add(brassFrame);

    const innerRadius = radius - 0.105;
    const innerPoints = [
      new THREE.Vector3(-innerRadius, 0.13, 0.03),
      new THREE.Vector3(-innerRadius, height - radius + 0.06, 0.03),
    ];
    for (let index = 0; index <= 24; index += 1) {
      const angle = Math.PI - (Math.PI * index) / 24;
      innerPoints.push(new THREE.Vector3(
        Math.cos(angle) * innerRadius,
        height - radius + 0.06 + Math.sin(angle) * innerRadius,
        0.03,
      ));
    }
    innerPoints.push(new THREE.Vector3(innerRadius, 0.13, 0.03));
    const innerCurve = new THREE.CatmullRomCurve3(innerPoints, false, "centripetal");
    group.add(new THREE.Mesh(
      new THREE.TubeGeometry(innerCurve, 64, 0.012, 7, false),
      this.boutiqueGlow,
    ));

    const ledge = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.78, 0.065, 0.34),
      this.materials.oak,
    );
    ledge.position.set(0, 0.25, 0.045);
    ledge.castShadow = true;
    group.add(ledge);

    const light = new THREE.PointLight("#f6bd80", 0.42, 3.1, 2);
    light.position.set(0, height * 0.62, 0.36);
    group.add(light);

    return group;
  }

  addBoutiqueMannequin(position, style, outfitColour, lowerColour, accentColour) {
    const display = new THREE.Group();
    display.position.set(...position);
    display.scale.setScalar(0.92);
    this.scene.add(display);

    const porcelain = new THREE.MeshStandardMaterial({ color: "#e8ddce", roughness: 0.72 });
    const outfit = new THREE.MeshStandardMaterial({ color: outfitColour, roughness: 0.76 });
    const lower = new THREE.MeshStandardMaterial({ color: lowerColour, roughness: 0.84 });
    const shirt = new THREE.MeshStandardMaterial({ color: "#f0e5d4", roughness: 0.9 });
    const accent = new THREE.MeshStandardMaterial({ color: accentColour, metalness: 0.34, roughness: 0.42 });
    const shoe = new THREE.MeshStandardMaterial({ color: "#30251f", roughness: 0.48 });

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.32, 0.085, 32),
      this.materials.dark,
    );
    pedestal.position.y = 0.055;
    display.add(pedestal);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.26, 14),
      this.boutiqueBrass,
    );
    stem.position.y = 0.22;
    display.add(stem);

    for (const side of [-1, 1]) {
      const leg = style === "dress"
        ? new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.64, 4, 12), porcelain)
        : new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.078, 0.82, 18), lower);
      leg.position.set(side * 0.125, 0.67, 0);
      display.add(leg);

      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), shoe);
      foot.scale.set(1.35, 0.48, 1.85);
      foot.position.set(side * 0.13, 0.16, 0.055);
      display.add(foot);
    }

    if (style === "dress") {
      const dress = new THREE.Mesh(
        new THREE.LatheGeometry([
          new THREE.Vector2(0.14, 0),
          new THREE.Vector2(0.18, 0.14),
          new THREE.Vector2(0.34, 0.52),
          new THREE.Vector2(0.32, 0.72),
          new THREE.Vector2(0.23, 0.91),
          new THREE.Vector2(0.17, 1.13),
          new THREE.Vector2(0.145, 1.22),
        ], 40),
        outfit,
      );
      dress.position.y = 0.67;
      dress.castShadow = true;
      display.add(dress);

      const waist = new THREE.Mesh(
        new THREE.TorusGeometry(0.205, 0.022, 10, 36),
        accent,
      );
      waist.rotation.x = Math.PI / 2;
      waist.position.y = 1.31;
      display.add(waist);

      const neckline = new THREE.Mesh(
        new THREE.TorusGeometry(0.145, 0.022, 8, 28, Math.PI * 1.55),
        accent,
      );
      neckline.rotation.z = Math.PI;
      neckline.position.set(0, 1.86, 0.015);
      display.add(neckline);

      // Three gentle raised seams make the dress read as tailored fabric rather than a plain cone.
      for (const angle of [-0.65, 0, 0.65]) {
        const seam = new THREE.Mesh(
          new THREE.TorusGeometry(0.27, 0.009, 6, 36, 1.05),
          accent,
        );
        seam.rotation.set(Math.PI / 2, angle, 0);
        seam.position.set(0, 0.94, 0);
        display.add(seam);
      }
    } else {
      const trouserWaist = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.27, 0.28, 24),
        lower,
      );
      trouserWaist.position.y = 1.02;
      display.add(trouserWaist);

      const jacket = new THREE.Mesh(
        new THREE.LatheGeometry([
          new THREE.Vector2(0.18, 0),
          new THREE.Vector2(0.22, 0.1),
          new THREE.Vector2(0.235, 0.34),
          new THREE.Vector2(0.275, 0.61),
          new THREE.Vector2(0.23, 0.79),
          new THREE.Vector2(0.15, 0.91),
        ], 32),
        outfit,
      );
      jacket.position.y = 1.08;
      jacket.castShadow = true;
      display.add(jacket);

      const shirtFront = new THREE.Mesh(
        new THREE.PlaneGeometry(0.16, 0.66),
        new THREE.MeshBasicMaterial({ color: "#eee4d5", side: THREE.DoubleSide }),
      );
      shirtFront.position.set(0, 1.55, 0.244);
      display.add(shirtFront);

      const tie = new THREE.Mesh(
        new THREE.ConeGeometry(0.042, 0.38, 4),
        accent,
      );
      tie.position.set(0, 1.52, 0.267);
      tie.rotation.x = Math.PI;
      display.add(tie);

      for (const side of [-1, 1]) {
        const lapelShape = new THREE.Shape();
        lapelShape.moveTo(0, 0.34);
        lapelShape.lineTo(side * 0.15, 0.16);
        lapelShape.lineTo(side * 0.075, 0);
        lapelShape.lineTo(side * 0.015, 0.17);
        lapelShape.closePath();
        const lapel = new THREE.Mesh(
          new THREE.ShapeGeometry(lapelShape),
          accent,
        );
        lapel.position.set(side * 0.025, 1.66, 0.268);
        lapel.material.side = THREE.DoubleSide;
        display.add(lapel);

        const pocket = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.012, 0.016),
          shirt,
        );
        pocket.position.set(side * 0.15, 1.38, 0.24);
        display.add(pocket);
      }

      for (const y of [1.2, 1.38, 1.56, 1.74]) {
        const button = new THREE.Mesh(
          new THREE.SphereGeometry(0.018, 10, 8),
          this.boutiqueBrass,
        );
        button.position.set(0.055, y, 0.27);
        display.add(button);
      }
    }

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.085, 0.2, 16),
      porcelain,
    );
    neck.position.y = 2.04;
    display.add(neck);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 24, 18),
      porcelain,
    );
    head.scale.set(0.92, 1.12, 0.9);
    head.position.y = 2.22;
    display.add(head);

    for (const side of [-1, 1]) {
      const armMaterial = style === "dress" ? porcelain : outfit;
      const sleeve = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.075, 0.47, 4, 12),
        armMaterial,
      );
      sleeve.position.set(side * 0.31, 1.51, 0.005);
      sleeve.rotation.z = side * -0.24;
      display.add(sleeve);

      const hand = new THREE.Mesh(
        new THREE.SphereGeometry(0.064, 14, 10),
        porcelain,
      );
      hand.scale.set(0.82, 1.25, 0.62);
      hand.position.set(side * 0.405, 1.14, 0.025);
      display.add(hand);

      if (style !== "dress") {
        const cuff = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.075, 0.065, 14),
          shirt,
        );
        cuff.position.set(side * 0.395, 1.22, 0.015);
        cuff.rotation.z = side * -0.24;
        display.add(cuff);
      }
    }
  }

  buildLuxuryBoutique() {
    this.boutiqueBrass = new THREE.MeshStandardMaterial({
      color: "#c59a5f",
      metalness: 0.76,
      roughness: 0.26,
      emissive: "#68401f",
      emissiveIntensity: 0.2,
    });
    this.boutiqueGlow = new THREE.MeshStandardMaterial({
      color: "#f7c88f",
      emissive: "#b56c34",
      emissiveIntensity: 0.72,
      metalness: 0.12,
      roughness: 0.32,
    });

    // A glazed skylight replaces the impression of a low, unbroken ceiling.
    const skylight = new THREE.Mesh(
      new THREE.PlaneGeometry(5.48, 7.98),
      new THREE.MeshPhysicalMaterial({
        color: "#dce7e7",
        emissive: "#879da2",
        emissiveIntensity: 0.22,
        roughness: 0.12,
        metalness: 0.12,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    skylight.rotation.x = Math.PI / 2;
    skylight.position.set(0, 4.185, 0);
    this.scene.add(skylight);

    for (const x of [-2.86, 2.86]) {
      this.box(0.1, 0.1, 8.25, this.boutiqueBrass, [x, 4.08, 0], false);
    }
    for (const z of [-3.95, -2.0, 0, 2.0, 3.95]) {
      this.box(5.82, 0.075, 0.085, this.boutiqueBrass, [0, 4.08, z], false);
    }

    // Warm-lit arched niches transform the flat display walls into a boutique gallery.
    const rearPositions = [-3.68, -1.23, 1.23, 3.68];
    rearPositions.forEach((x, index) => {
      this.addBoutiqueArch([x, 0.34, -5.78], 0, 2.08, 3.35,
        index % 2 ? "#3c493d" : "#51443a");
    });

    const sidePositions = [-3.82, -1.27, 1.27, 3.82];
    sidePositions.forEach((z, index) => {
      this.addBoutiqueArch([-4.83, 0.32, z], Math.PI / 2, 2.12, 3.34,
        index % 2 ? "#514238" : "#4a5142");
      this.addBoutiqueArch([4.83, 0.32, z], -Math.PI / 2, 2.12, 3.34,
        index % 2 ? "#454438" : "#514238");
    });

    // Architectural columns and warm ceiling spots add scale and depth to the room.
    for (const x of [-4.72, -2.5, 2.5, 4.72]) {
      const column = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 3.92, 0.16),
        new THREE.MeshStandardMaterial({ color: "#d1bea3", roughness: 0.82 }),
      );
      column.position.set(x, 2.08, -5.9);
      this.scene.add(column);
      const capital = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.12, 0.28),
        this.boutiqueBrass,
      );
      capital.position.set(x, 3.92, -5.86);
      this.scene.add(capital);
    }

    // Low merchandise islands keep the central aisle curated, not empty.
    const foldedFabrics = ["#d8c6ad", "#786052", "#3e5147", "#c5a67d"];
    for (const x of [-1.62, 1.62]) {
      this.box(1.52, 0.66, 1.06, this.materials.oak, [x, 0.39, -0.48]);
      this.box(1.62, 0.065, 1.16, this.boutiqueBrass, [x, 0.75, -0.48], false);
      this.box(1.56, 0.045, 1.1, this.materials.trim, [x, 0.8, -0.48], false);
      for (let stack = 0; stack < 3; stack += 1) {
        const fabric = new THREE.MeshStandardMaterial({
          color: foldedFabrics[(stack + (x > 0 ? 1 : 0)) % foldedFabrics.length],
          roughness: 0.95,
        });
        this.box(0.46, 0.105, 0.42, fabric, [x - 0.38 + stack * 0.37, 0.88, -0.48], false);
        this.box(0.4, 0.07, 0.38, fabric, [x - 0.38 + stack * 0.37, 0.965, -0.48], false);
      }
    }

    // Full-height styled mannequins wear distinct outfits and sit outside category sightlines.
    this.addBoutiqueMannequin([-1.72, 0, 1.55], "tailored", "#e6d6c0", "#302b29", "#bd9866");
    this.addBoutiqueMannequin([1.72, 0, 1.55], "dress", "#784c45", "#302b29", "#caa16c");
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

    // The brass lip follows the rotated shelf's front edge, so side-wall
    // shelves face into the room just like the rear-wall fixtures.
    const frontOffset = new THREE.Vector3(0, 0, 0.18)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), rotation);
    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.018, 0.035),
      this.materials.brass,
    );
    edge.position.set(
      position[0] + frontOffset.x,
      position[1] - 0.02,
      position[2] + frontOffset.z,
    );
    edge.rotation.y = rotation;
    this.scene.add(edge);
    return shelf;
  }

  makeLabel(item, parent, position, width, style = "standard") {
    const lightText = style === "clothing" || style === "shoes" || style === "bags";
    const texture = this.textTexture(item.title, item.price, lightText ? "light" : "dark", style);
    const labelHeights = { clothing: 0.66, caps: 0.44, shoes: 0.46, bags: 0.5, objects: 0.44, objectsCompact: 0.2 };
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(width, labelHeights[style] || 0.44),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        // Labels face into the room with their product. Rendering only the
        // front face prevents mirrored text when the camera reaches an edge.
        depthTest: true,
        side: THREE.FrontSide,
        toneMapped: false,
      }),
    );
    label.position.set(...position);
    label.renderOrder = 6;
    parent.add(label);
    return label;
  }

  buildDisplays() {
    const groups = {
      clothing: this.items.filter((item) => item.wall === "clothing"),
      caps: this.items.filter((item) => item.wall === "caps"),
      shoes: this.items.filter((item) => item.wall === "shoes"),
      bags: this.items.filter((item) => item.wall === "bags"),
      objects: this.items.filter((item) => item.wall === "objects"),
    };

    // Clothing remains the hero display on the deep-green feature wall.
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

    groups.clothing.forEach((item, index) => {
      const count = groups.clothing.length;
      const x = count <= 1 ? 0 : -3.65 + (index * 7.3) / (count - 1);
      const garmentHeight = 1.95;
      const garmentTop = 2.86;
      const garmentCentre = garmentTop - garmentHeight / 2;
      this.addProductPiece(item, [x, garmentCentre, -5.33], [0, 0, 0], 1.5, garmentHeight, "hanging");
    });

    // CAPS — a framed walnut pegboard with individual brass display pegs.
    const pegboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 2.55, 4.9),
      new THREE.MeshStandardMaterial({ color: "#bc9d75", roughness: 0.68 }),
    );
    pegboard.position.set(-4.86, 2.0, -0.65);
    this.scene.add(pegboard);
    for (const y of [0.73, 3.27]) {
      this.box(0.045, 0.045, 4.96, this.materials.brass, [-4.77, y, -0.65], false);
    }
    for (const z of [-3.13, 1.83]) {
      this.box(0.045, 2.58, 0.045, this.materials.brass, [-4.77, 2.0, z], false);
    }
    groups.caps.forEach((item, index) => {
      const columns = 3;
      const row = Math.floor(index / columns);
      const col = index % columns;
      const z = -2.05 + col * 1.42;
      const y = 2.7 - row * 0.9;
      const rosette = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.105, 0.035, 24),
        this.materials.brass,
      );
      rosette.rotation.z = Math.PI / 2;
      rosette.position.set(-4.77, y - 0.2, z);
      this.scene.add(rosette);
      const peg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 0.3, 12),
        this.materials.brass,
      );
      peg.rotation.z = Math.PI / 2;
      peg.position.set(-4.61, y - 0.2, z);
      this.scene.add(peg);
      this.addProductPiece(item, [-4.42, y + 0.02, z], [0, Math.PI / 2, 0], 0.76, 0.64, "cap");
    });

    // SHOES — a dedicated dark feature panel with separate floating brass-lip
    // shelves. Each shoe is clickable and focused independently.
    this.box(0.1, 3.45, 7.8, this.materials.feature, [4.91, 2.02, -0.15], false);
    for (const z of [-4.08, 3.78]) {
      this.box(0.055, 3.38, 0.055, this.materials.brass, [4.82, 2.02, z], false);
    }
    for (const y of [0.34, 3.7]) {
      this.box(0.055, 0.055, 7.86, this.materials.brass, [4.82, y, -0.15], false);
    }
    groups.shoes.forEach((item, index) => {
      const columns = 4;
      const col = index % columns;
      const row = Math.floor(index / columns);
      const z = -3.3 + col * 2.05;
      const y = 0.98 + row * 1.08;
      this.shelf([4.69, y - 0.31, z], 0.94, -Math.PI / 2);
      this.addProductPiece(item, [4.48, y + 0.04, z], [0, -Math.PI / 2, 0], 0.82, 0.52, "shoe");
    });

    // BAGS — move the gallery onto the unused front section of the LEFT
    // side wall. The positive-Z entrance remains completely open: never put
    // a full-width panel or shelf across the camera's line into the showroom.
    this.box(0.1, 3.45, 3.75, this.materials.feature, [-4.91, 2.05, 3.78], false);
    for (const z of [1.9, 5.66]) {
      this.box(0.055, 3.38, 0.055, this.materials.brass, [-4.82, 2.05, z], false);
    }
    for (const y of [0.33, 3.77]) {
      this.box(0.055, 0.055, 3.82, this.materials.brass, [-4.82, y, 3.78], false);
    }

    const bagColumns = 4;
    const bagRows = Math.min(3, Math.max(1, Math.ceil(groups.bags.length / bagColumns)));
    const bagTop = bagRows >= 3 ? 3.18 : bagRows === 2 ? 2.62 : 1.9;
    const bagStep = bagRows >= 3 ? 1.08 : 1.22;
    groups.bags.forEach((item, index) => {
      const col = index % bagColumns;
      const row = Math.floor(index / bagColumns);
      // Four compact positions across the side-wall bay; three rows fit
      // above the floor without overlapping the labels or the cap display.
      if (row >= bagRows) return;
      const z = 2.17 + col * 1.05;
      const y = bagTop - row * bagStep;
      this.shelf([-4.69, y - 0.61, z], 0.96, Math.PI / 2);
      this.addProductPiece(item, [-4.42, y, z], [0, Math.PI / 2, 0], 0.74, bagRows >= 3 ? 0.72 : 0.82, "bag");
    });

    // OBJECTS & BEAUTY — a lighter, intimate side-wall cabinet at the front
    // end of the right wall. Individual plinth shelves keep small products
    // separated and easy to select rather than grouping them into one plane.
    this.box(0.1, 3.2, 2.95, this.materials.trim, [4.9, 1.98, 4.43], false);
    for (const z of [2.94, 5.92]) {
      this.box(0.055, 3.12, 0.055, this.materials.brass, [4.81, 1.98, z], false);
    }
    this.box(0.055, 0.055, 2.98, this.materials.brass, [4.81, 0.4, 4.43], false);
    this.box(0.055, 0.055, 2.98, this.materials.brass, [4.81, 3.56, 4.43], false);
    // Twenty small accessories share this cabinet. Five compact tiers with
    // four positions per tier keep every eyewear and jewellery listing inside
    // the cabinet instead of allowing later rows to climb above the room.
    const objectColumns = 4;
    const objectRowCount = Math.ceil(groups.objects.length / objectColumns);
    const objectTop = 3.24;
    const objectRowStep = 0.59;
    for (let row = 0; row < objectRowCount; row += 1) {
      const rowY = objectTop - row * objectRowStep;
      // Each tier gets one continuous oak shelf with a brass front lip.
      const shelfY = rowY - 0.425;
      this.shelf([4.68, shelfY, 4.43], 2.72, -Math.PI / 2);

      groups.objects
        .slice(row * objectColumns, (row + 1) * objectColumns)
        .forEach((item, columnIndex) => {
          const z = 3.35 + columnIndex * 0.72;
          this.addProductPiece(
            item,
            [4.47, rowY, z],
            [0, -Math.PI / 2, 0],
            0.46,
            0.32,
            "small-object",
          );
        });
    }
  }

  trimCutoutImage(source, paddingRatio = 0.045) {
    try {
      const width = source.width;
      const height = source.height;
      const scan = document.createElement("canvas");
      scan.width = width;
      scan.height = height;
      const scanContext = scan.getContext("2d", { willReadFrequently: true });
      if (!scanContext) return source;
      scanContext.drawImage(source, 0, 0);
      const frame = scanContext.getImageData(0, 0, width, height);
      const pixels = frame.data;
      let minX = width;
      let minY = height;
      let maxX = -1;
      let maxY = -1;

      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const alpha = pixels[(y * width + x) * 4 + 3];
          if (alpha <= 12) continue;
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
      }
      if (maxX < minX || maxY < minY) return source;

      const pad = Math.max(3, Math.round(Math.max(maxX - minX + 1, maxY - minY + 1) * paddingRatio));
      const cropX = Math.max(0, minX - pad);
      const cropY = Math.max(0, minY - pad);
      const cropRight = Math.min(width, maxX + pad + 1);
      const cropBottom = Math.min(height, maxY + pad + 1);
      const trimmed = document.createElement("canvas");
      trimmed.width = cropRight - cropX;
      trimmed.height = cropBottom - cropY;
      const context = trimmed.getContext("2d", { willReadFrequently: true });
      if (!context) return source;
      context.drawImage(source, cropX, cropY, trimmed.width, trimmed.height, 0, 0, trimmed.width, trimmed.height);

      // Remove only very faint matte pixels; retain semi-transparent fabric edges.
      const trimmedFrame = context.getImageData(0, 0, trimmed.width, trimmed.height);
      const alpha = trimmedFrame.data;
      for (let index = 3; index < alpha.length; index += 4) {
        if (alpha[index] < 9) alpha[index] = 0;
        else if (alpha[index] < 28) alpha[index] = Math.round(alpha[index] * 0.72);
      }
      context.putImageData(trimmedFrame, 0, 0);
      return trimmed;
    } catch {
      // If canvas access is restricted, preserve the original product image.
      return source;
    }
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
      alphaTest: 0.075,
      side: THREE.DoubleSide,
      depthWrite: false,
      // Product photography must retain catalogue colours; the room itself
      // can use ACES tone mapping, but merchandise imagery must bypass it.
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.userData.slug = item.slug;
    // Preserve the original clothing rail depth; offset only the new fixtures.
    mesh.position.z = shape === "hanging" ? 0 : 0.035;
    mesh.rotation.z = shape === "shoe" ? -0.065 : shape === "bag" ? 0.025 : 0;
    group.add(mesh);

    // Physical boutique fixtures sit behind the transparent product silhouette.
    // They are separate meshes, so the original catalogue photo never becomes a
    // rectangular backing card in the showroom.
    const category = String(item.category || "").toLowerCase();
    const velvet = new THREE.MeshStandardMaterial({ color: "#51463d", roughness: 0.94 });
    const acrylic = new THREE.MeshStandardMaterial({
      color: "#d8d0c2",
      roughness: 0.22,
      metalness: 0.08,
      transparent: true,
      opacity: 0.48,
    });
    if (shape === "shoe") {
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(0.78, width * 0.94), 0.055, 0.31),
        this.materials.oak,
      );
      plinth.position.set(0, -height / 2 - 0.12, -0.045);
      plinth.castShadow = true;
      group.add(plinth);
      const frontLip = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(0.78, width * 0.94), 0.014, 0.022),
        this.materials.brass,
      );
      frontLip.position.set(0, -height / 2 - 0.105, 0.115);
      group.add(frontLip);
    } else if (shape === "bag") {
      const bagPlinth = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(0.7, width * 0.9), 0.045, 0.24),
        velvet,
      );
      bagPlinth.position.set(0, -height / 2 - 0.07, -0.05);
      bagPlinth.castShadow = true;
      group.add(bagPlinth);
      const brassEdge = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(0.7, width * 0.9), 0.012, 0.025),
        this.materials.brass,
      );
      brassEdge.position.set(0, -height / 2 - 0.047, 0.085);
      group.add(brassEdge);
    } else if (shape === "small-object") {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.045, 0.22),
        velvet,
      );
      base.position.set(0, -height / 2 - 0.035, -0.035);
      base.castShadow = true;
      group.add(base);
      if (/eyewear|glasses|sunglasses|optical/.test(category)) {
        const riser = new THREE.Mesh(
          new THREE.BoxGeometry(0.045, 0.15, 0.045),
          acrylic,
        );
        riser.position.set(0, -0.015, -0.075);
        group.add(riser);
        const bridge = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.018, 0.035),
          this.materials.brass,
        );
        bridge.position.set(0, 0.055, -0.06);
        group.add(bridge);
      } else {
        const pedestal = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.09, 0.11, 20),
          this.materials.brass,
        );
        pedestal.position.set(0, -height / 2 + 0.02, -0.075);
        group.add(pedestal);
        const cushion = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 18, 12),
          velvet,
        );
        cushion.scale.set(1, 0.45, 0.8);
        cushion.position.set(0, -height / 2 + 0.085, -0.075);
        group.add(cushion);
      }
    }

    // Draw exactly one hanger: jacket cut-outs that already contain a wooden
    // hanger use their own artwork; the Ember cut-out receives this room hanger.
    if (shape === "hanging" && !item.hasHanger) {
      const hangerWood = new THREE.MeshStandardMaterial({ color: "#b88b5b", roughness: 0.48 });
      const hangerWidth = Math.min(width * 0.54, 0.88);
      const hangerTop = height * 0.43;
      const hangerShoulder = height * 0.24;
      const hangerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, hangerTop, -0.055),
        new THREE.Vector3(-hangerWidth * 0.5, hangerShoulder, -0.055),
        new THREE.Vector3(-hangerWidth * 0.43, hangerShoulder - 0.045, -0.055),
        new THREE.Vector3(0, hangerTop, -0.055),
        new THREE.Vector3(hangerWidth * 0.43, hangerShoulder - 0.045, -0.055),
        new THREE.Vector3(hangerWidth * 0.5, hangerShoulder, -0.055),
        new THREE.Vector3(0, hangerTop, -0.055),
      ]);
      group.add(new THREE.Mesh(
        new THREE.TubeGeometry(hangerCurve, 48, 0.022, 8, false),
        hangerWood,
      ));
      const hookCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, hangerTop, -0.055),
        new THREE.Vector3(0, hangerTop + 0.11, -0.055),
        new THREE.Vector3(0.045, hangerTop + 0.16, -0.055),
        new THREE.Vector3(0.09, hangerTop + 0.12, -0.055),
      ]);
      group.add(new THREE.Mesh(
        new THREE.TubeGeometry(hookCurve, 20, 0.012, 8, false),
        this.materials.brass,
      ));
    }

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
        // Trim transparent canvas padding so every product gets a consistent visual footprint.
        // The source alpha is retained; this does not attempt to synthesize missing product pixels.
        const displaySource = item.isCutout ? this.trimCutoutImage(texture.image) : texture.image;
        const imageWidth = displaySource.width;
        const imageHeight = displaySource.height;
        const displayTexture = item.isCutout
          ? new THREE.CanvasTexture(displaySource)
          : this.makeProductDisplayTexture(displaySource);
        if (displayTexture) {
          // CanvasTexture defaults to NoColorSpace. Restore the source
          // photograph's sRGB profile so RGB values are not interpreted as linear.
          displayTexture.colorSpace = THREE.SRGBColorSpace;
          displayTexture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
          displayTexture.needsUpdate = true;
        }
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
            silhouetteContext.drawImage(displaySource, padX, padY);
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
        const widthLimits = {
          hanging: 1.62,
          cap: 0.84,
          shoe: 0.98,
          bag: 0.94,
          object: 0.58,
          "small-object": 0.58,
        };
        const maxDisplayWidth = widthLimits[shape] || 1.0;
        const maxDisplayHeight = shape === "hanging" ? height : height;
        // Fit the complete source silhouette inside its fixture bounds.
        // Scale both axes together: never crop or stretch a shoe, bag or jacket.
        const displayWidth = Math.min(maxDisplayWidth, maxDisplayHeight * ratio);
        const displayHeight = displayWidth / ratio;
        mesh.scale.set(displayWidth / width, displayHeight / height, 1);
        shadow.scale.set(displayWidth / width, displayHeight / height, 1);
        this.kick();
      },
      undefined,
      () => {
        // Keep the store usable if an individual product image cannot be fetched.
        material.color.set("#c5b29c");
        this.kick();
      },
    );

    // Product names and prices belong in the detail panel, not on showroom fixtures.
    const label = null;
    const record = { item, group, mesh, material, shadow, label, base: group.position.clone(), baseTint: new THREE.Color("#ffffff"), scale: 1, lift: 0, opacity: 1 };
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
      // The canvas owns the complete gesture (touch-action:none), so capture
      // touch and mouse immediately. This prevents iOS from cancelling a
      // horizontal swipe before the camera has moved.
      if (event.pointerType === "mouse" && event.button !== 0) return;
      this.drag = {
        x: event.clientX,
        y: event.clientY,
        moved: 0,
        startYaw: this.orbitYaw,
        startPitch: this.orbitPitch,
        startWalkOffsetX: this.walkOffsetX,
        startWalkOffsetZ: this.walkOffsetZ,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        captured: false,
      };
      // Capture the gesture immediately for both mouse and touch. The
      // canvas has touch-action:none, so horizontal swipes remain owned by
      // the showroom instead of being cancelled by browser page scrolling.
      this.canvas.setPointerCapture?.(event.pointerId);
      this.drag.captured = true;
      event.preventDefault();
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

      if (!this.drag) return;
      if (this.drag.pointerType !== "mouse") event.preventDefault();
      // Move the camera and its look target together so the customer travels
      // continuously from the left-hand displays through the centre to the
      // right-hand displays. A full-width swipe covers the complete aisle.
      const swipeDistance = (dx / Math.max(1, this.root.clientWidth)) * 15.2;
      if (this.viewName === "store" || this.viewName === "clothing") {
        this.walkOffsetX = clamp(this.drag.startWalkOffsetX - swipeDistance, -7.15, 7.15);
      } else {
        const limits = { caps: 2.7, shoes: 3.7, bags: 1.65, objects: 1.45 };
        const limit = limits[this.viewName] || 2.4;
        this.walkOffsetZ = clamp(this.drag.startWalkOffsetZ + swipeDistance, -limit, limit);
      }
      // Side-to-side gestures travel along the active display bay; they no
      // longer rotate the room like a flat carousel.
      this.orbitYaw = clamp(
        this.drag.startYaw - (dx / Math.max(1, this.root.clientWidth)) * 0.16,
        -0.18,
        0.18,
      );
      // Pitch is deliberately subtle: large vertical rotations expose the
      // ceiling/floor exterior and push product displays out of view.
      this.orbitPitch = clamp(
        this.drag.startPitch + (dy / Math.max(1, this.root.clientHeight)) * 0.42,
        -0.22,
        0.24,
      );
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
        if (this.viewName === "store" && !this.selectedSlug) {
          event.preventDefault();
          this.walkOffsetX = clamp(
            this.walkOffsetX + (event.key === "ArrowRight" ? 2.2 : -2.2),
            -6.2,
            6.2,
          );
          this.kick();
          return;
        }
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
        const visibleRecords = [...this.meshBySlug.values()].filter((record) => record.group.visible);
        const roomScale = new THREE.Vector3(this.roomScaleX, 1, this.roomScaleZ);
        const nearestRecord = visibleRecords.reduce((nearest, record) => {
          if (!nearest) return record;
          const candidatePosition = record.group.position.clone().multiply(roomScale);
          const nearestPosition = nearest.group.position.clone().multiply(roomScale);
          return candidatePosition.distanceToSquared(this.camera.position)
            < nearestPosition.distanceToSquared(this.camera.position) ? record : nearest;
        }, null);
        const item = this.bySlug.get(this.selectedSlug || this.hoveredSlug) || nearestRecord?.item;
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
    this.touchStart = (event) => {
      if (event.touches.length !== 1) {
        this.touchDrag = null;
        return;
      }
      const touch = event.touches[0];
      this.touchDrag = {
        x: touch.clientX,
        y: touch.clientY,
        startX: this.walkOffsetX,
        startZ: this.walkOffsetZ,
      };
    };
    this.touchMove = (event) => {
      if (!this.touchDrag || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dx = touch.clientX - this.touchDrag.x;
      const dy = touch.clientY - this.touchDrag.y;
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * 1.12) return;
      event.preventDefault();
      const swipeDistance = (dx / Math.max(1, this.root.clientWidth)) * 15.2;
      if (this.viewName === "store" || this.viewName === "clothing") {
        this.walkOffsetX = clamp(this.touchDrag.startX - swipeDistance, -7.15, 7.15);
      } else {
        const limits = { caps: 3.15, shoes: 4.1, bags: 2.15, objects: 2.0 };
        const limit = limits[this.viewName] || 2.8;
        this.walkOffsetZ = clamp(this.touchDrag.startZ + swipeDistance, -limit, limit);
      }
      this.kick();
    };
    this.touchEnd = () => { this.touchDrag = null; };
    this.canvas.addEventListener("touchstart", this.touchStart, { passive: true });
    this.canvas.addEventListener("touchmove", this.touchMove, { passive: false });
    this.canvas.addEventListener("touchend", this.touchEnd, { passive: true });
    this.canvas.addEventListener("touchcancel", this.touchEnd, { passive: true });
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
      store: { position: [0, 3.08, 9.15], look: [0, 1.55, -0.85] },
      clothing: { position: [0, 2.75, 0.35], look: [0, 1.86, -5.65] },
      caps: { position: [-3.0, 2.5, -0.15], look: [-7.35, 1.82, -1.05] },
      shoes: { position: [3.0, 2.48, -0.2], look: [7.35, 1.82, -0.25] },
      bags: { position: [-3.0, 2.5, 6.55], look: [-7.35, 1.82, 6.55] },
      objects: { position: [3.0, 2.62, 7.0], look: [7.35, 1.72, 7.15] },
    };
    return views[name] || views.store;
  }

  goTo(name) {
    this.selectedSlug = null;
    this.hoveredSlug = null;
    this.viewName = name;
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.walkOffsetX = 0;
    this.walkOffsetZ = 0;
    const view = this.getView(name);
    this.desiredPosition.set(...view.position);
    this.desiredLook.set(...view.look);
    this.meshBySlug.forEach((record, slug) => {
      record.group.visible = name === "store" || record.item.wall === name;
      record.material.opacity = 1;
      record.material.transparent = true;
      if (record.label) record.label.material.opacity = 1;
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
      itemRecord.group.visible = itemRecord.item.wall === record.item.wall;
      const opacity = itemSlug === slug ? 1 : 0.18;
      itemRecord.material.opacity = opacity;
      if (itemRecord.label) itemRecord.label.material.opacity = itemSlug === slug ? 1 : 0.24;
    });

    const roomScale = new THREE.Vector3(this.roomScaleX, 1, this.roomScaleZ);
    const position = record.group.position.clone().multiply(roomScale);
    const normal = new THREE.Vector3(0, 0, 1)
      .applyQuaternion(record.group.quaternion)
      .multiply(roomScale)
      .normalize();
    const smallScreen = window.matchMedia("(max-width: 760px)").matches;
    const focusDistances = { cap: 3.3, shoe: 3.25, bag: 3.45, object: 3.05, "small-object": 2.85, hanging: 2.95 };
    const focusDistance = smallScreen
      ? (focusDistances[record.group.userData.shape] || 3.45) + 0.35
      : (focusDistances[record.group.userData.shape] || 3.0);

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
    const projected = record.group.position.clone()
      .multiply(new THREE.Vector3(this.roomScaleX, 1, this.roomScaleZ))
      .project(this.camera);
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
    this.camera.fov = width < 760 ? 59 : 56;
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
      if (this.viewName === "store" || this.viewName === "clothing") {
        baseLook.x += this.walkOffsetX;
        basePosition.x += this.walkOffsetX;
      } else {
        baseLook.z += this.walkOffsetZ;
        basePosition.z += this.walkOffsetZ;
      }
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
      const shape = record.group.userData.shape;
      const focusScale = { cap: 1.16, shoe: 1.13, bag: 1.18, object: 1.16, "small-object": 1.34, hanging: 1.16 }[shape] || 1.15;
      const hoverScale = { cap: 1.1, shoe: 1.08, bag: 1.09, object: 1.1, "small-object": 1.1, hanging: 1.08 }[shape] || 1.08;
      const targetScale = isFocus ? focusScale : isHover ? hoverScale : 1;
      const targetLift = isFocus ? (shape === "shoe" ? 0.1 : 0.16) : isHover ? 0.07 : 0;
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
    this.canvas.removeEventListener("touchstart", this.touchStart);
    this.canvas.removeEventListener("touchmove", this.touchMove);
    this.canvas.removeEventListener("touchend", this.touchEnd);
    this.canvas.removeEventListener("touchcancel", this.touchEnd);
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

