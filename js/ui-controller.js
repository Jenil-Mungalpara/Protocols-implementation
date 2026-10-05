/**
 * ui-controller.js
 * Ties DOM interactions, simulation lifecycle, event logger, and metrics cards
 */

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const canvas = document.getElementById('simCanvas');
  const playPauseBtn = document.getElementById('playPauseBtn');
  const playPauseIcon = document.getElementById('playPauseIcon');
  const playPauseText = document.getElementById('playPauseText');

  const speedSlider = document.getElementById('speedSlider');
  const speedDisplay = document.getElementById('speedDisplay');


  // Stats Elements
  const statDelivered = document.getElementById('statDelivered');
  const statCollisions = document.getElementById('statCollisions');

  const statStatus = document.getElementById('statStatus');

  // Protocol control action containers
  const scenarioActionsContainer = document.getElementById('scenarioActions');
  const nodeButtonsContainer = document.getElementById('nodeButtonsContainer');


  // Initialize Simulator Engine & Canvas Renderer
  const engine = new SimEngine();
  const renderer = new SimRenderer(canvas);

  // Logger (no-op, log panel removed)
  const logMessage = () => { };

  // Instantiate Protocols
  const csmaCd = new CsmaCdSimulator();
  const csmaCa = new CsmaCaSimulator(logMessage);
  const bitmap = new BitmapSimulator(logMessage);

  // Default active protocol
  engine.setProtocol(csmaCd);

  // Subscribe renderer to engine ticks
  engine.subscribe((event) => {
    if (event.type === 'render' || event.type === 'step') {
      renderer.render(engine);
      updateDashboardStats();
    }
  });

  // Start engine render loop
  engine.start();

  // Play / Pause Button Listener
  if (playPauseBtn) {
    playPauseBtn.addEventListener('click', () => {
      if (engine.isRunning) {
        engine.pause();
        if (playPauseText) playPauseText.textContent = 'Play';
        if (playPauseIcon) playPauseIcon.textContent = '▶';
        playPauseBtn.classList.remove('btn-pause');
        playPauseBtn.classList.add('btn-play');
      } else {
        engine.start();
        if (playPauseText) playPauseText.textContent = 'Pause';
        if (playPauseIcon) playPauseIcon.textContent = '⏸';
        playPauseBtn.classList.remove('btn-play');
        playPauseBtn.classList.add('btn-pause');
      }
    });
  }



  // Speed Slider
  speedSlider.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    engine.setSpeed(val);
    speedDisplay.textContent = `${val}x`;
  });



  // Tab Switching
  const tabs = document.querySelectorAll('.proto-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const proto = tab.dataset.protocol;
      switchProtocol(proto);
    });
  });

  function switchProtocol(proto) {
    if (proto === 'csmacd') {
      engine.setProtocol(csmaCd);
    } else if (proto === 'csmaca') {
      engine.setProtocol(csmaCa);
    } else if (proto === 'bitmap') {
      engine.setProtocol(bitmap);
    }
    renderProtocolControls(proto);
    updateDashboardStats();
    renderer.render(engine);
  }

  // Render protocol-specific buttons, node triggers, and theory notes
  function renderProtocolControls(proto) {
    scenarioActionsContainer.innerHTML = '';
    nodeButtonsContainer.innerHTML = '';

    if (proto === 'csmacd') {
      // No scenario presets — manual send only

      // Node Trigger Buttons
      csmaCd.nodes.forEach((node, idx) => {
        const btn = document.createElement('button');
        btn.className = 'node-action-btn';
        btn.textContent = `+ Send Frame from ${node.name}`;
        btn.addEventListener('click', () => csmaCd.injectPacket(idx));
        nodeButtonsContainer.appendChild(btn);
      });


    } else if (proto === 'csmaca') {
      // CSMA/CA Scenarios
      scenarioActionsContainer.innerHTML = `
        <button id="btnHiddenNoRts" class="action-btn btn-danger">
          ❌ Hidden Terminal Collision (RTS/CTS OFF)
        </button>
        <button id="btnHiddenWithRts" class="action-btn btn-success">
          🛡️ Hidden Terminal Solved (RTS/CTS ON)
        </button>
        <button id="btnToggleRts" class="action-btn btn-outline">
          ${csmaCa.rtsCtsEnabled ? 'Disable RTS/CTS' : 'Enable RTS/CTS'}
        </button>
      `;

      document.getElementById('btnHiddenNoRts').addEventListener('click', () => {
        csmaCa.triggerHiddenTerminalScenario(false);
        renderProtocolControls('csmaca');
      });
      document.getElementById('btnHiddenWithRts').addEventListener('click', () => {
        csmaCa.triggerHiddenTerminalScenario(true);
        renderProtocolControls('csmaca');
      });
      document.getElementById('btnToggleRts').addEventListener('click', () => {
        csmaCa.toggleRtsCts();
        renderProtocolControls('csmaca');
      });

      // Node Trigger Buttons
      const btnA = document.createElement('button');
      btnA.className = 'node-action-btn';
      btnA.textContent = '+ Send Frame from Node A';
      btnA.addEventListener('click', () => csmaCa.injectPacket(0));

      const btnC = document.createElement('button');
      btnC.className = 'node-action-btn';
      btnC.textContent = '+ Send Frame from Node C (Hidden)';
      btnC.addEventListener('click', () => csmaCa.injectPacket(2));

      nodeButtonsContainer.appendChild(btnA);
      nodeButtonsContainer.appendChild(btnC);


    } else if (proto === 'bitmap') {
      scenarioActionsContainer.innerHTML = `
        <button id="btnStartContention" class="action-btn btn-primary">
          ▶ Start Contention Period (4s)
        </button>
        <button id="btnFullLoadBitmap" class="action-btn btn-success">
          🚀 High Load (All 8 Stations Ready)
        </button>
      `;

      document.getElementById('btnStartContention').addEventListener('click', () => {
        if (bitmap.phase === 'IDLE') {
          bitmap.startContention();
        }
      });

      document.getElementById('btnFullLoadBitmap').addEventListener('click', () => {
        bitmap.setFullLoadPreset();
        refreshBitmapStationButtons();
      });

      function refreshBitmapStationButtons() {
        nodeButtonsContainer.innerHTML = '';
        bitmap.stations.forEach((st, idx) => {
          const btn = document.createElement('button');
          btn.className = `node-action-btn ${st.hasFrame ? 'active-st' : ''}`;
          btn.textContent = `${st.name}: ${st.hasFrame ? 'Frame Queued [1]' : 'Idle [0]'}`;
          btn.addEventListener('click', () => {
            bitmap.toggleStationReady(idx);
            btn.className = `node-action-btn ${st.hasFrame ? 'active-st' : ''}`;
            btn.textContent = `${st.name}: ${st.hasFrame ? 'Frame Queued [1]' : 'Idle [0]'}`;
          });
          nodeButtonsContainer.appendChild(btn);
        });
      }
      refreshBitmapStationButtons();

      // Update button states based on current phase
      if (window._bitmapPhaseInterval) clearInterval(window._bitmapPhaseInterval);
      window._bitmapPhaseInterval = setInterval(() => {
        const btn = document.getElementById('btnStartContention');
        if (!btn) { clearInterval(window._bitmapPhaseInterval); return; }
        if (bitmap.phase === 'IDLE') {
          btn.textContent = '▶ Start Contention Period (4s)';
          btn.className = 'action-btn btn-primary';
          btn.disabled = false;
        } else if (bitmap.phase === 'RESERVATION') {
          btn.textContent = `⏳ Contention: ${(bitmap.contentionTimer / 1000).toFixed(1)}s remaining`;
          btn.className = 'action-btn btn-danger';
          btn.disabled = true;
        } else if (bitmap.phase === 'TRANSMISSION') {
          btn.textContent = '📡 Transmitting...';
          btn.className = 'action-btn btn-success';
          btn.disabled = true;
        }
        // Refresh station button labels
        const stBtns = nodeButtonsContainer.querySelectorAll('.node-action-btn');
        stBtns.forEach((b, idx) => {
          const st = bitmap.stations[idx];
          if (st) {
            b.className = `node-action-btn ${st.hasFrame ? 'active-st' : ''}`;
            b.textContent = `${st.name}: ${st.hasFrame ? 'Frame Queued [1]' : 'Idle [0]'}`;
          }
        });
      }, 200);
    }
  }

  // Dashboard Metrics Update
  function updateDashboardStats() {
    const proto = engine.activeProtocol;
    if (!proto) return;

    const m = proto.getMetrics();
    if (proto.name === 'CSMA/CD') {
      statDelivered.textContent = m.totalSuccessful;
      statCollisions.textContent = m.totalCollisions;
      statStatus.textContent = m.channelState;
      statStatus.className = `stat-val badge-${m.channelState.toLowerCase()}`;
    } else if (proto.name === 'CSMA/CA') {
      statDelivered.textContent = m.totalSuccessful;
      statCollisions.textContent = m.totalCollisions;
      statStatus.textContent = `ACKs: ${m.ackSent} | NAV: ${m.navBlocks}`;
      statStatus.className = 'stat-val';
    } else if (proto.name === 'Basic Bitmap Protocol') {
      statDelivered.textContent = m.totalDelivered;
      statCollisions.textContent = `${m.collisions} (Guaranteed Zero)`;
      statStatus.textContent = `Phase: ${m.phase}`;
      statStatus.className = 'stat-val';
    }
  }

  // Initial UI Render
  renderProtocolControls('csmacd');
  updateDashboardStats();
});
