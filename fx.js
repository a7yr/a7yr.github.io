(() => {
  if (document.getElementById("a7yr-fx-canvas")) return;

  const canvas = document.createElement("canvas");
  canvas.id = "a7yr-fx-canvas";
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100vw",
    height: "100vh",
    pointerEvents: "none",
    zIndex: "0"
  });
  document.body.prepend(canvas);

  const ctx = canvas.getContext("2d");
  let w = 0, h = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);

  // Mouse state (soft glow + subtle parallax)
  const mouse = { x: w / 2, y: h / 2, tx: w / 2, ty: h / 2, active: false };
  window.addEventListener("mousemove", (e) => {
    mouse.tx = e.clientX;
    mouse.ty = e.clientY;
    mouse.active = true;
  }, { passive: true });
  window.addEventListener("mouseleave", () => { mouse.active = false; });

  // Stars
  const stars = Array.from({ length: 65 }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: Math.random() * 1.4 + 0.3,
    a: Math.random() * 0.6 + 0.2,
    speed: Math.random() * 0.08 + 0.02,
    twinkle: Math.random() * Math.PI * 2
  }));

  // Shooting stars
  const shooters = [];
  function spawnShooter() {
    const startX = Math.random() * w * 0.8 + w * 0.1;
    const startY = Math.random() * h * 0.35;
    shooters.push({
      x: startX,
      y: startY,
      vx: -(Math.random() * 5 + 6),
      vy: Math.random() * 2.5 + 2,
      life: 1,
      len: Math.random() * 70 + 60
    });
  }

  // Click sparkles
  const sparks = [];
  window.addEventListener("click", (e) => {
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.3;
      const spd = Math.random() * 2.2 + 0.8;
      sparks.push({
        x: e.clientX,
        y: e.clientY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        r: Math.random() * 1.8 + 1
      });
    }
  });

  // Flying spaceship / Santa sleigh
  const now = new Date();
  const isChristmasSeason = now.getMonth() === 11 && now.getDate() >= 20 && now.getDate() <= 27;
  let flyer = null;
  let lastFlyerAt = performance.now() - 8000;

  function spawnFlyer() {
    const goingRight = Math.random() > 0.5;
    flyer = {
      x: goingRight ? -120 : w + 120,
      y: Math.random() * (h * 0.4) + 55,
      vx: goingRight ? 2.4 : -2.4,
      bob: Math.random() * Math.PI * 2,
      emoji: isChristmasSeason ? "🎅🛷🦌" : "🛸",
      trail: []
    };
  }

  // Triple-click background to summon flyer
  let bgClicks = 0, bgTimer = null;
  window.addEventListener("click", (e) => {
    if (e.target.closest("a, button, input, textarea, .item-row, .acc-header")) return;
    bgClicks++;
    clearTimeout(bgTimer);
    bgTimer = setTimeout(() => { bgClicks = 0; }, 700);
    if (bgClicks === 3) {
      bgClicks = 0;
      spawnFlyer();
    }
  });

  function loop(t) {
    ctx.clearRect(0, 0, w, h);

    // Smooth mouse lerp
    mouse.x += (mouse.tx - mouse.x) * 0.08;
    mouse.y += (mouse.ty - mouse.y) * 0.08;

    // 1. Mouse-follow ambient cyan glow
    if (mouse.active) {
      const grad = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 240);
      grad.addColorStop(0, "rgba(102, 252, 241, 0.09)");
      grad.addColorStop(1, "rgba(102, 252, 241, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(mouse.x - 240, mouse.y - 240, 480, 480);
    }

    // 2. Parallax stars
    const px = ((mouse.x / (w || 1)) - 0.5) * 18;
    const py = ((mouse.y / (h || 1)) - 0.5) * 18;
    for (const s of stars) {
      s.y += s.speed;
      if (s.y > h) { s.y = -4; s.x = Math.random() * w; }
      const twinkle = 0.75 + Math.sin(t * 0.002 + s.twinkle) * 0.25;
      ctx.fillStyle = `rgba(241, 241, 244, ${s.a * twinkle})`;
      ctx.beginPath();
      ctx.arc(s.x - px * s.r, s.y - py * s.r, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Occasional shooting star
    if (Math.random() < 0.004 && shooters.length < 2) spawnShooter();
    for (let i = shooters.length - 1; i >= 0; i--) {
      const sh = shooters[i];
      sh.x += sh.vx;
      sh.y += sh.vy;
      sh.life -= 0.018;
      if (sh.life <= 0) { shooters.splice(i, 1); continue; }
      const tailX = sh.x - sh.vx * (sh.len / 8);
      const tailY = sh.y - sh.vy * (sh.len / 8);
      const g = ctx.createLinearGradient(sh.x, sh.y, tailX, tailY);
      g.addColorStop(0, `rgba(102, 252, 241, ${sh.life})`);
      g.addColorStop(1, "rgba(102, 252, 241, 0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sh.x, sh.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
    }

    // 4. Flying Santa / Spaceship
    if (!flyer && t - lastFlyerAt > 18000 && Math.random() < 0.01) {
      spawnFlyer();
      lastFlyerAt = t;
    }
    if (flyer) {
      flyer.x += flyer.vx;
      flyer.bob += 0.04;
      const fy = flyer.y + Math.sin(flyer.bob) * 6;
      flyer.trail.push({ x: flyer.x, y: fy, life: 1 });
      if (flyer.trail.length > 22) flyer.trail.shift();

      // Cyan sparkle trail
      for (const p of flyer.trail) {
        p.life -= 0.045;
        if (p.life <= 0) continue;
        ctx.fillStyle = isChristmasSeason
          ? `rgba(255, 220, 130, ${p.life * 0.55})`
          : `rgba(102, 252, 241, ${p.life * 0.55})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2 * p.life, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(flyer.x, fy);
      if (flyer.vx < 0) ctx.scale(-1, 1);
      ctx.font = "20px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(flyer.emoji, 0, 0);
      ctx.restore();

      if (flyer.x < -160 || flyer.x > w + 160) {
        flyer = null;
        lastFlyerAt = t;
      }
    }

    // 5. Click sparkles
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.life -= 0.04;
      if (sp.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(102, 252, 241, ${sp.life})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r * sp.life, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
