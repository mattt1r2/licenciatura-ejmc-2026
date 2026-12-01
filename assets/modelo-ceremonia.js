import * as T from "./three/three.module.min.js";

const vec = (x, y, z) => new T.Vector3(x, y, z);
const pi = Math.PI;
const smooth = (a, b, n) => {
  const t = Math.max(0, Math.min(1, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function material(color, roughness = 0.7, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}

function mesh(parent, geometry, surface, x = 0, y = 0, z = 0) {
  const object = new T.Mesh(geometry, surface);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function group(parent, x = 0, y = 0, z = 0) {
  const object = new T.Group();
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function outline(points) {
  const result = new T.Shape();
  points.forEach(([x, y], i) => (i ? result.lineTo(x, y) : result.moveTo(x, y)));
  result.closePath();
  return result;
}

function rounded(w, h, r) {
  const x = -w / 2,
    y = -h / 2,
    shape = new T.Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function cord(parent, points, radius, surface, segments = 22, sides = 6) {
  const curve = new T.CatmullRomCurve3(points.map((p) => vec(...p)));
  return mesh(parent, new T.TubeGeometry(curve, segments, radius, sides, false), surface);
}

function canvasMap(width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"), width, height);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function environment() {
  const map = canvasMap(512, 256, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#f5e2c9");
    sky.addColorStop(0.38, "#a8979b");
    sky.addColorStop(0.55, "#67535d");
    sky.addColorStop(0.78, "#463843");
    sky.addColorStop(1, "#50434a");
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff1d7";
    c.fillRect(48, 28, 70, 100);
    c.fillStyle = "#fae2c1";
    c.fillRect(330, 65, 105, 33);
  });
  map.mapping = T.EquirectangularReflectionMapping;
  return map;
}

function weave() {
  const map = canvasMap(64, 64, (c, w, h) => {
    c.fillStyle = "#c9c7c8";
    c.fillRect(0, 0, w, h);
    c.lineWidth = 1;
    for (let k = -64; k < 128; k += 4) {
      c.strokeStyle = "#8a878b";
      c.beginPath();
      c.moveTo(k, 0);
      c.lineTo(k + 64, 64);
      c.stroke();
      c.strokeStyle = "#e2dfe0";
      c.beginPath();
      c.moveTo(k + 1, 0);
      c.lineTo(k + 65, 64);
      c.stroke();
    }
    for (let k = 0; k < 64; k += 4) {
      c.fillStyle = "rgba(52,45,52,.18)";
      c.fillRect(0, k, 64, 1);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(12, 12);
  return map;
}

function paperStock() {
  const map = canvasMap(192, 192, (ctx, w, h) => {
    const pixels = ctx.createImageData(w, h);
    let seed = 2026;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      const tone = 224 + (seed >>> 26) * 0.49;
      pixels.data.set([tone, tone * 0.985, tone * 0.96, 255], i);
    }
    ctx.putImageData(pixels, 0, 0);
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

function silk(parent, points, widths, tilt, surface) {
  const curve = new T.CatmullRomCurve3(points.map((p) => vec(...p)));
  const positions = [],
    indices = [],
    count = 36;
  for (let i = 0; i <= count; i++) {
    const t = i / count,
      p = curve.getPoint(t),
      tangent = curve.getTangent(t).normalize();
    const side = vec(-tangent.y, tangent.x, 0).normalize().applyAxisAngle(tangent, tilt(t));
    const span = widths(t);
    const left = p.clone().addScaledVector(side, -span / 2);
    const right = p.clone().addScaledVector(side, span / 2);
    positions.push(...left.toArray(), ...right.toArray());
    if (i < count) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(parent, geometry, surface);
}

function letterpress(crest) {
  return canvasMap(768, 480, (c, w, h) => {
    c.fillStyle = "#fff7e5";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#aa854e";
    c.lineWidth = 2;
    c.strokeRect(22, 21, w - 44, h - 42);
    c.lineWidth = 0.9;
    c.strokeRect(29, 28, w - 58, h - 56);
    c.textAlign = "center";
    c.fillStyle = "#4f293b";
    c.drawImage(crest, w / 2 - 32, 48, 64, 66);
    c.font = "600 55px Georgia, serif";
    c.fillText("Licenciatura", w / 2, 180);
    c.font = "23px Georgia, serif";
    c.fillText("Generación 2026", w / 2, 222);
    c.strokeStyle = "#bc985e";
    c.beginPath();
    c.moveTo(255, 254);
    c.lineTo(513, 254);
    c.stroke();
  });
}

function makeSeal(parent, mats) {
  const seal = group(parent, 0, -0.15, 0.125);
  const shape = new T.Shape();
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * 2 * pi;
    const r =
      0.225 * (1 + 0.032 * Math.sin(5 * a + 0.6) + 0.023 * Math.cos(8 * a) + 0.012 * Math.sin(13 * a));
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.moveTo(r, 0);
  }
  shape.closePath();
  const token = mesh(
    seal,
    new T.ExtrudeGeometry(shape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.013,
      bevelThickness: 0.012
    }),
    mats.gold
  );
  token.castShadow = true;
  mesh(seal, new T.TorusGeometry(0.171, 0.009, 8, 52), mats.goldLight, 0, 0, 0.046);
  const stamp = canvasMap(200, 200, (c, w, h) => {
    c.fillStyle = "#825525";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "bold 90px Georgia";
    c.fillText("JM", w / 2, h / 2 + 5);
  });
  const surface = new T.MeshBasicMaterial({ map: stamp, transparent: true, depthWrite: false });
  mesh(seal, new T.PlaneGeometry(0.39, 0.39), surface, 0, 0, 0.046);
}

function makeEnvelope(parent, mats, crest, engraving) {
  const envelope = group(parent, -0.71, -0.19, -0.25);
  envelope.rotation.set(-0.1, -0.12, -0.115);
  const shell = new T.ExtrudeGeometry(rounded(3.12, 1.8, 0.042), {
    depth: 0.075,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.011,
    bevelSegments: 2,
    curveSegments: 4
  });
  mesh(envelope, shell, mats.edge, 0, 0, -0.08);
  const insert = group(envelope, 0, -0.04, 0.022);
  const cardSurface = material("#ffffff", 0.84);
  cardSurface.map = letterpress(crest);
  mesh(insert, new T.BoxGeometry(2.79, 1.6, 0.027), [
    mats.edge,
    mats.edge,
    mats.ivory,
    mats.ivory,
    cardSurface,
    mats.ivory
  ]);
  const layer = (pts, m, z) => mesh(envelope, new T.ShapeGeometry(outline(pts)), m, 0, 0, z);
  layer(
    [
      [-1.565, 0.9],
      [-1.565, -0.9],
      [0.2, -0.12]
    ],
    mats.side,
    0.073
  );
  layer(
    [
      [1.565, 0.9],
      [-0.2, -0.12],
      [1.565, -0.9]
    ],
    mats.sideRight,
    0.076
  );
  layer(
    [
      [-1.566, -0.9],
      [1.566, -0.9],
      [1.566, -0.87],
      [0.12, 0.075],
      [0, 0.112],
      [-0.12, 0.075],
      [-1.566, -0.87]
    ],
    mats.ivory,
    0.086
  );
  cord(
    envelope,
    [
      [-1.54, -0.86, 0.088],
      [-0.74, -0.39, 0.089],
      [-0.11, 0.079, 0.089]
    ],
    0.0055,
    mats.fold,
    9,
    4
  );
  cord(
    envelope,
    [
      [0.11, 0.079, 0.089],
      [0.8, -0.4, 0.089],
      [1.54, -0.86, 0.089]
    ],
    0.0055,
    mats.fold,
    9,
    4
  );
  const imprint = canvasMap(640, 180, (c, w, h) => {
    c.globalAlpha = 0.85;
    c.drawImage(engraving, 0, 9, 238, 151);
    c.fillStyle = "#76573b";
    c.textAlign = "right";
    c.font = "32px Georgia";
    c.fillText("Vaquería", w - 2, h - 17);
  });
  mesh(
    envelope,
    new T.PlaneGeometry(2.76, 0.51),
    new T.MeshBasicMaterial({ map: imprint, transparent: true, depthWrite: false }),
    0,
    -0.57,
    0.095
  );
  const flap = group(envelope, 0, 0.904, 0.1);
  const triangle = outline([
    [-1.55, 0],
    [1.55, 0],
    [0.05, -1.09],
    [0, -1.12],
    [-0.05, -1.09]
  ]);
  const flapGeom = new T.ShapeGeometry(triangle);
  mesh(flap, flapGeom, mats.flap);
  const liningMap = canvasMap(128, 128, (c, w, h) => {
    c.fillStyle = "#6c354b";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#b88e60";
    c.lineWidth = 1.2;
    for (let i = -128; i < 256; i += 24) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + 128, 128);
      c.stroke();
    }
  });
  liningMap.wrapS = liningMap.wrapT = T.RepeatWrapping;
  const lining = material("#f1dfcc");
  lining.map = liningMap;
  lining.side = T.BackSide;
  mesh(flap, flapGeom, lining, 0, 0, -0.008);
  makeSeal(envelope, mats);
  return { envelope, flap, insert };
}

function crownCloth() {
  const rings = [
    [-0.27, 0.44],
    [-0.22, 0.49],
    [-0.02, 0.56],
    [0.16, 0.62],
    [0.28, 0.64],
    [0.34, 0.59]
  ];
  const segments = 64,
    positions = [],
    uv = [],
    indices = [];
  for (let j = 0; j < rings.length; j++) {
    const [y, r] = rings[j];
    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * 2 * pi;
      const fold = (0.018 + 0.015 * Math.sin((j / (rings.length - 1)) * pi)) * Math.cos(9 * angle + 0.35 * j);
      positions.push(
        (r + fold) * Math.cos(angle),
        y + (1 - j / (rings.length - 1)) * 0.055 * Math.cos(2 * angle - 0.3),
        (r + fold) * 0.91 * Math.sin(angle)
      );
      uv.push(i / segments, j / (rings.length - 1));
      if (j < rings.length - 1 && i < segments) {
        const a = j * (segments + 1) + i;
        indices.push(a, a + segments + 1, a + 1, a + 1, a + segments + 1, a + segments + 2);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function fringeGeometry() {
  const pos = [],
    norm = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * 2 * pi,
      spread = 0.078 + (i % 3) * 0.008,
      end = -0.49 + (i % 5) * 0.012;
    const p = [
      vec(0.023 * Math.cos(a), 0, 0.023 * Math.sin(a)),
      vec(0.045 * Math.cos(a + 0.17), -0.13, 0.044 * Math.sin(a + 0.17)),
      vec(spread * Math.cos(a + 0.06), end * 0.72, spread * Math.sin(a + 0.06)),
      vec((spread + 0.01) * Math.cos(a), end, (spread + 0.01) * Math.sin(a))
    ];
    const g = new T.TubeGeometry(new T.CatmullRomCurve3(p), 8, 0.009, 5, false).toNonIndexed();
    pos.push(...g.attributes.position.array);
    norm.push(...g.attributes.normal.array);
    g.dispose();
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(norm, 3));
  return g;
}

function makeCap(parent, mats) {
  const cap = group(parent, 0.9, 0.98, 0.63);
  const body = mesh(cap, crownCloth(), mats.cloth);
  body.castShadow = true;
  const board = group(cap, 0, 0.35, 0);
  board.rotation.y = pi / 4;
  const g = new T.ExtrudeGeometry(rounded(1.71, 1.71, 0.032), {
    depth: 0.055,
    bevelEnabled: true,
    bevelSize: 0.013,
    bevelThickness: 0.014,
    bevelSegments: 2,
    curveSegments: 4
  });
  g.rotateX(-pi / 2);
  const top = mesh(board, g, mats.board);
  top.castShadow = true;
  const seam = rounded(1.62, 1.62, 0.035)
    .getPoints(8)
    .map((p) => vec(p.x, 0.071, -p.y));
  board.add(
    new T.LineLoop(
      new T.BufferGeometry().setFromPoints(seam),
      new T.LineBasicMaterial({ color: "#65505e", transparent: true, opacity: 0.65 })
    )
  );
  const button = mesh(cap, new T.SphereGeometry(0.077, 20, 10), mats.gold, 0, 0.449, 0);
  button.scale.set(1, 0.45, 1);
  cord(
    cap,
    [
      [0.005, 0.453, 0],
      [0.25, 0.466, 0.13],
      [0.57, 0.443, 0.16],
      [0.88, 0.425, 0.13],
      [1.11, 0.416, 0.035]
    ],
    0.017,
    mats.goldLight,
    24,
    8
  );
  const swing = group(cap, 1.095, 0.41, 0.05);
  cord(
    swing,
    [
      [0, 0, 0],
      [0.075, -0.055, 0.035],
      [0.101, -0.155, 0.055],
      [0.108, -0.32, 0.075]
    ],
    0.014,
    mats.goldLight,
    18,
    8
  );
  const strands = group(swing, 0.108, -0.36, 0.075);
  const knot = mesh(strands, new T.SphereGeometry(0.064, 16, 12), mats.gold);
  knot.scale.set(0.81, 1.15, 0.81);
  mesh(strands, new T.CylinderGeometry(0.071, 0.052, 0.107, 24), mats.goldLight, 0, -0.069, 0);
  mesh(strands, fringeGeometry(), mats.goldLight, 0, -0.109, 0);
  return { cap, swing };
}

function makeDiploma(parent, mats) {
  const roll = group(parent, 0.85, -0.93, 0.8);
  roll.rotation.set(-0.12, -0.42, 0.21);
  const points = [],
    indices = [],
    uv = [],
    segments = 106,
    width = 1.91,
    max = pi * 3.9;
  function point(t, side) {
    const a = t * max - 0.6,
      r = 0.112 + 0.104 * t;
    return [(side * width) / 2, r * Math.cos(a), r * Math.sin(a)];
  }
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    for (const side of [-1, 1]) {
      points.push(...point(t, side));
      uv.push((side + 1) / 2, t);
    }
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const parchment = mesh(roll, g, mats.scroll);
  parchment.castShadow = true;
  for (const side of [-1, 1]) {
    const edge = Array.from({ length: 63 }, (_, i) => point(i / 62, side));
    cord(roll, edge, 0.0045, mats.scrollEdge, 83, 4);
  }
  const ribbon = mesh(
    roll,
    new T.CylinderGeometry(0.222, 0.222, 0.245, 54, 1, true),
    mats.silk,
    -0.045,
    0,
    0
  );
  ribbon.rotation.z = pi / 2;
  for (const x of [-0.155, 0.064]) {
    const trim = mesh(roll, new T.TorusGeometry(0.222, 0.007, 5, 44), mats.goldLight, x, 0, 0);
    trim.rotation.y = pi / 2;
  }
  const bow = group(roll, -0.035, 0.052, 0.222);
  silk(
    bow,
    [
      [-0.01, 0.01, 0],
      [-0.23, 0.24, 0.034],
      [-0.47, 0.22, 0.057],
      [-0.38, 0.04, 0.07],
      [-0.03, 0.022, 0.05]
    ],
    (t) => 0.105 + 0.038 * Math.sin(t * pi),
    (t) => -0.8 + 1.5 * t,
    mats.silk
  );
  silk(
    bow,
    [
      [0.01, 0.01, 0],
      [0.18, 0.2, 0.018],
      [0.36, 0.22, 0.049],
      [0.35, 0.082, 0.074],
      [0.025, 0.022, 0.05]
    ],
    (t) => 0.1 + 0.04 * Math.sin(t * pi),
    (t) => 0.65 - 1.65 * t,
    mats.silk
  );
  silk(
    bow,
    [
      [-0.025, -0.012, 0.045],
      [-0.19, -0.16, 0.087],
      [-0.3, -0.22, 0.074],
      [-0.41, -0.29, 0.028]
    ],
    (t) => 0.105 + 0.052 * t,
    (t) => 0.2 + t * 0.45,
    mats.silk
  );
  silk(
    bow,
    [
      [0.018, -0.018, 0.05],
      [0.13, -0.17, 0.071],
      [0.15, -0.25, 0.08],
      [0.26, -0.3, 0.066]
    ],
    (t) => 0.09 + 0.047 * t,
    (t) => -0.1 - t * 0.4,
    mats.silk
  );
  const knot = mesh(bow, new T.SphereGeometry(0.095, 18, 12), mats.silk, 0, 0.022, 0.068);
  knot.scale.set(0.86, 0.69, 0.65);
  return roll;
}

const loadImage = async (url) => {
  const img = new Image();
  img.src = new URL(url, import.meta.url).href;
  await img.decode();
  return img;
};

export async function makeCeremony(canvas, context, preserve = false) {
  const [crest, engraving] = await Promise.all([loadImage("./escudo.webp"), loadImage("./libro-y-vid.webp")]);
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: preserve,
    powerPreference: "low-power"
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  scene.environment = environment();
  scene.environmentIntensity = 0.52;
  scene.add(new T.HemisphereLight(0xfff2db, 0x5e425a, 1.1));
  const key = new T.DirectionalLight(0xffeed7, 2.65);
  key.position.set(-2.3, 4.8, 5.0);
  scene.add(key);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  Object.assign(key.shadow.camera, { left: -3.3, right: 3.3, top: 3.3, bottom: -3.3, near: 0.1, far: 14 });
  key.shadow.normalBias = 0.014;
  key.shadow.bias = -0.00035;
  const fill = new T.DirectionalLight(0xe9d7f2, 1.0);
  fill.position.set(4, 1.2, 2);
  scene.add(fill);
  const rim = new T.DirectionalLight(0xffc984, 1.75);
  rim.position.set(1.8, 4.3, -2.8);
  scene.add(rim);
  const mats = {
    edge: material("#b39260"),
    ivory: material("#e7d1a8"),
    side: material("#d4b98b"),
    sideRight: material("#c9ab82"),
    flap: material("#f1dcaf"),
    fold: material("#b49365"),
    gold: material("#c7974e", 0.37, 0.68),
    goldLight: material("#ecbc69", 0.35, 0.59),
    board: material("#21212d", 0.68),
    cloth: material("#302737", 0.87),
    scroll: material("#f4e2c2", 0.84),
    scrollEdge: material("#a78559", 0.8),
    silk: material("#893354", 0.39, 0.22)
  };
  mats.cloth.side = mats.scroll.side = mats.silk.side = T.DoubleSide;
  const clothMap = weave();
  for (const surface of [mats.board, mats.cloth]) {
    surface.bumpMap = clothMap;
    surface.bumpScale = 0.013;
  }
  const stock = paperStock();
  for (const face of [mats.ivory, mats.side, mats.sideRight, mats.flap]) {
    face.map = stock;
    face.bumpMap = stock;
    face.bumpScale = 0.003;
  }
  const assembly = group(scene);
  const { envelope, flap, insert } = makeEnvelope(assembly, mats, crest, engraving);
  const { cap, swing } = makeCap(assembly, mats);
  const diploma = makeDiploma(assembly, mats);
  assembly.traverse((obj) => {
    if (obj.isMesh && !obj.material.transparent) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  const foils = [];
  for (let i = 0; i < 6; i++) {
    const foil = material(i % 2 ? "#e7ba73" : "#a96f49", 0.31, 0.5);
    foil.side = T.DoubleSide;
    foil.transparent = true;
    foil.depthWrite = false;
    const strip = silk(
      assembly,
      [
        [-0.013, -0.058, 0],
        [0.01, -0.008, 0.009],
        [-0.009, 0.047, 0.015]
      ],
      () => 0.03,
      (t) => t * 2,
      foil
    );
    foils.push(strip);
  }
  const shadow = canvasMap(128, 128, (c, w, h) => {
    const grad = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "rgba(23,11,20,.65)");
    grad.addColorStop(0.48, "rgba(23,11,20,.25)");
    grad.addColorStop(1, "rgba(23,11,20,0)");
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
  });
  const floor = mesh(
    scene,
    new T.PlaneGeometry(5.5, 2.5),
    new T.MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false }),
    0,
    -1.33,
    0
  );
  floor.rotation.x = -pi / 2;
  const camera = new T.OrthographicCamera(-3, 3, 2, -2, 0.1, 50);
  camera.position.set(1.12, 2.28, 9.5);
  camera.lookAt(-0.06, 0.15, 0);
  function size(width, height) {
    const ratio = width / height;
    const halfHeight = Math.max(1.9, 2.55 / ratio);
    camera.left = -halfHeight * ratio;
    camera.right = halfHeight * ratio;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  function draw(time, tiltX = 0, tiltY = 0) {
    const a = smooth(0.28, 1.5, time),
      lift = smooth(0.84, 2.15, time),
      capLift = smooth(0.75, 2.45, time);
    flap.rotation.x = -4.2 * a;
    insert.position.y = -0.085 + 1.045 * lift;
    insert.rotation.x = 0.12 * lift;
    insert.rotation.z = 0.052 * lift;
    envelope.rotation.z = -0.116 + 0.045 * a;
    cap.position.set(1.12 - 0.16 * capLift, 0.57 + 0.62 * capLift, 0.76 + 0.07 * capLift);
    cap.rotation.set(0.19 + 0.115 * capLift, -0.12 + 0.29 * capLift, -0.255 + 0.13 * capLift);
    const elapsed = Math.max(0, time - 0.7);
    const swingAngle = 0.48 * Math.sin(elapsed * 8.4) * Math.exp(-elapsed * 1.85);
    swing.rotation.z = -0.1 + swingAngle;
    diploma.rotation.z = 0.13 + 0.115 * smooth(0.33, 2.25, time);
    diploma.rotation.y = -0.55 + 0.1 * lift;
    foils.forEach((strip, i) => {
      const f = (time - 0.94 - 0.065 * i) / 1.7;
      strip.visible = f > 0 && f < 1;
      if (!strip.visible) return;
      const direction = i % 2 ? -1 : 1;
      strip.position.set(
        -0.43 + direction * (0.58 + 0.2 * i) * f,
        0.49 + (2.5 + 0.12 * i) * f - 2.8 * f * f,
        0.3 + 0.16 * (i % 3)
      );
      strip.rotation.set(3 * f + i, 5 * f - i, f * 5 * direction + i);
      strip.material.opacity = 0.9 * smooth(0, 0.18, f) * (1 - smooth(0.68, 1, f));
    });
    assembly.rotation.set(0.018 + tiltY * 0.045, -0.1 + 0.14 * smooth(0, 2.65, time) + tiltX * 0.085, -0.007);
    renderer.render(scene, camera);
  }
  function dispose() {
    const textures = new Set(),
      geometries = new Set(),
      materials = new Set();
    scene.traverse((obj) => {
      if (obj.geometry) geometries.add(obj.geometry);
      for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        if (!mat || materials.has(mat)) continue;
        materials.add(mat);
        for (const value of Object.values(mat)) if (value?.isTexture) textures.add(value);
      }
    });
    textures.add(scene.environment);
    for (const resource of [...geometries, ...materials, ...textures]) resource.dispose();
    renderer.dispose();
  }
  return { size, draw, dispose };
}
