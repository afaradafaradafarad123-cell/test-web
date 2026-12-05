/* تجربة البندول المغناطيسي — منطق تفاعلي خالص، بلا مكتبات */
(function () {
  "use strict";
  var G = 9.81;
  var THETA0_DEG = 15;                 // زاوية الإفلات الثابتة في التجربة التفاعلية
  var THETA0 = THETA0_DEG * Math.PI / 180;
  var L_REF = 0.20;                    // الطول المرجعي للقيم النسبية

  // جدول قيم البحث النظرية (θ₀ = 10°)
  var TABLE = [
    { L: 0.20, T: 0.90, v: 0.24, e: 1.00 },
    { L: 0.40, T: 1.27, v: 0.35, e: 1.41 },
    { L: 0.60, T: 1.55, v: 0.42, e: 1.73 },
    { L: 0.80, T: 1.79, v: 0.49, e: 2.00 },
    { L: 1.00, T: 2.01, v: 0.55, e: 2.24 }
  ];

  function $(id) { return document.getElementById(id); }
  function fmt(n, d) { return n.toFixed(d === undefined ? 2 : d); }

  /* ---------- حسابات التجربة ---------- */
  function period(L) { return 2 * Math.PI * Math.sqrt(L / G); }
  function vmax(L) { return Math.sqrt(2 * G * L * (1 - Math.cos(THETA0))); }
  function relEmf(L) { return Math.sqrt(L / L_REF); }

  var slider = $("lengthSlider"), lengthValue = $("lengthValue");
  var readT = $("readT"), readV = $("readV"), readE = $("readE");
  var runBtn = $("runBtn");

  function currentL() { return parseFloat(slider.value); }

  function updateReadouts() {
    var L = currentL();
    lengthValue.textContent = fmt(L) + " م";
    readT.textContent = fmt(period(L)) + " ث";
    readV.textContent = fmt(vmax(L)) + " م/ث";
    readE.textContent = "× " + fmt(relEmf(L));
    var rows = document.querySelectorAll("#experiment tbody tr");
    rows.forEach(function (row, i) {
      row.classList.toggle("active-row", Math.abs(TABLE[i].L - L) < 0.001);
    });
  }

  /* ---------- رسم البندول ---------- */
  var pc = $("pendulumCanvas"), pctx = pc.getContext("2d");
  var W = pc.width, H = pc.height;
  var pivot = { x: W / 2, y: 46 };
  var coil = { x: W / 2, y: H - 58, w: 150, h: 34 };

  function drawPendulum(theta, emfNow) {
    var L = currentL();
    var pxPerM = 190;                       // مقياس الرسم
    var len = 70 + L * pxPerM * 0.62;       // طول الخيط على الشاشة
    var bx = pivot.x + len * Math.sin(theta);
    var by = pivot.y + len * Math.cos(theta);

    pctx.clearRect(0, 0, W, H);

    // خلفية ليلية: نجوم
    pctx.fillStyle = "#0a0f28";
    pctx.fillRect(0, 0, W, H);
    pctx.fillStyle = "rgba(255,255,255,.7)";
    [[40, 30], [120, 70], [600, 40], [540, 90], [90, 130], [580, 150]].forEach(function (s) {
      pctx.beginPath(); pctx.arc(s[0], s[1], 1.6, 0, 7); pctx.fill();
    });

    // قوس زاوية الإفلات
    pctx.strokeStyle = "rgba(242,193,78,.55)";
    pctx.lineWidth = 1.5;
    pctx.beginPath(); pctx.arc(pivot.x, pivot.y, 52, Math.PI / 2 - THETA0, Math.PI / 2 + THETA0); pctx.stroke();
    pctx.fillStyle = "#f2c14e"; pctx.font = "13px system-ui";
    pctx.fillText("θ₀ = 15°", pivot.x + 62, pivot.y + 30);

    // الملف النحاسي الثابت
    var glow = emfNow > 0.15;
    pctx.save();
    pctx.strokeStyle = glow ? "#ffd76a" : "#e08a3c";
    pctx.lineWidth = 5;
    for (var i = 0; i < 4; i++) {
      pctx.beginPath();
      pctx.ellipse(coil.x, coil.y + i * 7, coil.w / 2, 12, 0, 0, Math.PI);
      pctx.stroke();
    }
    pctx.restore();
    pctx.fillStyle = "#aab4dd"; pctx.font = "13px system-ui";
    pctx.fillText("الملف النحاسي الثابت", coil.x - 62, coil.y + 44);

    // الخيط
    pctx.strokeStyle = "#eef1ff"; pctx.lineWidth = 2;
    pctx.beginPath(); pctx.moveTo(pivot.x, pivot.y); pctx.lineTo(bx, by); pctx.stroke();

    // نقطة التثبيت
    pctx.fillStyle = "#f2c14e";
    pctx.beginPath(); pctx.arc(pivot.x, pivot.y, 6, 0, 7); pctx.fill();

    // المغناطيس (أحمر/أزرق)
    pctx.save();
    pctx.translate(bx, by); pctx.rotate(-theta);
    pctx.fillStyle = "#ff6b6b"; pctx.fillRect(-13, -16, 26, 16);
    pctx.fillStyle = "#6ea8ff"; pctx.fillRect(-13, 0, 26, 16);
    pctx.fillStyle = "#fff"; pctx.font = "bold 10px system-ui";
    pctx.fillText("N", -4, -4); pctx.fillText("S", -4, 12);
    pctx.restore();

    // مؤشر الجهد اللحظي
    if (emfNow > 0.02) {
      pctx.fillStyle = "#4ade80"; pctx.font = "bold 14px system-ui";
      pctx.fillText("EMF لحظية: " + fmt(emfNow, 2) + " (نسبية)", 16, 24);
    }
  }

  /* ---------- رسم نبضة الجهد ---------- */
  var ec = $("emfCanvas"), ectx = ec.getContext("2d");
  function drawEmfTrace(samples) {
    var w = ec.width, h = ec.height;
    ectx.clearRect(0, 0, w, h);
    ectx.fillStyle = "#0a0f28"; ectx.fillRect(0, 0, w, h);
    ectx.strokeStyle = "#2b3768"; ectx.lineWidth = 1;
    ectx.beginPath(); ectx.moveTo(34, h - 30); ectx.lineTo(w - 10, h - 30); ectx.stroke();
    ectx.beginPath(); ectx.moveTo(34, 12); ectx.lineTo(34, h - 30); ectx.stroke();
    ectx.fillStyle = "#aab4dd"; ectx.font = "12px system-ui";
    ectx.fillText("الجهد", 4, 22);
    ectx.fillText("الزمن", w - 46, h - 8);
    if (!samples || samples.length < 2) return;
    var max = 0; samples.forEach(function (s) { if (s > max) max = s; });
    if (max <= 0) max = 1;
    ectx.strokeStyle = "#4ade80"; ectx.lineWidth = 2.5;
    ectx.beginPath();
    samples.forEach(function (s, i) {
      var x = 34 + (i / (samples.length - 1)) * (w - 48);
      var y = (h - 30) - (s / max) * (h - 56);
      if (i === 0) ectx.moveTo(x, y); else ectx.lineTo(x, y);
    });
    ectx.stroke();
    // علامة القمة
    var peakI = 0; samples.forEach(function (s, i) { if (s > samples[peakI]) peakI = i; });
    var px = 34 + (peakI / (samples.length - 1)) * (w - 48);
    var py = (h - 30) - (samples[peakI] / max) * (h - 56);
    ectx.fillStyle = "#f2c14e";
    ectx.beginPath(); ectx.arc(px, py, 5, 0, 7); ectx.fill();
    ectx.font = "bold 13px system-ui";
    ectx.fillText("القمة εmax", Math.min(px + 8, w - 90), Math.max(py - 8, 16));
  }

  /* ---------- تشغيل التجربة ---------- */
  var running = false, rafId = null;
  function runExperiment() {
    if (running) return;
    running = true; runBtn.disabled = true; runBtn.textContent = "التجربة تعمل…";
    var L = currentL();
    var omega = Math.sqrt(G / L);
    var samples = [];
    var t0 = performance.now();
    var duration = Math.min(9000, period(L) * 3000 * 1.4); // نحو دورة ونصف
    drawEmfTrace([]);

    function frame(now) {
      var t = (now - t0) / 1000;
      var theta = THETA0 * Math.cos(omega * t);          // زاوية البندول
      var angVel = -THETA0 * omega * Math.sin(omega * t); // السرعة الزاوية
      // الجهد المستحث يتناسب مع |السرعة| قرب الملف (أقصاها عند أسفل نقطة)
      var proximity = Math.max(0, 1 - Math.abs(theta) / THETA0);
      var emf = Math.abs(angVel) / (THETA0 * omega) * (0.25 + 0.75 * proximity);
      samples.push(emf);
      if (samples.length > 220) samples.shift();
      drawPendulum(theta, emf);
      drawEmfTrace(samples);
      if (t * 1000 < duration) {
        rafId = requestAnimationFrame(frame);
      } else {
        running = false; runBtn.disabled = false; runBtn.textContent = "▶ شغّل التجربة";
        drawPendulum(0, 0);
      }
    }
    rafId = requestAnimationFrame(frame);
  }
  runBtn.addEventListener("click", runExperiment);
  slider.addEventListener("input", function () {
    updateReadouts();
    if (!running) drawPendulum(THETA0, 0);
  });

  /* ---------- رسما العلاقة ---------- */
  function drawChart(canvas, xValues, yValues, xLabel) {
    var ctx = canvas.getContext("2d");
    var w = canvas.width, h = canvas.height;
    var padL = 44, padB = 34, padT = 16, padR = 12;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#0a0f28"; ctx.fillRect(0, 0, w, h);
    var maxX = Math.max.apply(null, xValues), maxY = Math.max.apply(null, yValues);
    function X(v) { return padL + (v / maxX) * (w - padL - padR); }
    function Y(v) { return (h - padB) - (v / maxY) * (h - padB - padT); }
    ctx.strokeStyle = "#2b3768"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, h - padB); ctx.lineTo(w - padR, h - padB); ctx.stroke();
    ctx.fillStyle = "#aab4dd"; ctx.font = "12px system-ui";
    ctx.fillText("εmax", 6, 24);
    ctx.fillText(xLabel, w - 60, h - 8);
    ctx.strokeStyle = "#f2c14e"; ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (var i = 0; i <= 60; i++) {
      var xv = (maxX * i) / 60;
      var yv = xLabel === "√L" ? (xv / Math.sqrt(1.0)) * 2.24 : Math.sqrt(xv / L_REF);
      if (i === 0) ctx.moveTo(X(xv), Y(yv)); else ctx.lineTo(X(xv), Y(yv));
    }
    ctx.stroke();
    ctx.fillStyle = "#4ade80";
    xValues.forEach(function (xv, i) {
      ctx.beginPath(); ctx.arc(X(xv), Y(yValues[i]), 4.5, 0, 7); ctx.fill();
    });
  }
  drawChart($("chartL"), TABLE.map(function (r) { return r.L; }), TABLE.map(function (r) { return r.e; }), "L (م)");
  drawChart($("chartSqrt"), TABLE.map(function (r) { return Math.sqrt(r.L); }), TABLE.map(function (r) { return r.e; }), "√L");

  /* ---------- الكشاف الذي يُشحن بالهز ---------- */
  var fc = $("flashCanvas"), fctx = fc.getContext("2d");
  var battery = 0, magnetX = fc.width / 2, magnetV = 0, glow = 0;
  var shakeBtn = $("shakeBtn"), batteryFill = $("batteryFill"), batteryText = $("batteryText");

  function drawFlashlight() {
    var w = fc.width, h = fc.height;
    fctx.clearRect(0, 0, w, h);
    fctx.fillStyle = "#0a0f28"; fctx.fillRect(0, 0, w, h);
    // جسم الكشاف
    var bx = 90, by = 78, bw = 400, bh = 84;
    fctx.fillStyle = "#1a2450";
    fctx.beginPath(); fctx.roundRect(bx, by, bw, bh, 16); fctx.fill();
    fctx.strokeStyle = "#2b3768"; fctx.lineWidth = 2; fctx.stroke();
    // الملف داخل الكشاف
    fctx.strokeStyle = "#e08a3c"; fctx.lineWidth = 4;
    for (var i = 0; i < 5; i++) {
      fctx.beginPath();
      fctx.ellipse(bx + 150 + i * 22, by + bh / 2, 10, 30, 0, 0, Math.PI * 2);
      fctx.stroke();
    }
    // المغناطيس المتحرك
    fctx.save();
    fctx.fillStyle = "#ff6b6b"; fctx.fillRect(magnetX - 26, by + 18, 26, 48);
    fctx.fillStyle = "#6ea8ff"; fctx.fillRect(magnetX, by + 18, 26, 48);
    fctx.fillStyle = "#fff"; fctx.font = "bold 12px system-ui";
    fctx.fillText("N", magnetX - 18, by + 46); fctx.fillText("S", magnetX + 8, by + 46);
    fctx.restore();
    // اللمبة
    var lampX = bx + bw + 34, lampY = by + bh / 2;
    var g = fctx.createRadialGradient(lampX, lampY, 4, lampX, lampY, 60);
    if (glow > 0.05) {
      g.addColorStop(0, "rgba(255,240,170," + Math.min(1, glow) + ")");
      g.addColorStop(1, "rgba(255,240,170,0)");
    } else {
      g.addColorStop(0, "rgba(255,240,170,0)");
      g.addColorStop(1, "rgba(255,240,170,0)");
    }
    fctx.fillStyle = g;
    fctx.beginPath(); fctx.arc(lampX, lampY, 60, 0, 7); fctx.fill();
    fctx.fillStyle = glow > 0.05 ? "#ffe98a" : "#5a648f";
    fctx.beginPath(); fctx.arc(lampX, lampY, 20, 0, 7); fctx.fill();
    fctx.fillStyle = "#aab4dd"; fctx.font = "13px system-ui";
    fctx.fillText("اللمبة", lampX - 18, lampY + 44);
    fctx.fillText("الملف", bx + 190, by + bh + 22);
    fctx.fillText("المغناطيس يتحرك بالهز", bx + 120, by - 14);
  }

  function shake() {
    magnetV = (Math.random() > 0.5 ? 1 : -1) * (260 + Math.random() * 160);
    battery = Math.min(100, battery + 6);
    glow = 1;
    batteryFill.style.width = battery + "%";
    batteryText.textContent = battery + "%";
  }
  shakeBtn.addEventListener("click", shake);
  fc.addEventListener("click", shake);

  (function flashLoop() {
    var dt = 0.016;
    magnetX += magnetV * dt;
    magnetV *= 0.90;
    var minX = 150, maxX = 400;
    if (magnetX < minX) { magnetX = minX; magnetV = Math.abs(magnetV) * 0.6; }
    if (magnetX > maxX) { magnetX = maxX; magnetV = -Math.abs(magnetV) * 0.6; }
    glow *= 0.94;
    drawFlashlight();
    requestAnimationFrame(flashLoop);
  })();

  /* ---------- الحالة الأولية ---------- */
  updateReadouts();
  drawPendulum(THETA0, 0);
  drawEmfTrace([]);
  drawFlashlight();
})();
