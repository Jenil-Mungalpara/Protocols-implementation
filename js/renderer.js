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
  // 2. CSMA/CA RENDERER (Clean Slide 3 Textbook Diagram)
  // sender, receiver, other stations timeline with DIFS, DATA, SIFS, ACK
  // ========================================================
  renderCsmaCa(sim, simTime) {
    const ctx = this.ctx;
    const width = this.width;
    const height = this.height;

    // Slide Header Title
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('802.11 - CSMA/CA Space View (RTS/CTS)', 30, 32);

    // Medium state status text
    const medState = sim.medium.state;
    let statusText = 'Medium: Idle';
    let statusCol = '#059669';
    if (medState === 'BUSY_RTS') { statusText = 'Medium: Busy (RTS)'; statusCol = '#eab308'; }
    else if (medState === 'BUSY_CTS') { statusText = 'Medium: Busy (CTS)'; statusCol = '#f97316'; }
    else if (medState === 'BUSY_DATA') { statusText = 'Medium: Busy (DATA)'; statusCol = '#2563eb'; }
    else if (medState === 'BUSY_ACK') { statusText = 'Medium: Busy (ACK)'; statusCol = '#059669'; }
    else if (medState === 'BUSY_COLLISION') { statusText = 'Medium: Collision (RTS)'; statusCol = '#ef4444'; }
    else if (medState.startsWith('SIFS')) { statusText = 'Medium: SIFS Gap'; statusCol = '#d97706'; }

    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = statusCol;
    ctx.textAlign = 'right';
    ctx.fillText(statusText, width - 50, 35);
    ctx.restore();

    // Explicit Phase Banner
    let phaseText = 'IDLE';
    let phaseCol = '#64748b';
    if (medState === 'BUSY_RTS') {
      phaseText = 'RTS (Request To Send)';
      phaseCol = '#eab308';
    } else if (medState === 'BUSY_COLLISION') {
      phaseText = 'COLLISION (Overlapping RTS)';
      phaseCol = '#ef4444';
    } else if (medState === 'BUSY_CTS') {
      phaseText = 'CTS (Clear To Send)';
      phaseCol = '#f97316';
    } else if (medState === 'BUSY_DATA') {
      phaseText = 'DATA (Transmitting)';
      phaseCol = '#38bdf8';
    } else if (medState === 'BUSY_ACK') {
      phaseText = 'ACK (Acknowledgement)';
      phaseCol = '#10b981';
    } else if (medState.startsWith('SIFS')) {
      phaseText = 'SIFS (Short Inter-frame Space)';
      phaseCol = '#d97706';
    } else if (sim.stations.some(s => s.state === 'DIFS_WAIT')) {
      phaseText = 'DIFS (DCF Inter-frame Space)';
      phaseCol = '#eab308';
    }

    ctx.save();
    ctx.font = 'bold 20px Inter, sans-serif';
    ctx.fillStyle = phaseCol;
    ctx.textAlign = 'center';
    ctx.fillText(`Current Phase: ${phaseText}`, width / 2, 70);
    ctx.restore();

    // Node Positions for Triangle (Shifted down to avoid overlapping with phase text)
    const positions = [
      { x: width / 2, y: 160 }, // Node 1 (Top Center)
      { x: width / 2 - 220, y: 290 }, // Node 2 (Bottom Left)
      { x: width / 2 + 220, y: 290 }  // Node 3 (Bottom Right)
    ];

    // Draw active transmissions (lines between nodes)
    ctx.save();
    if (medState.startsWith('BUSY_')) {
      const currentSenderId = sim.medium.currentSender;
      if (currentSenderId !== null && sim.stations[currentSenderId]) {
        const sender = sim.stations[currentSenderId];
        const targetId = sender.targetId;
        
        if (targetId !== null) {
          const fromPos = positions[currentSenderId];
          const toPos = positions[targetId];

          ctx.lineWidth = 4;
          ctx.setLineDash([10, 10]);
          ctx.lineDashOffset = -simTime / 20; // Animate dash
          
          let lineText = '';
          if (medState === 'BUSY_RTS') {
            ctx.strokeStyle = '#eab308';
            ctx.shadowColor = '#eab308';
            lineText = 'RTS';
          } else if (medState === 'BUSY_CTS') {
            ctx.strokeStyle = '#f97316';
            ctx.shadowColor = '#f97316';
            ctx.lineDashOffset = simTime / 20; // Reverse animation
            lineText = 'CTS';
          } else if (medState === 'BUSY_DATA') {
            ctx.strokeStyle = '#38bdf8';
            ctx.shadowColor = '#38bdf8';
            lineText = 'DATA';
          } else if (medState === 'BUSY_ACK') {
            ctx.strokeStyle = '#10b981';
            ctx.shadowColor = '#10b981';
            ctx.lineDashOffset = simTime / 20; // Reverse animation
            lineText = 'ACK';
          }
          
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.moveTo(fromPos.x, fromPos.y);
          ctx.lineTo(toPos.x, toPos.y);
          ctx.stroke();

          // Draw label on line
          const midX = (fromPos.x + toPos.x) / 2;
          const midY = (fromPos.y + toPos.y) / 2;
          ctx.setLineDash([]);
          ctx.shadowBlur = 0;
          ctx.fillStyle = ctx.strokeStyle;
          ctx.font = 'bold 16px Inter, sans-serif';
          ctx.textAlign = 'center';
          // Outline for better readability
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#0f172a';
          ctx.strokeText(lineText, midX, midY - 10);
          ctx.fillText(lineText, midX, midY - 10);
        }
      }
    }
    ctx.restore();

    // Draw Nodes
    ctx.save();
    sim.stations.forEach((st, i) => {
      if (i >= 3) return; // Only 3 nodes
      const pos = positions[i];

      let stateColor = '#64748b'; // IDLE
      if (['TRANSMITTING_RTS', 'TRANSMITTING_DATA'].includes(st.state)) stateColor = '#38bdf8';
      else if (['SEND_CTS', 'SEND_ACK'].includes(st.state)) stateColor = '#10b981';
      else if (['BACKOFF', 'WAITING_MEDIUM', 'DIFS_WAIT'].includes(st.state)) stateColor = '#eab308';
      else if (st.state === 'SUCCESS') stateColor = '#10b981';
      else if (st.state.startsWith('WAIT_SIFS')) stateColor = '#d97706';

      // Draw Range/Antenna Area
      if (['TRANSMITTING_RTS', 'TRANSMITTING_DATA', 'SEND_CTS', 'SEND_ACK'].includes(st.state)) {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 80 + Math.sin(simTime / 100) * 10, 0, Math.PI * 2);
        ctx.fillStyle = stateColor + '22'; // Transparent fill
        ctx.fill();
        ctx.strokeStyle = stateColor + '55';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Draw Node Box
      ctx.shadowColor = stateColor;
      ctx.shadowBlur = st.state !== 'IDLE' ? 15 : 0;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = stateColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Node Label
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 14px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(st.name, pos.x, pos.y - 45);

      // Node State Badge
      ctx.fillStyle = stateColor;
      ctx.font = '12px Inter, sans-serif';
      ctx.fillText(st.state, pos.x, pos.y + 5);

      // Backoff/Timer Info
      if (['BACKOFF', 'DIFS_WAIT', 'WAITING_MEDIUM'].includes(st.state)) {
        ctx.fillStyle = '#eab308';
        ctx.font = 'bold 11px monospace';
        if (st.state === 'BACKOFF') {
            ctx.fillText(`Backoff: ${st.backoffSlots}`, pos.x, pos.y + 50);
        } else if (st.state === 'DIFS_WAIT') {
            if (st.backoffSlots > 0) {
                 ctx.fillText(`DIFS (Next: ${st.backoffSlots})`, pos.x, pos.y + 50);
            } else {
                 ctx.fillText(`DIFS`, pos.x, pos.y + 50);
            }
        } else if (st.state === 'WAITING_MEDIUM') {
            if (st.backoffSlots > 0) {
                 ctx.fillText(`Paused: ${st.backoffSlots}`, pos.x, pos.y + 50);
            } else {
                 ctx.fillText(`Waiting`, pos.x, pos.y + 50);
            }
        }
      }
      
      // NAV (Network Allocation Vector) logic for third-party stations
      const currentSenderId = sim.medium.currentSender;
      const currentSenderNode = currentSenderId !== null ? sim.stations[currentSenderId] : null;
      const isThirdParty = currentSenderNode && st.id !== currentSenderNode.id && st.id !== currentSenderNode.targetId;

      if (medState !== 'IDLE' && isThirdParty) {
          ctx.fillStyle = '#ef4444';
          ctx.font = 'bold 11px monospace';
          ctx.fillText(`NAV Active`, pos.x, pos.y + 65);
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
