"use strict";

// The new illustrations use pen strokes sampled onto a 192 x 60 character
// grid. Only the glints on the river and lanterns animate after the first draw.
function drawWoodcut(room) {
  const draft = document.createElement("canvas");
  draft.width = 960;
  draft.height = 480;
  const c = draft.getContext("2d"),
    out = sceneCharacters.getContext("2d");
  if (!c || !out) return false;
  let state = room.split("").reduce((a, x) => a * 31 + x.charCodeAt(0), 43) >>> 0;
  const rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const black = "#010405",
    amber = "#da7924",
    gold = "#ffe693",
    blue = "#1879aa",
    ice = "#72deee",
    green = "#469259",
    wood = "#7b3d1b",
    ash = "#7993aa";
  function box(x, y, w, h, col) {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  }
  function line(x, y, u, v, col, w = 5) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }
  function poly(col, ...pts) {
    c.fillStyle = col;
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    c.fill();
  }
  function oval(x, y, w, h, col) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  }
  function glow(x, y, r, col) {
    const light = c.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, col);
    light.addColorStop(1, col + "00");
    box(x - r, y - r, r * 2, r * 2, light);
  }
  function beam(x, y, X, Y, width = 20) {
    line(x, y, X, Y, black, width + 11);
    line(x, y, X, Y, wood, width);
    line(x - width * 0.3, y - 3, X - width * 0.3, Y - 3, amber, 5);
  }
  function lampAt(x, y) {
    glow(x, y, 92, "#d99428");
    box(x - 16, y - 24, 32, 50, black);
    box(x - 10, y - 17, 20, 33, gold);
    line(x, y - 18, x, y + 20, amber, 4);
    poly(amber, x - 24, y - 22, x, y - 41, x + 24, y - 22);
  }
  function pane(x, y, w, h) {
    glow(x + w / 2, y + h / 2, w * 1.35, amber);
    box(x - 6, y - 6, w + 12, h + 12, black);
    box(x, y, w, h, gold);
    for (let i = 0; i < 4; i++) line(x, y + i * 9, x + w, y + i * 9, amber, 3);
    line(x + w / 2, y, x + w / 2, y + h, wood, 6);
    line(x, y + h * 0.55, x + w, y + h * 0.55, wood, 6);
  }
  function pine(x, y, h) {
    line(x, y, x, y - h, black, 10);
    for (let j = 2; j < 26; j++) {
      const k = j / 26,
        v = y - h + k * h;
      for (const d of [-1, 1]) {
        const u = x + d * (0.15 + rand() * 0.16) * h * k;
        poly(black, x, v - h * 0.2, u, v, x, v + 6);
        line(x, v - h * 0.13, u, v, rand() < 0.45 ? green : "#195243", 4);
      }
    }
  }
  function house(x, y, s) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    box(-80, -94, 164, 97, "#321917");
    for (let i = 0; i < 9; i++) line(-80, -i * 10, 83, -i * 10, wood, 4);
    poly("#173348", -103, -83, -8, -171, 107, -83);
    for (let i = 0; i < 7; i++) line(-9 - i * 13, -164 + i * 12, -5 + i * 15, -164 + i * 12, blue, 4);
    beam(-108, -83, -8, -174, 10);
    beam(-8, -174, 110, -83, 10);
    for (const a of [-78, 78, 0]) beam(a, -93, a, 0, 10);
    pane(-53, -66, 33, 40);
    pane(22, -66, 33, 40);
    oval(0, -118, 11, 11, gold);
    c.restore();
  }
  function shelves(x, y, n, m) {
    box(x, y, n * 30 + 16, m * 66 + 12, black);
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < n * 2; i++) {
        const h = 25 + rand() * 29,
          X = x + 9 + i * 15,
          Y = y + (j + 1) * 66;
        box(X, Y - h, 11, h, [wood, blue, "#814037", green, "#ba903f"][Math.floor(rand() * 5)]);
        box(X, Y - h + 9, 10, 5, gold);
      }
      beam(x, y + (j + 1) * 66, x + n * 30 + 14, y + (j + 1) * 66, 10);
    }
    beam(x, y, x, y + m * 66);
    beam(x + n * 30 + 14, y, x + n * 30 + 14, y + m * 66);
  }
  function letterAt(x, y, w, seal) {
    c.save();
    c.translate(x, y);
    c.rotate(-0.13);
    box(0, 0, w, w * 0.53, "#c99048");
    box(4, 5, w - 8, w * 0.53 - 10, gold);
    if (seal) {
      line(0, 0, w / 2, w * 0.32, wood);
      line(w / 2, w * 0.32, w, 0, wood);
      oval(w / 2, w * 0.32, w * 0.07, w * 0.07, "#d83621");
    } else for (let i = 0; i < 6; i++) line(14, 17 + i * 12, w * (0.5 + 0.4 * rand()), 17 + i * 12, wood, 4);
    c.restore();
  }
  const outside = ["village", "quay", "boathouse", "graves", "island", "lockhouse"].includes(room);
  const moon = room === "quay" ? 283 : 650;
  box(0, 0, 960, 480, black);
  glow(moon, 90, 320, "#124565");
  for (let i = 0; i < 120; i++) box(rand() * 960, rand() * 200, rand() * 5 + 2, 5, i % 2 ? gold : ice);
  oval(moon, 90, 46, 46, gold);
  oval(moon + 15, 76, 41, 41, "#102b3a");
  for (let layer = 0; layer < 3; layer++) {
    for (let x = -10; x < 980; x += 6) {
      const y =
        164 + layer * 47 + 27 * Math.cos(x * 0.017 + layer * 6) + Math.sin(x * 0.05) * 14 + rand() * 14;
      box(x, y, 6, 160, ["#153955", "#122f34", "#061311"][layer]);
      box(x, y, 5, 6, layer ? green : blue);
    }
  }
  for (let i = 0; i < 26; i++) pine(rand() * 960, 304, rand() * 103 + 48);
  box(0, 300, 960, 180, "#081827");
  for (let i = 0; i < 940; i++) {
    const x = rand() * 960,
      y = 300 + rand() * 180;
    box(
      x,
      y,
      rand() * 46,
      4,
      Math.abs(x - moon) < (y - 290) * 0.32 ? (i % 2 ? amber : gold) : i % 8 ? blue : ice,
    );
  }
  if (outside) {
    if (room === "village") {
      for (let i = 0; i < 6; i++) house(65 + i * 165, 275 + 16 * Math.cos(i), 0.65 + rand() * 0.34);
      for (let i = 0; i < 170; i++)
        box(rand() * 960, 310 + rand() * 115, rand() * 21, 5, rand() < 0.4 ? amber : "#144e6c");
      poly(wood, 0, 480, 260, 480, 525, 296, 474, 296);
      for (let i = 0; i < 19; i++) line(477 - i * 25, 300 + i * 10, 519 - i * 14, 300 + i * 10, black, 5);
      beam(173, 99, 173, 448);
      beam(154, 110, 403, 110);
      line(224, 111, 224, 162, ash);
      line(374, 111, 374, 162, ash);
      box(201, 151, 208, 67, amber);
      box(208, 158, 194, 53, black);
      lampAt(150, 228);
    } else if (room === "graves") {
      poly("#102a20", 0, 282, 960, 327, 960, 480, 0, 480);
      for (let i = 0; i < 650; i++)
        box(rand() * 960, 320 + rand() * 160, 4, rand() * 15, i % 2 ? green : "#28573c");
      for (const [x, y, h] of [
        [24, 351, 103],
        [762, 355, 95],
        [885, 430, 147],
        [150, 394, 147],
        [423, 453, 219],
      ]) {
        const w = h * 0.35;
        oval(x, y - h, w, w, ash);
        box(x - w, y - h, w * 2, h, ash);
        box(x - w + 9, y - h, w * 2 - 15, h - 8, "#293333");
        for (let i = 0; i < 4; i++)
          line(x - w * 0.55, y - h + 25 + i * 23, x + w * 0.55, y - h + 25 + i * 23, ash, 4);
      }
      poly(ice, 337, 82, 424, 119, 526, 62, 457, 132, 478, 162, 425, 142, 378, 162, 391, 128);
      line(458, 129, 508, 155, "#ff4440", 12);
      line(508, 155, 489, 205, "#fa4541", 9);
    } else {
      if (room === "island" || room === "lockhouse") house(480, 316, 1.45);
      if (room === "lockhouse") {
        for (const x of [278, 674]) {
          beam(x, 42, x, 445, 36);
          oval(x, 132, 52, 52, amber);
          oval(x, 132, 33, 33, black);
          beam(x, 73, x, 194, 8);
        }
        beam(192, 63, 751, 63, 30);
      }
      if (room === "quay" || room === "boathouse") {
        house(445, 271, 0.7);
        poly(amber, 200, 317, 419, 344, 748, 293, 674, 375, 312, 401);
        poly(wood, 229, 337, 417, 354, 716, 318, 663, 366, 325, 389);
        for (let i = 0; i < 5; i++) line(300 + i * 7, 354 + i * 9, 687 - i * 5, 328 + i * 9, black);
        beam(388, 383, 560, 264, 12);
        lampAt(594, 313);
        if (room === "boathouse") {
          beam(90, 10, 90, 455, 39);
          beam(859, 10, 859, 467, 39);
          beam(0, 99, 492, -22, 38);
          beam(477, -22, 960, 112, 38);
          for (let i = 0; i < 40; i++) oval(80 + i * 20, 126 + 90 * Math.sin(i / 13), 8, 7, ash);
        }
      }
      for (let x = 0; x < 960; x += 84) {
        line(x, 475, x + 86, 426, wood, 64);
        line(x, 475, x + 86, 426, amber);
      }
      if (room === "island") {
        letterAt(228, 360, 194, true);
        letterAt(420, 368, 184, true);
        lampAt(713, 384);
      }
    }
    pine(8, 426, 350);
    pine(957, 443, 385);
  } else {
    for (const x of [0, 698]) {
      box(x, 0, 262, 480, "#180d0b");
      for (let i = 0; i < 29; i++) line(x, 16 * i, x + 262, i * 16, "#4f2619");
    }
    for (const x of [256, 706, 481]) beam(x, 0, x, 326, 21);
    beam(0, 304, 960, 304, 26);
    beam(0, 72, 960, 72, 22);
    for (let y = 328; y < 490; y += 15) line(0, y, 960, y, y % 2 ? wood : "#422012", 15);
    if (["archive", "stacks", "island", "press"].includes(room))
      for (const x of [8, 725]) shelves(x, 19, 7, 4);
    if (room === "archive" || room === "stacks") {
      if (room === "stacks") shelves(266, 17, 14, 4);
      for (let j = 0; j < 7; j++) box(163 - j * 4, 386 - j * 15, 220, 11, [ash, amber, wood][j % 3]);
      letterAt(367, 329, 246, room === "archive");
      lampAt(719, 318);
    } else if (room === "press") {
      for (const x of [326, 645]) beam(x, 144, x, 363, 31);
      beam(287, 158, 699, 158, 37);
      beam(292, 305, 698, 305, 37);
      for (let j = 0; j < 16; j++) line(457, 42 + j * 14, 519, 32 + j * 14, ash, 8);
      beam(365, 82, 613, 49, 12);
      letterAt(304, 367, 214, false);
      lampAt(730, 332);
    } else if (room === "loft") {
      for (const x of [188, 473, 765]) {
        beam(x, 0, x, 124, 12);
        glow(x, 187, 108, "#965535");
        oval(x, 184, 73, 77, amber);
        poly(amber, x - 73, 173, x + 73, 173, x + 100, 278, x - 100, 278);
        line(x - 60, 192, x - 70, 252, gold, 15);
        oval(x, 277, 102, 24, gold);
        oval(x, 281, 83, 16, black);
        oval(x, 304, 18, 22, amber);
      }
    } else if (room === "mirror") {
      oval(476, 270, 242, 202, amber);
      oval(476, 270, 231, 190, ice);
      oval(476, 270, 216, 177, "#102344");
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * i) / 6;
        line(
          476 + 176 * Math.cos(a),
          270 + 143 * Math.sin(a),
          476 + 187 * Math.cos(a),
          270 + 155 * Math.sin(a),
          gold,
          10,
        );
      }
      line(476, 270, 442, 139, gold, 10);
      line(476, 270, 581, 242, amber, 9);
      oval(476, 270, 14, 14, gold);
      for (let i = 0; i < 98; i++) box(303 + rand() * 296, 313 + rand() * 81, rand() * 70, 4, blue);
      lampAt(168, 306);
      lampAt(777, 335);
    } else if (room === "ward") {
      for (const x of [48, 532]) {
        box(x, 249, 376, 122, ash);
        oval(x + 87, 252, 83, 40, gold);
        box(x + 141, 239, 233, 123, "#256576");
        for (let j = 0; j < 12; j++) line(x + 151 + j * 19, 238, x + 135 + j * 19, 360, blue, 6);
        beam(x, 360, x + 377, 360);
        beam(x, 192, x, 433);
        beam(x + 377, 220, x + 377, 433);
      }
      lampAt(473, 294);
    } else if (room === "bakery") {
      oval(139, 206, 111, 159, wood);
      oval(139, 215, 89, 133, black);
      glow(136, 250, 109, amber);
      for (let j = 0; j < 11; j++) oval(65 + rand() * 142, 266, 10, rand() * 74, gold);
      for (let i = 0; i < 7; i++) {
        const x = 190 + i * 91,
          y = 382 + 15 * Math.sin(i);
        oval(x, y, 48, 33, amber);
        for (let j = 0; j < 3; j++) line(x + j * 19 - 19, y - 19, x + j * 19 - 32, y + 8, gold);
      }
      lampAt(775, 235);
    } else {
      lampAt(166, 229);
      oval(411, 328, 123, 91, black);
      oval(411, 294, 110, 39, ash);
      oval(411, 292, 97, 30, amber);
      glow(404, 286, 135, amber);
      for (let i = 0; i < 18; i++) oval(340 + rand() * 135, 290, 9, rand() * 20, gold);
      line(526, 286, 796, 117, wood, 56);
      line(526, 276, 796, 107, amber, 10);
      oval(793, 117, 32, 41, ice);
    }
  }
  const data = c.getImageData(0, 0, 960, 480).data;
  out.fillStyle = "#010403";
  out.fillRect(0, 0, 960, 480);
  out.font = "bold 9px monospace";
  out.textBaseline = "top";
  for (let y = 0; y < 480; y += 8)
    for (let x = 0; x < 960; x += 5) {
      const i = 4 * ((y + 4) * 960 + x + 2),
        r = data[i],
        g = data[i + 1],
        b = data[i + 2],
        max = Math.max(r, g, b);
      if (max < 18) continue;
      const symbols =
        b > r * 1.35 ? (y > 300 ? "~=:-" : "*:+/") : g > r ? "^vfr" : max > 182 ? "#@*+" : "|%#/=";
      const light = 0.8 + rand() * 0.65;
      out.fillStyle = "rgb(" + [r, g, b].map((v) => Math.round(v * light)).join(",") + ")";
      out.fillText(symbols[Math.floor(rand() * symbols.length)], x, y);
    }
  roomEffects[room] = {
    lamps: [],
    stars: outside
      ? [
          [0.44, 0.09],
          [0.23, 0.17],
        ]
      : [],
    water: outside && room !== "graves" ? [0.19, 0.82, 0.7, 0.05] : null,
  };
  return true;
}
