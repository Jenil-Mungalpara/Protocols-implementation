/**
 * renderer.js
 * High-DPI Canvas 2D Visualizer for CSMA/CD, CSMA/CA, and Bitmap Protocol
 */

class SimRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sparkParticles = [];
    this.setupHighDpi();

    window.addEventListener('resize', () => {
      this.setupHighDpi();
    });
  }

  setupHighDpi() {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    const width = rect.width || 1000;
    const height = rect.height || 420;

    this.canvas.width = width * dpr;
    this.canvas.height = height * dpr;
    this.ctx.resetTransform?.();
    this.ctx.scale(dpr, dpr);
    this.width = width;
    this.height = height;
  }

  render(engine) {
    if (!engine || !engine.activeProtocol) return;

    this.ctx.clearRect(0, 0, this.width, this.height);

    const protoName = engine.activeProtocol.name;
    if (protoName === 'CSMA/CD') {
      this.renderCsmaCd(engine.activeProtocol, engine.simTime);
    } else if (protoName === 'CSMA/CA') {
      this.renderCsmaCa(engine.activeProtocol, engine.simTime);
    } else if (protoName === 'Basic Bitmap Protocol') {
      this.renderBitmap(engine.activeProtocol, engine.simTime);
    }

    // Render spark particles
    this.renderSparks();
  }

  // ========================================================
  // 1. CSMA/CD RENDERER (Bus, Signals, Sparks, Backoff)
  // ========================================================
  renderCsmaCd(sim, simTime) {
    const ctx = this.ctx;
    const busY = 220;
    const busStart = 80;
    const busEnd = this.width - 80;
    const busSpan = busEnd - busStart;

    // Helper to map normalized 0..1000 to canvas X
    const toCanvasX = (val) => busStart + (val / sim.busLength) * busSpan;

    // Draw Coaxial Bus Cable
    ctx.save();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#334155';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(busStart, busY);
    ctx.lineTo(busEnd, busY);
    ctx.stroke();

    // Terminator resistors at cable ends
    ctx.fillStyle = '#64748b';
    ctx.fillRect(busStart - 12, busY - 14, 12, 28);
    ctx.fillRect(busEnd, busY - 14, 12, 28);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('50Ω Term', busStart - 25, busY + 4);
    ctx.fillText('50Ω Term', busEnd + 25, busY + 4);

    // Cable core highlight
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(busStart, busY);
    ctx.lineTo(busEnd, busY);
    ctx.stroke();
    ctx.restore();

    // Draw active signal pulses traveling through the cable
    for (const sig of sim.busSignals) {
      const leftPx = toCanvasX(sig.leftX);
      const rightPx = toCanvasX(sig.rightX);
      const widthPx = Math.max(4, rightPx - leftPx);

      ctx.save();
      const grad = ctx.createLinearGradient(leftPx, busY, rightPx, busY);
      if (sig.type === 'JAM') {
        grad.addColorStop(0, 'rgba(249, 115, 22, 0.2)');
        grad.addColorStop(0.5, 'rgba(249, 115, 22, 0.95)');
        grad.addColorStop(1, 'rgba(249, 115, 22, 0.2)');
        ctx.strokeStyle = '#f97316';
        ctx.shadowColor = '#ea580c';
      } else {
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.2)');
        grad.addColorStop(0.5, sig.color);
        grad.addColorStop(1, 'rgba(56, 189, 248, 0.2)');
        ctx.strokeStyle = sig.color;
        ctx.shadowColor = sig.color;
      }

      ctx.shadowBlur = 12;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(leftPx, busY);
      ctx.lineTo(rightPx, busY);
      ctx.stroke();

      // Traveling pulse wavefront arrows
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(leftPx, busY, 4, 0, Math.PI * 2);
      ctx.arc(rightPx, busY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw visual collision sparks
    for (const spot of sim.collisionSpots) {
      const sparkX = toCanvasX(spot.x);
      this.addSpark(sparkX, busY);

      // Glow burst
      ctx.save();
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 25;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.beginPath();
      ctx.arc(sparkX, busY, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💥 COLLISION!', sparkX, busY - 26);
      ctx.restore();
    }

    // Draw Nodes and Drop Taps
    for (const node of sim.nodes) {
      const nodeX = toCanvasX(node.x);
      const nodeY = 100;

      // Drop Cable from node to bus
      ctx.save();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(nodeX, nodeY + 35);
      ctx.lineTo(nodeX, busY);
      ctx.stroke();

      // Transceiver tap box on bus
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.fillRect(nodeX - 8, busY - 8, 16, 16);
      ctx.strokeRect(nodeX - 8, busY - 8, 16, 16);

      // Node Card / Computer Icon
      let stateColor = '#64748b';
      if (node.state === 'TRANSMITTING') stateColor = '#38bdf8';
      else if (node.state === 'JAMMING') stateColor = '#f97316';
      else if (node.state === 'BACKOFF') stateColor = '#eab308';
      else if (node.state === 'SUCCESS') stateColor = '#10b981';
      else if (node.state === 'SENSING') stateColor = '#a855f7';

      // Card Body
      ctx.shadowColor = stateColor;
      ctx.shadowBlur = node.state !== 'IDLE' ? 14 : 0;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = stateColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(nodeX - 45, nodeY - 35, 90, 70, 8);
      ctx.fill();
      ctx.stroke();

      // Node Label
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(node.name, nodeX, nodeY - 14);

      // Node State Badge
      ctx.fillStyle = stateColor;
      ctx.font = '10px Inter, sans-serif';
      ctx.fillText(node.state, nodeX, nodeY + 4);

      // Queue & Metrics
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText(`Q: ${node.queue} | m: ${node.collisionCount}`, nodeX, nodeY + 22);

      // Backoff Countdown Badge if active
      if (node.state === 'BACKOFF') {
        ctx.fillStyle = '#eab308';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(`k=${node.backoffSlots} (${Math.ceil(node.backoffRemainingTime)}ms)`, nodeX, nodeY - 42);
      }
      ctx.restore();
    }
  }

  // ========================================================
  // 2. CSMA/CA RENDERER (Radii, Hidden Terminal, NAV, RTS/CTS)
  // ========================================================
  renderCsmaCa(sim, simTime) {
    const ctx = this.ctx;
    const centerY = 200;

    // Draw Radio Transmission Coverage Circles (Dotted)
    for (const node of sim.nodes) {
      ctx.save();
      ctx.strokeStyle = node.role === 'RECEIVER' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(node.x, centerY, node.range, 0, Math.PI * 2);
      ctx.stroke();

      // Range text
      ctx.fillStyle = 'rgba(148, 163, 184, 0.4)';
      ctx.font = '10px Inter, sans-serif';
      ctx.fillText(`${node.shortName} Range`, node.x - 25, centerY + node.range - 10);
      ctx.restore();
    }

    // Highlight Hidden Terminal Barrier between A and C
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.4)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(sim.nodes[0].x + 40, centerY - 80);
    ctx.lineTo(sim.nodes[2].x - 40, centerY - 80);
    ctx.stroke();
    ctx.fillStyle = '#f87171';
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('❌ Out of Hearing Range (Hidden Terminals)', (sim.nodes[0].x + sim.nodes[2].x) / 2, centerY - 90);
    ctx.restore();

    // Draw active animated wireless radio ripples
    for (const wave of sim.radioWaves) {
      ctx.save();
      ctx.strokeStyle = wave.color;
      ctx.shadowColor = wave.color;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = Math.max(0.15, 1 - (wave.radius / wave.maxRadius));
      ctx.beginPath();
      ctx.arc(wave.x, centerY, wave.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Packet label traveling with wavefront
      ctx.globalAlpha = 1;
      ctx.fillStyle = wave.color;
      ctx.font = 'bold 11px Inter, sans-serif';
      ctx.fillText(wave.type, wave.x, centerY - wave.radius - 4);
      ctx.restore();
    }

    // Draw Nodes
    for (const node of sim.nodes) {
      const nodeX = node.x;
      const nodeY = centerY;

      ctx.save();
      let ringColor = node.color;
      if (node.isFrozen) ringColor = '#a855f7';
      else if (node.navTimer > 0) ringColor = '#ec4899';
      else if (node.state === 'SUCCESS') ringColor = '#10b981';

      // Outer glow ring
      ctx.shadowColor = ringColor;
      ctx.shadowBlur = node.state !== 'IDLE' ? 16 : 4;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(nodeX, nodeY, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Icon / Name
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 14px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(node.shortName, nodeX, nodeY + 5);

      // Node Name Below
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11px Inter, sans-serif';
      ctx.fillText(node.name, nodeX, nodeY + 55);

      // State Badge Below
      ctx.fillStyle = ringColor;
      ctx.font = '10px Inter, sans-serif';
      ctx.fillText(node.state, nodeX, nodeY + 70);

      // NAV Bar Countdown (Virtual Carrier Sensing)
      if (node.navTimer > 0) {
        ctx.fillStyle = '#ec4899';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(`NAV: ${Math.ceil(node.navTimer)}ms DEFERRED`, nodeX, nodeY - 48);

        // Progress bar
        ctx.fillStyle = 'rgba(236, 72, 153, 0.2)';
        ctx.fillRect(nodeX - 45, nodeY - 42, 90, 6);
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(nodeX - 45, nodeY - 42, (node.navTimer / 1500) * 90, 6);
      } else if (node.isFrozen) {
        ctx.fillStyle = '#a855f7';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(`⏸ BACKOFF FROZEN`, nodeX, nodeY - 48);
      } else if (node.state === 'BACKOFF') {
        ctx.fillStyle = '#eab308';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(`CW=${node.cw} | Slots: ${node.backoffSlots}`, nodeX, nodeY - 48);
      } else if (node.state === 'WAIT_DIFS') {
        ctx.fillStyle = '#38bdf8';
        ctx.font = '10px monospace';
        ctx.fillText(`DIFS: ${Math.ceil(node.difsTimer)}ms`, nodeX, nodeY - 48);
      }
      ctx.restore();
    }
  }

  // ========================================================
  // 3. BITMAP PROTOCOL RENDERER (Reservation Grid & Queue)
  // ========================================================
  renderBitmap(sim, simTime) {
    const ctx = this.ctx;
    const N = sim.numStations;

    // Header Phase Banner
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px Inter, sans-serif';
    if (sim.phase === 'RESERVATION') {
      ctx.fillStyle = '#f59e0b';
      ctx.fillText(`🔷 PHASE 1: CONTENTION / RESERVATION (Slot ${sim.currentReservationSlot}/${N})`, this.width / 2, 35);
    } else {
      ctx.fillStyle = '#10b981';
      ctx.fillText(`🟢 PHASE 2: COLLISION-FREE DATA TRANSMISSION (Orderly Transmission)`, this.width / 2, 35);
    }
    ctx.restore();

    // Draw Digital Reservation Bit Register (Slide 27 & 28)
    const slotWidth = 70;
    const slotHeight = 44;
    const startX = (this.width - (N * slotWidth)) / 2;
    const regY = 65;

    ctx.save();
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText('RESERVATION BITMAP REGISTER (1 Bit per Station):', this.width / 2, regY - 10);

    for (let i = 0; i < N; i++) {
      const x = startX + i * slotWidth;
      const isCurrentSlot = sim.phase === 'RESERVATION' && sim.currentReservationSlot === i;
      const bitVal = sim.bitmap[i];

      // Slot container
      ctx.fillStyle = isCurrentSlot ? 'rgba(56, 189, 248, 0.2)' : '#1e293b';
      ctx.strokeStyle = isCurrentSlot ? '#38bdf8' : (bitVal === 1 ? '#10b981' : '#334155');
      ctx.lineWidth = isCurrentSlot ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x + 2, regY, slotWidth - 4, slotHeight, 6);
      ctx.fill();
      ctx.stroke();

      // Station ID label
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px Inter, sans-serif';
      ctx.fillText(`S${i}`, x + slotWidth / 2, regY + 14);

      // Bit value (0 or 1)
      ctx.font = 'bold 16px monospace';
      ctx.fillStyle = bitVal === 1 ? '#10b981' : '#64748b';
      ctx.fillText(`${bitVal}`, x + slotWidth / 2, regY + 34);

      // Cursor pointer for active slot during reservation
      if (isCurrentSlot) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(x + slotWidth / 2 - 6, regY + slotHeight + 10);
        ctx.lineTo(x + slotWidth / 2 + 6, regY + slotHeight + 10);
        ctx.lineTo(x + slotWidth / 2, regY + slotHeight + 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Draw Stations Grid
    const stationY = 250;
    const spacing = (this.width - 160) / (N - 1);

    for (let i = 0; i < N; i++) {
      const stX = 80 + i * spacing;
      const station = sim.stations[i];
      const isTransmitting = sim.phase === 'TRANSMISSION' && sim.activeTransmittingStationIndex === i;

      // Connecting line from station to bus
      ctx.save();
      ctx.strokeStyle = isTransmitting ? '#10b981' : '#334155';
      ctx.lineWidth = isTransmitting ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(stX, stationY - 25);
      ctx.lineTo(stX, regY + slotHeight + 25);
      ctx.stroke();

      // Station Card
      ctx.shadowColor = isTransmitting ? '#10b981' : (station.hasFrame ? '#38bdf8' : 'transparent');
      ctx.shadowBlur = isTransmitting ? 16 : (station.hasFrame ? 8 : 0);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = isTransmitting ? '#10b981' : (station.hasFrame ? '#38bdf8' : '#475569');
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(stX - 35, stationY - 25, 70, 75, 8);
      ctx.fill();
      ctx.stroke();

      // Label
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`S${i}`, stX, stationY - 6);

      // Queue status
      ctx.fillStyle = station.hasFrame ? '#38bdf8' : '#64748b';
      ctx.font = '10px Inter, sans-serif';
      ctx.fillText(station.hasFrame ? 'READY [1]' : 'EMPTY [0]', stX, stationY + 12);

      // Transmitted counter
      ctx.fillStyle = '#94a3b8';
      ctx.font = '9px monospace';
      ctx.fillText(`TX: ${station.totalTransmitted}`, stX, stationY + 32);

      // Packet flying animation during transmission phase
      if (isTransmitting) {
        ctx.fillStyle = '#10b981';
        ctx.font = 'bold 11px Inter, sans-serif';
        ctx.fillText('📡 SENDING FRAME...', stX, stationY + 70);

        // Frame block on line
        const frameW = 60;
        const frameH = 20;
        ctx.fillStyle = '#10b981';
        ctx.fillRect(stX - frameW / 2, regY + slotHeight + 15, frameW, frameH);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.fillText(`FRAME S${i}`, stX, regY + slotHeight + 29);
      }
      ctx.restore();
    }
  }

  // Visual collision spark particle system
  addSpark(x, y) {
    for (let i = 0; i < 6; i++) {
      this.sparkParticles.push({
        x: x,
        y: y,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.5) * 6,
        life: 1,
        color: Math.random() > 0.5 ? '#f97316' : '#ef4444'
      });
    }
  }

  renderSparks() {
    const ctx = this.ctx;
    for (let i = this.sparkParticles.length - 1; i >= 0; i--) {
      const p = this.sparkParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.04;

      if (p.life <= 0) {
        this.sparkParticles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.life;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

window.SimRenderer = SimRenderer;
