/**
 * ui-controller.js
 * Ties DOM interactions, simulation lifecycle, event logger, and metrics cards
 */

document.addEventListener('DOMContentLoaded', () => {
  const byId = id => document.getElementById(id);
  const engine = new SimEngine(), renderer = new SimRenderer(byId('simCanvas'));
  const logMsg = () => {};
  const csmaCd = new CsmaCdSimulator(), csmaCa = new CsmaCaSimulator(logMsg), bitmap = new BitmapSimulator(logMsg);
  
  engine.setProtocol(csmaCd);
  engine.subscribe(e => {
    if (e.type === 'render' || e.type === 'step') {
      renderer.render(engine);
      updateDashboardStats();
    }
  });
  engine.start();

  const ppBtn = byId('playPauseBtn'), ppText = byId('playPauseText'), ppIcon = byId('playPauseIcon');
  if (ppBtn) {
    ppBtn.addEventListener('click', () => {
      engine.isRunning ? engine.pause() : engine.start();
      const run = engine.isRunning;
      if (ppText) ppText.textContent = run ? 'Pause' : 'Play';
      if (ppIcon) ppIcon.textContent = run ? '⏸' : '▶';
      ppBtn.className = run ? 'btn-pause' : 'btn-play';
    });
  }

  byId('speedSlider').addEventListener('input', e => {
    engine.setSpeed(parseFloat(e.target.value));
    byId('speedDisplay').textContent = `${e.target.value}x`;
  });

  const tabs = document.querySelectorAll('.proto-tab');
  tabs.forEach(t => t.addEventListener('click', () => {
    tabs.forEach(tab => tab.classList.remove('active'));
    t.classList.add('active');
    const p = t.dataset.protocol;
    engine.setProtocol({ csmacd: csmaCd, csmaca: csmaCa, bitmap: bitmap }[p]);
    renderProtocolControls(p);
    updateDashboardStats();
    renderer.render(engine);
  }));

  const scnt = byId('scenarioActions'), ncnt = byId('nodeButtonsContainer');

  function renderProtocolControls(p) {
    scnt.innerHTML = ''; ncnt.innerHTML = '';
    if (p === 'csmacd') {
      csmaCd.nodes.forEach((n, i) => {
        const b = document.createElement('button');
        b.className = 'node-action-btn'; b.textContent = `+ Send Frame from ${n.name}`;
        b.onclick = () => csmaCd.injectPacket(i);
        ncnt.appendChild(b);
      });
    } else if (p === 'csmaca') {
      scnt.innerHTML = `<div style="display:flex;flex-direction:column;gap:12px;margin:0 auto 16px auto;width:100%;max-width:500px;">` + 
        [0, 1, 2].map(i => `<div style="display:flex;gap:12px;align-items:center;background:var(--bg-page);padding:8px 14px;border-radius:8px;border:1px solid var(--border-color);">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:700;color:var(--text-main);flex:1;">
            <input type="checkbox" id="chkSendCa_${i}" style="width:18px;height:18px;accent-color:#6366f1;cursor:pointer;"> Transmit from Node ${i + 1}
          </label><span style="color:var(--text-muted);font-size:14px;font-weight:600;">to</span>
          <select id="selRecvCa_${i}" style="background:#fff;color:var(--text-main);padding:6px;border-radius:4px;border:1px solid var(--border-color);font-size:14px;font-weight:600;outline:none;min-width:80px;">
            ${[0, 1, 2].map(r => r !== i ? `<option value="${r}">Node ${r + 1}</option>` : '').join('')}
          </select></div>`).join('') +
        `</div><div style="display:flex;gap:16px;align-items:center;justify-content:center;margin:0 auto;width:100%;max-width:500px;">
          <button id="btnSendCustomCa" class="action-btn btn-primary" style="padding:10px 24px;font-size:1rem;">▶ SEND DATA</button>
          <button id="btnResetCa" class="action-btn btn-danger">Reset Simulation</button>
        </div>`;
      byId('btnSendCustomCa').onclick = () => [0, 1, 2].forEach(i => {
        const c = byId(`chkSendCa_${i}`);
        if (c?.checked) { csmaCa.injectPacket(i, parseInt(byId(`selRecvCa_${i}`).value)); c.checked = false; }
      });
      byId('btnResetCa').onclick = () => csmaCa.reset();
    } else if (p === 'bitmap') {
      scnt.innerHTML = `<button id="btnStartContention" class="action-btn btn-primary">▶ Start Contention Period (4s)</button>
        <button id="btnFullLoadBitmap" class="action-btn btn-success">🚀 High Load (All 8 Stations Ready)</button>`;
      
      const refreshBtns = () => {
        ncnt.innerHTML = '';
        bitmap.stations.forEach((st, i) => {
          const b = document.createElement('button');
          b.className = `node-action-btn ${st.hasFrame ? 'active-st' : ''}`;
          b.textContent = `${st.name}: ${st.hasFrame ? 'Frame Queued [1]' : 'Idle [0]'}`;
          b.onclick = () => { bitmap.toggleStationReady(i); refreshBtns(); };
          ncnt.appendChild(b);
        });
      };
      
      byId('btnStartContention').onclick = () => bitmap.phase === 'IDLE' && bitmap.startContention();
      byId('btnFullLoadBitmap').onclick = () => { bitmap.setFullLoadPreset(); refreshBtns(); };
      refreshBtns();

      clearInterval(window._bitmapPhaseInterval);
      window._bitmapPhaseInterval = setInterval(() => {
        const b = byId('btnStartContention');
        if (!b) return clearInterval(window._bitmapPhaseInterval);
        b.textContent = bitmap.phase === 'IDLE' ? '▶ Start Contention Period (4s)' : bitmap.phase === 'RESERVATION' ? `⏳ Contention: ${(bitmap.contentionTimer/1000).toFixed(1)}s remaining` : '📡 Transmitting...';
        b.className = bitmap.phase === 'IDLE' ? 'action-btn btn-primary' : bitmap.phase === 'RESERVATION' ? 'action-btn btn-danger' : 'action-btn btn-success';
        b.disabled = bitmap.phase !== 'IDLE';
        ncnt.querySelectorAll('.node-action-btn').forEach((btn, i) => {
          const st = bitmap.stations[i];
          if (st) { btn.className = `node-action-btn ${st.hasFrame ? 'active-st' : ''}`; btn.textContent = `${st.name}: ${st.hasFrame ? 'Frame Queued [1]' : 'Idle [0]'}`; }
        });
      }, 200);
    }
  }

  function updateDashboardStats() {
    const p = engine.activeProtocol;
    if (!p) return;
    const m = p.getMetrics();
    byId('statDelivered').textContent = m.totalSuccessful ?? m.totalDelivered ?? 0;
    const col = byId('statCollisions'), stat = byId('statStatus');
    
    if (p.name === 'CSMA/CD') {
      col.textContent = m.totalCollisions;
      stat.textContent = m.channelState;
      stat.className = `stat-val badge-${m.channelState.toLowerCase()}`;
    } else if (p.name === 'CSMA/CA') {
      col.textContent = m.totalCollisions;
      stat.textContent = `${m.channelState} (${m.activePhase || 'FREE'})`;
      stat.className = 'stat-val';
    } else {
      col.textContent = `${m.collisions} (Guaranteed Zero)`;
      stat.textContent = `Phase: ${m.phase}`;
      stat.className = 'stat-val';
    }
  }

  renderProtocolControls('csmacd');
  updateDashboardStats();
});
