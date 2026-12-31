/* ===== Yuki Colours: colour in your own rangoli photo =====
   The photo is read and coloured on the visitor's device. It is never uploaded. */
{
  const $ = (id) => document.getElementById(id);
  const { toast, addMany, powder } = window.YUKI;
  const SIDE = 1000; // longest side of the working picture, in pixels
  const TILE = 300;  // size of the powder close-ups
  const UNDO = 15;

  const canvas = $("photoCanvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
  let W = 0, H = 0;
  let photo;          // original pixels (RGBA)
  let soft;           // slightly blurred pixels (RGB), used to find the parts
  let edge;           // how sharply the picture changes at each pixel
  let light;          // brightness of each pixel, so shadows show through the powder
  let layer;          // which painted part each pixel belongs to, 0 for none
  let parts = [null]; // part number -> { colour, light }
  let history = [];
  let lastFill = null; // lets the slider redo the latest fill
  let colour = COLOURS.findIndex((c) => c.slug === "magenta");
  let tool = "fill", original = false;

  /* ---------- Powder close-ups ---------- */
  const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const tiles = COLOURS.map((c) => {
    const [r, g, b] = rgbOf(c.hex), t = new Uint8ClampedArray(TILE * TILE * 4);
    for (let i = 0; i < t.length; i += 4) { t[i] = r; t[i + 1] = g; t[i + 2] = b; }
    return t; // plain shade, until the close-up has loaded
  });
  let tilesAsked = false;
  function loadTiles() {
    if (tilesAsked) return;
    tilesAsked = true;
    COLOURS.forEach((c, i) => {
      const img = new Image();
      img.onload = () => {
        const t = document.createElement("canvas");
        t.width = t.height = TILE;
        const x = t.getContext("2d");
        x.drawImage(img, 0, 0, TILE, TILE);
        try { tiles[i] = x.getImageData(0, 0, TILE, TILE).data; } catch { return; } // page opened straight from a folder
        if (parts.some((p) => p?.colour === i)) draw();
      };
      img.src = `images/texture/${c.slug}.jpg`;
    });
  }

  /* ---------- Reading the photo ---------- */
  function readPhoto(source, w, h) {
    const k = SIDE / Math.max(w, h);
    W = canvas.width = Math.max(1, Math.round(w * k));
    H = canvas.height = Math.max(1, Math.round(h * k));
    ctx.fillStyle = "#fff"; // behind see-through pictures
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, W, H);
    photo = ctx.getImageData(0, 0, W, H).data;

    const n = W * H;
    let a = new Float32Array(n * 3), b = new Float32Array(n * 3);
    light = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) a[i * 3 + c] = photo[i * 4 + c];
      light[i] = photo[i * 4] * 0.299 + photo[i * 4 + 1] * 0.587 + photo[i * 4 + 2] * 0.114;
    }
    const smooth = (across) => { // 1-2-1 blur along one direction
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const p = across ? (x ? i - 1 : i) : (y ? i - W : i);
        const q = across ? (x < W - 1 ? i + 1 : i) : (y < H - 1 ? i + W : i);
        for (let c = 0; c < 3; c++) b[i * 3 + c] = (a[p * 3 + c] + 2 * a[i * 3 + c] + a[q * 3 + c]) / 4;
      }
      [a, b] = [b, a];
    };
    for (const across of [true, false, true, false]) smooth(across);
    soft = a;

    edge = new Float32Array(n);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const l = x ? i - 1 : i, r = x < W - 1 ? i + 1 : i, u = y ? i - W : i, d = y < H - 1 ? i + W : i;
      let s = 0;
      for (let c = 0; c < 3; c++) s += (soft[r * 3 + c] - soft[l * 3 + c]) ** 2 + (soft[d * 3 + c] - soft[u * 3 + c]) ** 2;
      edge[i] = Math.sqrt(s);
    }

    layer = new Uint16Array(n);
    parts = [null]; history = []; lastFill = null; original = false;
    cursor = null;
    loadTiles();
    $("photoStart").hidden = true;
    $("photoWork").hidden = false;
    setTool("fill");
    draw();
    showState();
    $("photo").scrollIntoView();
  }

  function openFile(file) {
    if (!file) return;
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { readPhoto(img, img.naturalWidth, img.naturalHeight); URL.revokeObjectURL(url); };
    img.onerror = () => { URL.revokeObjectURL(url); toast("That file can't be opened here. Try a JPG or PNG photo."); };
    img.src = url;
  }

  /* ---------- Finding the part that was tapped ---------- */
  // Pixels joined to "start" through "ok" pixels. "steps" limits how far to go.
  function spread(starts, ok, steps = Infinity) {
    const seen = new Uint8Array(W * H);
    let now = starts;
    for (const i of now) seen[i] = 1;
    let area = now.length;
    while (now.length && steps-- > 0) {
      const next = [];
      for (const i of now) {
        const x = i % W;
        for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
          if (j < 0 || j >= seen.length || seen[j] || !ok[j]) continue;
          seen[j] = 1; next.push(j);
        }
      }
      area += next.length;
      now = next;
    }
    return { seen, area };
  }
  const listOf = (mask) => { const l = []; for (let i = 0; i < mask.length; i++) if (mask[i]) l.push(i); return l; };

  // "ok" with r pixels shaved off every side, so narrow gaps in a line close up.
  function shave(ok, r) {
    let from = ok;
    for (const [step, len, lines, jump] of [[1, W, H, W], [W, H, W, 1]]) {
      const to = new Uint8Array(ok.length);
      for (let l = 0; l < lines; l++) {
        let bad = 0;
        const at = (k) => (k < 0 || k >= len ? 0 : from[l * jump + k * step] ? 0 : 1); // the picture's border is not a line
        for (let k = 0; k < r; k++) bad += at(k);
        for (let k = 0; k < len; k++) {
          bad += at(k + r) - at(k - r - 1);
          to[l * jump + k * step] = bad ? 0 : 1;
        }
      }
      from = to;
    }
    return from;
  }

  function nearest(x, y, reach, ok) {
    let best = -1, far = Infinity;
    for (let v = Math.max(0, y - reach); v <= Math.min(H - 1, y + reach); v++)
      for (let u = Math.max(0, x - reach); u <= Math.min(W - 1, x + reach); u++) {
        const d = (u - x) ** 2 + (v - y) ** 2;
        if (d < far && ok(v * W + u)) { far = d; best = v * W + u; }
      }
    return best;
  }

  // Closes small holes in a mask, but never over a part that is already coloured.
  function fillSpecks(mask) {
    const n = W * H, checked = mask.slice();
    for (let i = 0; i < n; i++) {
      if (checked[i] || layer[i]) continue;
      const speck = [i];
      let open = false;
      checked[i] = 1;
      for (let k = 0; k < speck.length; k++) {
        const j = speck[k], u = j % W;
        for (const m of [u ? j - 1 : -1, u < W - 1 ? j + 1 : -1, j - W, j + W]) {
          if (m < 0 || m >= n) continue;
          if (layer[m]) open = true;
          else if (!checked[m]) { checked[m] = 1; speck.push(m); }
        }
      }
      if (!open && speck.length < 60) for (const j of speck) mask[j] = 1;
    }
  }

  // Mask of the area around x, y, or null if there is nothing to fill.
  function findPart(x, y, level) {
    // A speckled floor is busy everywhere, so what counts as a line depends on the area tapped.
    const window = [];
    for (let v = Math.max(0, y - 14); v <= Math.min(H - 1, y + 14); v++)
      for (let u = Math.max(0, x - 14); u <= Math.min(W - 1, x + 14); u++) window.push(v * W + u);
    const middle = (list) => list.sort((p, q) => p - q)[list.length >> 1];
    const busy = Math.min(35, middle(window.map((i) => edge[i])));
    const sharp = Math.max(5 + level * 4, busy * (1 + level * 0.5)), tol = 10 + level * 10 + busy * 0.8;
    const seed = nearest(x, y, 7, (i) => !layer[i] && edge[i] < sharp);
    if (seed < 0) return null;
    // Typical colour here, not just that of the one speck under the finger
    const far = (i, r, g, b) => Math.hypot(soft[i * 3] - r, soft[i * 3 + 1] - g, soft[i * 3 + 2] - b);
    const own = soft.subarray(seed * 3, seed * 3 + 3);
    const like = window.filter((i) => edge[i] < sharp && far(i, ...own) < tol);
    const [r, g, b] = like.length ? [0, 1, 2].map((c) => middle(like.map((i) => soft[i * 3 + c]))) : own;
    const n = W * H, ok = new Uint8Array(n), near = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (layer[i]) continue;
      ok[i] = far(i, r, g, b) < tol && edge[i] < sharp ? 1 : 0;
      near[i] = Math.hypot(photo[i * 4] - r, photo[i * 4 + 1] - g, photo[i * 4 + 2] - b) < tol ? 1 : 0;
    }
    fillSpecks(ok);
    let found = spread([seed], ok);

    // Much smaller once narrow gaps are closed? Then the colour was leaking out through one.
    const R = 4, tight = shave(ok, R);
    const start = nearest(seed % W, Math.floor(seed / W), R + 3, (i) => tight[i] && found.seen[i]);
    if (start >= 0) {
      const core = spread([start], tight);
      const whole = spread(listOf(core.seen), ok, R + 3);
      if (found.area > whole.area * 1.5 && found.area - whole.area > n * 0.01) found = whole;
    }
    if (found.area < 30) return null;

    // Out to the line itself, then over specks in the floor.
    const { seen } = spread(listOf(found.seen), near, 3);
    fillSpecks(seen);
    return seen;
  }

  /* ---------- Painting ---------- */
  const save = () => {
    history.push({ layer: layer.slice(), parts: parts.map((p) => p && { ...p }) });
    if (history.length > UNDO) history.shift();
  };
  const newPart = (level) => parts.push({ colour, light: level }) - 1;

  function fillAt(x, y) {
    const i = y * W + x;
    if (layer[i]) { // already coloured: change its colour
      if (parts[layer[i]].colour === colour) return;
      save();
      parts[layer[i]].colour = colour;
      lastFill = null;
    } else {
      const mask = findPart(x, y, Number($("photoReach").value));
      if (!mask) return toast("Tap inside a part, away from the lines, or use the brush");
      save();
      paintMask(mask);
      lastFill = { x, y, colour };
    }
    draw();
    showState();
  }
  function paintMask(mask) {
    let sum = 0, n = 0;
    for (let i = 0; i < mask.length; i++) if (mask[i]) { sum += light[i]; n++; }
    const id = newPart(sum / n);
    for (let i = 0; i < mask.length; i++) if (mask[i]) layer[i] = id;
  }

  let stroke = null;
  function dab(x0, y0, x1, y1) {
    const r = Number($("photoSize").value), steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r / 3)));
    for (let s = 0; s <= steps; s++) {
      const cx = x0 + ((x1 - x0) * s) / steps, cy = y0 + ((y1 - y0) * s) / steps;
      for (let y = Math.max(0, Math.ceil(cy - r)); y <= Math.min(H - 1, cy + r); y++)
        for (let x = Math.max(0, Math.ceil(cx - r)); x <= Math.min(W - 1, cx + r); x++)
          if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) layer[y * W + x] = stroke.id;
    }
    draw(Math.min(x0, x1) - r - 2, Math.min(y0, y1) - r - 2, Math.max(x0, x1) + r + 2, Math.max(y0, y1) + r + 2);
  }

  // Redraws the picture, or only the box that changed.
  function draw(x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1) {
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(W - 1, Math.ceil(x1)); y1 = Math.min(H - 1, Math.ceil(y1));
    if (x1 < x0 || y1 < y0) return;
    const w = x1 - x0 + 1, out = ctx.createImageData(w, y1 - y0 + 1), o = out.data;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W + x, k = ((y - y0) * w + x - x0) * 4;
      o[k] = photo[i * 4]; o[k + 1] = photo[i * 4 + 1]; o[k + 2] = photo[i * 4 + 2]; o[k + 3] = 255;
      if (!layer[i] || original) continue;
      const p = parts[layer[i]], tile = tiles[p.colour], t = ((y % TILE) * TILE + (x % TILE)) * 4;
      const shade = Math.min(1.15, Math.max(0.5, 1 + (light[i] - p.light) / 220));
      // Softer where the colour meets the photo
      const bare = (x && !layer[i - 1]) + (x < W - 1 && !layer[i + 1]) + (y && !layer[i - W]) + (y < H - 1 && !layer[i + W]);
      const a = 1 - (bare ? 1 : 0) * (0.1 + bare * 0.15);
      for (let c = 0; c < 3; c++) o[k + c] = o[k + c] * (1 - a) + Math.min(255, tile[t + c] * shade) * a;
    }
    ctx.putImageData(out, x0, y0);
    if (cursor && document.activeElement === canvas) {
      ctx.lineWidth = 6; ctx.strokeStyle = "#211f26"; cross();
      ctx.lineWidth = 2; ctx.strokeStyle = "#f6d21c"; cross();
    }
  }

  /* ---------- Controls ---------- */
  function used() {
    const on = new Uint8Array(parts.length);
    for (const id of layer) on[id] = 1;
    return [...new Set(parts.filter((p, id) => id && on[id]).map((p) => COLOURS[p.colour].slug))];
  }
  function showState() {
    const n = used().length;
    $("photoAdd").disabled = $("photoSave").disabled = $("photoCompare").disabled = !n;
    $("photoAdd").textContent = n ? `Add ${n === 1 ? "this colour" : `these ${n} colours`} to cart` : "Add these colours to cart";
    $("photoClear").disabled = !n;
    $("photoUndo").disabled = !history.length;
    $("photoCompare").setAttribute("aria-pressed", original);
  }
  function setTool(t) {
    tool = t;
    for (const b of $("photoTools").children) b.setAttribute("aria-pressed", b.dataset.tool === t);
    $("photoReachRow").hidden = t !== "fill";
    $("photoSizeRow").hidden = t === "fill";
    canvas.classList.toggle("is-brush", t !== "fill"); // a finger then paints instead of scrolling
    $("photoHint").textContent = {
      fill: "Tap a part of your rangoli to fill it. Tap it again with another colour to change it.",
      brush: "Drag over your rangoli to paint. Good for gaps and small corners.",
      erase: "Drag over the colour to bring your photo back.",
    }[t];
  }
  function setColour(i) {
    colour = i;
    const c = COLOURS[i];
    $("photoPicked").textContent = `${c.name}, ${c.code}`;
    for (const b of $("photoPalette").children) b.setAttribute("aria-pressed", Number(b.dataset.i) === i);
  }
  const showPainted = () => { if (original) { original = false; draw(); showState(); } };

  $("photoPalette").innerHTML = COLOURS.map((c, i) =>
    `<button type="button" class="chip" data-i="${i}" style="${powder(c)}" title="${c.name} ${c.code}" aria-label="${c.name}, ${c.code}"></button>`).join("");
  $("photoPalette").addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    setColour(Number(b.dataset.i));
    if (tool === "erase") setTool("fill");
  });
  $("photoTools").addEventListener("click", (e) => { const b = e.target.closest("[data-tool]"); if (b) setTool(b.dataset.tool); });

  const at = (e) => {
    const box = canvas.getBoundingClientRect();
    return [
      Math.min(W - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * W))),
      Math.min(H - 1, Math.max(0, Math.floor(((e.clientY - box.top) / box.height) * H))),
    ];
  };
  canvas.addEventListener("click", (e) => {
    if (tool !== "fill") return;
    showPainted();
    fillAt(...at(e));
  });
  function startStroke(x, y) {
    showPainted();
    save();
    lastFill = null;
    const under = layer[y * W + x];
    // Carrying on from the same colour joins that part, so both change colour together later.
    stroke = { x, y, id: tool === "erase" ? 0 : under && parts[under].colour === colour ? under : newPart(light[y * W + x]) };
    dab(x, y, x, y);
  }
  canvas.addEventListener("pointerdown", (e) => {
    cursor = null;
    if (tool === "fill" || !e.isPrimary || e.button) return;
    canvas.setPointerCapture(e.pointerId);
    startStroke(...at(e));
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!stroke || !e.isPrimary) return;
    const [x, y] = at(e);
    dab(stroke.x, stroke.y, x, y);
    stroke.x = x; stroke.y = y;
  });
  const endStroke = () => { if (stroke) { stroke = null; showState(); } };
  canvas.addEventListener("pointerup", endStroke);
  canvas.addEventListener("pointercancel", endStroke);

  // Keyboard: arrows move a cross over the picture, Enter or Space uses the tool there.
  let cursor = null;
  function cross() {
    ctx.beginPath();
    ctx.moveTo(cursor.x - 16, cursor.y); ctx.lineTo(cursor.x + 16, cursor.y);
    ctx.moveTo(cursor.x, cursor.y - 16); ctx.lineTo(cursor.x, cursor.y + 16);
    ctx.stroke();
  }
  canvas.addEventListener("keydown", (e) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const use = e.key === "Enter" || e.key === " ";
    if (!move && !use) return;
    e.preventDefault();
    cursor ||= { x: W >> 1, y: H >> 1 };
    if (move) {
      const step = e.shiftKey ? 40 : 10;
      cursor.x = Math.min(W - 1, Math.max(0, cursor.x + move[0] * step));
      cursor.y = Math.min(H - 1, Math.max(0, cursor.y + move[1] * step));
    } else {
      showPainted();
      if (tool === "fill") fillAt(cursor.x, cursor.y);
      else { startStroke(cursor.x, cursor.y); endStroke(); }
    }
    draw();
  });
  canvas.addEventListener("blur", () => { if (cursor) { cursor = null; draw(); } });

  // Moving the slider redoes the latest fill, so the right amount is easy to find.
  $("photoReach").addEventListener("input", () => {
    if (!lastFill) return;
    const before = history[history.length - 1];
    const now = { layer, parts };
    layer = before.layer.slice(); parts = before.parts.map((p) => p && { ...p });
    const mask = findPart(lastFill.x, lastFill.y, Number($("photoReach").value));
    if (mask) {
      const picked = colour;
      colour = lastFill.colour; paintMask(mask); colour = picked;
    } else ({ layer, parts } = now);
    draw();
    showState();
  });
  $("photoUndo").addEventListener("click", () => {
    const h = history.pop();
    if (!h) return;
    ({ layer, parts } = h);
    lastFill = null; original = false;
    draw(); showState();
  });
  $("photoClear").addEventListener("click", () => {
    save();
    layer = new Uint16Array(W * H); parts = [null];
    lastFill = null; original = false;
    draw(); showState();
  });
  $("photoCompare").addEventListener("click", () => { original = !original; draw(); showState(); });
  $("photoAdd").addEventListener("click", () => addMany(used()));
  $("photoSave").addEventListener("click", () => {
    cursor = null; original = false;
    draw(); showState();
    canvas.toBlob((blob) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "my-rangoli-yuki-colours.jpg";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }, "image/jpeg", 0.92);
  });

  /* ---------- Choosing or taking the photo ---------- */
  for (const id of ["photoFile", "photoCamera"]) $(id).addEventListener("change", (e) => {
    openFile(e.target.files[0]);
    e.target.value = ""; // so the same photo can be picked again
  });
  // Phones open their own camera app. Computers get a small window with the webcam.
  let stream = null;
  async function takePhoto() {
    if (matchMedia("(pointer: coarse)").matches || !navigator.mediaDevices?.getUserMedia) return $("photoCamera").click();
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 } } }); }
    catch { return toast("The camera is not available. Allow it in your browser, or upload a photo."); }
    $("webcamTake").disabled = true; // until the picture shows
    $("webcamVideo").srcObject = stream;
    $("webcam").showModal();
  }
  $("webcam").addEventListener("close", () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; $("webcamVideo").srcObject = null; });
  $("webcamVideo").addEventListener("loadeddata", () => { $("webcamTake").disabled = false; });
  $("webcamCancel").addEventListener("click", () => $("webcam").close());
  $("webcamTake").addEventListener("click", () => {
    const v = $("webcamVideo");
    readPhoto(v, v.videoWidth, v.videoHeight);
    $("webcam").close();
  });
  for (const b of document.querySelectorAll("[data-photo]"))
    b.addEventListener("click", () => (b.dataset.photo === "take" ? takePhoto() : $("photoFile").click()));

  setColour(colour);
}
