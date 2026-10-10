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

    const protoName = engine.activeProtocol.name;
    if (protoName === 'CSMA/CD') {
      this.ctx.fillStyle = '#090d16';
      this.ctx.fillRect(0, 0, this.width, this.height);
      this.renderCsmaCd(engine.activeProtocol, engine.simTime);
    } else if (protoName === 'CSMA/CA') {
      this.ctx.fillStyle = '#f8fafc';
      this.ctx.fillRect(0, 0, this.width, this.height);
      this.renderCsmaCa(engine.activeProtocol, engine.simTime);
    } else if (protoName === 'Basic Bitmap Protocol') {
      this.ctx.fillStyle = '#090d16';
      this.ctx.fillRect(0, 0, this.width, this.height);
      this.renderBitmap(engine.activeProtocol, engine.simTime);
    }

    // Render spark particles
    this.renderSparks();
  }

  // ========================================================
  // 1. CSMA/CD RENDERER (Bus, Signals, Sparks, Backoff)
  // ========================================================
  renderCsmaCd(sim, simTime) {
    const ctx = this.ctx, busY = 220, busStart = 80, busEnd = this.width - 80, busSpan = busEnd - busStart;
    const toCanvasX = (val) => busStart + (val / sim.busLength) * busSpan;
    ctx.save(); ctx.lineWidth = 8; ctx.strokeStyle = '#334155'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(busStart, busY); ctx.lineTo(busEnd, busY); ctx.stroke();
    ctx.fillStyle = '#64748b'; ctx.fillRect(busStart - 12, busY - 14, 12, 28); ctx.fillRect(busEnd, busY - 14, 12, 28);
    ctx.lineWidth = 2; ctx.strokeStyle = '#475569'; ctx.beginPath(); ctx.moveTo(busStart, busY); ctx.lineTo(busEnd, busY); ctx.stroke(); ctx.restore();

    sim.busSignals.forEach(sig => {
      const leftPx = toCanvasX(sig.leftX), rightPx = toCanvasX(sig.rightX);
      ctx.save();
      const grad = ctx.createLinearGradient(leftPx, busY, rightPx, busY);
      if (sig.type === 'JAM') { grad.addColorStop(0, 'rgba(249, 115, 22, 0.2)'); grad.addColorStop(0.5, 'rgba(249, 115, 22, 0.95)'); grad.addColorStop(1, 'rgba(249, 115, 22, 0.2)'); ctx.strokeStyle = '#f97316'; ctx.shadowColor = '#ea580c'; }
      else { grad.addColorStop(0, 'rgba(56, 189, 248, 0.2)'); grad.addColorStop(0.5, sig.color); grad.addColorStop(1, 'rgba(56, 189, 248, 0.2)'); ctx.strokeStyle = sig.color; ctx.shadowColor = sig.color; }
      ctx.shadowBlur = 12; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(leftPx, busY); ctx.lineTo(rightPx, busY); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(leftPx, busY, 4, 0, Math.PI * 2); ctx.arc(rightPx, busY, 4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });

    sim.collisionSpots.forEach(spot => {
      const sparkX = toCanvasX(spot.x); this.addSpark(sparkX, busY);
      ctx.save(); ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 25; ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.beginPath(); ctx.arc(sparkX, busY, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('💥 COLLISION!', sparkX, busY - 26); ctx.restore();
    });

    sim.nodes.forEach(node => {
      const nodeX = toCanvasX(node.x), nodeY = 100;
      ctx.save(); ctx.strokeStyle = '#475569'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(nodeX, nodeY + 35); ctx.lineTo(nodeX, busY); ctx.stroke();
      ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2; ctx.fillRect(nodeX - 8, busY - 8, 16, 16); ctx.strokeRect(nodeX - 8, busY - 8, 16, 16);
      const stateColor = { TRANSMITTING: '#38bdf8', JAMMING: '#f97316', BACKOFF: '#eab308', SUCCESS: '#10b981', SENSING: '#a855f7' }[node.state] || '#64748b';
      ctx.shadowColor = stateColor; ctx.shadowBlur = node.state !== 'IDLE' ? 14 : 0; ctx.fillStyle = '#0f172a'; ctx.strokeStyle = stateColor; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(nodeX - 45, nodeY - 35, 90, 70, 8); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0; ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 12px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(node.name, nodeX, nodeY - 14);
      ctx.fillStyle = stateColor; ctx.font = '10px Inter, sans-serif'; ctx.fillText(node.state, nodeX, nodeY + 4);
      if (node.state === 'BACKOFF') { ctx.fillStyle = '#eab308'; ctx.font = 'bold 10px monospace'; ctx.fillText(`k=${node.backoffSlots} (${Math.ceil(node.backoffRemainingTime)}ms)`, nodeX, nodeY - 42); }
      ctx.restore();
    });
  }

  // ========================================================
  // 2. CSMA/CA RENDERER (Clean Slide 3 Textbook Diagram)
  // sender, receiver, other stations timeline with DIFS, DATA, SIFS, ACK
  // ========================================================
  renderCsmaCa(sim, simTime) {
    const ctx = this.ctx, width = this.width, medState = sim.medium.state;
    ctx.save(); ctx.fillStyle = '#0f172a'; ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'; ctx.fillText('802.11 - CSMA/CA Space View (RTS/CTS)', 30, 32);
    const mColors = { 'BUSY_RTS': ['Medium: Busy (RTS)', '#eab308', 'RTS (Request To Send)'], 'BUSY_CTS': ['Medium: Busy (CTS)', '#f97316', 'CTS (Clear To Send)'], 'BUSY_DATA': ['Medium: Busy (DATA)', '#2563eb', 'DATA (Transmitting)'], 'BUSY_ACK': ['Medium: Busy (ACK)', '#059669', 'ACK (Acknowledgement)'], 'BUSY_COLLISION': ['Medium: Collision (RTS)', '#ef4444', 'COLLISION (Overlapping RTS)'] };
    const phaseInfo = mColors[medState] || (medState.startsWith('SIFS') ? ['Medium: SIFS Gap', '#d97706', 'SIFS (Short Inter-frame Space)'] : ['Medium: Idle', '#059669', sim.stations.some(s => s.state === 'DIFS_WAIT') ? 'DIFS (DCF Inter-frame Space)' : 'IDLE']);
    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'; ctx.fillStyle = phaseInfo[1]; ctx.textAlign = 'right'; ctx.fillText(phaseInfo[0], width - 50, 35);
    ctx.font = 'bold 20px Inter, sans-serif'; ctx.fillStyle = phaseInfo[1] === '#2563eb' ? '#38bdf8' : (phaseInfo[1] === '#059669' && medState !== 'IDLE' ? '#10b981' : phaseInfo[1] === '#059669' ? '#64748b' : phaseInfo[1]); ctx.textAlign = 'center'; ctx.fillText(`Current Phase: ${phaseInfo[2]}`, width / 2, 70); ctx.restore();

    const pos = [{ x: width / 2, y: 160 }, { x: width / 2 - 220, y: 290 }, { x: width / 2 + 220, y: 290 }];
    ctx.save();
    if (medState.startsWith('BUSY_') && sim.medium.currentSender !== null && sim.stations[sim.medium.currentSender]?.targetId !== null) {
      const fromP = pos[sim.medium.currentSender], toP = pos[sim.stations[sim.medium.currentSender].targetId];
      ctx.lineWidth = 4; ctx.setLineDash([10, 10]); ctx.lineDashOffset = ['BUSY_CTS', 'BUSY_ACK'].includes(medState) ? simTime / 20 : -simTime / 20;
      const lColors = { 'BUSY_RTS': ['#eab308', 'RTS'], 'BUSY_CTS': ['#f97316', 'CTS'], 'BUSY_DATA': ['#38bdf8', 'DATA'], 'BUSY_ACK': ['#10b981', 'ACK'] };
      if (lColors[medState]) {
        ctx.strokeStyle = ctx.shadowColor = lColors[medState][0]; ctx.shadowBlur = 10; ctx.beginPath(); ctx.moveTo(fromP.x, fromP.y); ctx.lineTo(toP.x, toP.y); ctx.stroke();
        ctx.setLineDash([]); ctx.shadowBlur = 0; ctx.fillStyle = ctx.strokeStyle; ctx.font = 'bold 16px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#0f172a';
        ctx.strokeText(lColors[medState][1], (fromP.x + toP.x) / 2, (fromP.y + toP.y) / 2 - 10); ctx.fillText(lColors[medState][1], (fromP.x + toP.x) / 2, (fromP.y + toP.y) / 2 - 10);
      }
    }
    ctx.restore();

    ctx.save();
    sim.stations.slice(0, 3).forEach((st, i) => {
      const p = pos[i], sColor = ['TRANSMITTING_RTS', 'TRANSMITTING_DATA'].includes(st.state) ? '#38bdf8' : ['SEND_CTS', 'SEND_ACK', 'SUCCESS'].includes(st.state) ? '#10b981' : ['BACKOFF', 'WAITING_MEDIUM', 'DIFS_WAIT'].includes(st.state) ? '#eab308' : st.state.startsWith('WAIT_SIFS') ? '#d97706' : '#64748b';
      if (['TRANSMITTING_RTS', 'TRANSMITTING_DATA', 'SEND_CTS', 'SEND_ACK'].includes(st.state)) {
        ctx.beginPath(); ctx.arc(p.x, p.y, 80 + Math.sin(simTime / 100) * 10, 0, Math.PI * 2); ctx.fillStyle = sColor + '22'; ctx.fill(); ctx.strokeStyle = sColor + '55'; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.shadowColor = sColor; ctx.shadowBlur = st.state !== 'IDLE' ? 15 : 0; ctx.fillStyle = '#0f172a'; ctx.strokeStyle = sColor; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, 35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0; ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 14px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(st.name, p.x, p.y - 45);
      ctx.fillStyle = sColor; ctx.font = '12px Inter, sans-serif'; ctx.fillText(st.state, p.x, p.y + 5);
      
      if (['BACKOFF', 'DIFS_WAIT', 'WAITING_MEDIUM'].includes(st.state)) {
        ctx.fillStyle = '#eab308'; ctx.font = 'bold 11px monospace';
        ctx.fillText(st.state === 'BACKOFF' ? `Backoff: ${st.backoffSlots}` : st.state === 'DIFS_WAIT' ? (st.backoffSlots > 0 ? `DIFS (Next: ${st.backoffSlots})` : `DIFS`) : (st.backoffSlots > 0 ? `Paused: ${st.backoffSlots}` : `Waiting`), p.x, p.y + 50);
      }
      if (medState !== 'IDLE' && sim.medium.currentSender !== null && st.id !== sim.medium.currentSender && st.id !== sim.stations[sim.medium.currentSender]?.targetId) {
        ctx.fillStyle = '#ef4444'; ctx.font = 'bold 11px monospace'; ctx.fillText(`NAV Active`, p.x, p.y + 65);
      }
    });
    ctx.restore();
  }

  // Helper to draw clean double-headed dimension arrows with label (like textbook slides)
  drawDimensionArrow(ctx, x1, x2, y, label) {
    if (x2 <= x1) return;
    ctx.save();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;

    // Line
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();

    // Left arrowhead
    ctx.beginPath();
    ctx.moveTo(x1 + 5, y - 3);
    ctx.lineTo(x1, y);
    ctx.lineTo(x1 + 5, y + 3);
    ctx.stroke();

    // Right arrowhead
    ctx.beginPath();
    ctx.moveTo(x2 - 5, y - 3);
    ctx.lineTo(x2, y);
    ctx.lineTo(x2 - 5, y + 3);
    ctx.stroke();

    // Label centered
    ctx.fillStyle = '#0f172a';
    ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, (x1 + x2) / 2, y - 4);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  // ========================================================
  // 3. BITMAP PROTOCOL RENDERER (Reservation Grid & Queue)
  // ========================================================
  renderBitmap(sim, simTime) {
    const ctx = this.ctx, N = sim.numStations;
    ctx.save(); ctx.textAlign = 'center'; ctx.font = 'bold 13px Inter, sans-serif';
    ctx.fillStyle = sim.phase === 'RESERVATION' ? '#f59e0b' : '#10b981';
    ctx.fillText(sim.phase === 'RESERVATION' ? `🔷 PHASE 1: CONTENTION / RESERVATION (Slot ${sim.currentReservationSlot}/${N})` : `🟢 PHASE 2: COLLISION-FREE DATA TRANSMISSION (Orderly Transmission)`, this.width / 2, 35);
    ctx.restore();

    const slotW = 70, slotH = 44, startX = (this.width - (N * slotW)) / 2, regY = 65;
    ctx.save(); ctx.font = 'bold 11px Inter, sans-serif'; ctx.fillStyle = '#94a3b8'; ctx.textAlign = 'center'; ctx.fillText('RESERVATION BITMAP REGISTER (1 Bit per Station):', this.width / 2, regY - 10);

    for (let i = 0; i < N; i++) {
      const x = startX + i * slotW, isCur = sim.phase === 'RESERVATION' && sim.currentReservationSlot === i, bVal = sim.bitmap[i];
      ctx.fillStyle = isCur ? 'rgba(56, 189, 248, 0.2)' : '#1e293b'; ctx.strokeStyle = isCur ? '#38bdf8' : (bVal === 1 ? '#10b981' : '#334155'); ctx.lineWidth = isCur ? 2.5 : 1.5;
      ctx.beginPath(); ctx.roundRect(x + 2, regY, slotW - 4, slotH, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#94a3b8'; ctx.font = '10px Inter, sans-serif'; ctx.fillText(`S${i}`, x + slotW / 2, regY + 14);
      ctx.font = 'bold 16px monospace'; ctx.fillStyle = bVal === 1 ? '#10b981' : '#64748b'; ctx.fillText(`${bVal}`, x + slotW / 2, regY + 34);
      if (isCur) { ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.moveTo(x + slotW / 2 - 6, regY + slotH + 10); ctx.lineTo(x + slotW / 2 + 6, regY + slotH + 10); ctx.lineTo(x + slotW / 2, regY + slotH + 2); ctx.fill(); }
    }
    ctx.restore();

    const stationY = 250, spacing = (this.width - 160) / (N - 1);
    for (let i = 0; i < N; i++) {
      const stX = 80 + i * spacing, st = sim.stations[i], isTx = sim.phase === 'TRANSMISSION' && sim.activeTransmittingStationIndex === i;
      ctx.save(); ctx.strokeStyle = isTx ? '#10b981' : '#334155'; ctx.lineWidth = isTx ? 3 : 1.5; ctx.beginPath(); ctx.moveTo(stX, stationY - 25); ctx.lineTo(stX, regY + slotH + 25); ctx.stroke();
      ctx.shadowColor = isTx ? '#10b981' : (st.hasFrame ? '#38bdf8' : 'transparent'); ctx.shadowBlur = isTx ? 16 : (st.hasFrame ? 8 : 0);
      ctx.fillStyle = '#0f172a'; ctx.strokeStyle = isTx ? '#10b981' : (st.hasFrame ? '#38bdf8' : '#475569'); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(stX - 35, stationY - 25, 70, 75, 8); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0; ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 12px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`S${i}`, stX, stationY - 6);
      ctx.fillStyle = st.hasFrame ? '#38bdf8' : '#64748b'; ctx.font = '10px Inter, sans-serif'; ctx.fillText(st.hasFrame ? 'READY [1]' : 'EMPTY [0]', stX, stationY + 12);
      ctx.fillStyle = '#94a3b8'; ctx.font = '9px monospace'; ctx.fillText(`TX: ${st.totalTransmitted}`, stX, stationY + 32); ctx.restore();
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
