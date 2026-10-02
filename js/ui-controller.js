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
  const stepBtn = document.getElementById('stepBtn');
  const resetBtn = document.getElementById('resetBtn');
  const speedSlider = document.getElementById('speedSlider');
  const speedDisplay = document.getElementById('speedDisplay');
  const logContainer = document.getElementById('logContainer');
  const clearLogBtn = document.getElementById('clearLogBtn');

  // Stats Elements
  const statDelivered = document.getElementById('statDelivered');
  const statCollisions = document.getElementById('statCollisions');
  const statEfficiency = document.getElementById('statEfficiency');
  const statStatus = document.getElementById('statStatus');

  // Protocol control action containers
  const scenarioActionsContainer = document.getElementById('scenarioActions');
  const nodeButtonsContainer = document.getElementById('nodeButtonsContainer');
  const theoryNotesContainer = document.getElementById('theoryNotesContainer');

  // Initialize Simulator Engine & Canvas Renderer
  const engine = new SimEngine();
  const renderer = new SimRenderer(canvas);

  // Event logger utility
  const logMessage = (msg, level = 'info') => {
    if (!logContainer) return;
    const timeSec = (engine.simTime / 1000).toFixed(2);
    const entry = document.createElement('div');
    entry.className = `log-entry log-${level}`;

    const timeSpan = document.createElement('span');
    timeSpan.className = 'log-time';
    timeSpan.textContent = `[${timeSec}s]`;

    const textSpan = document.createElement('span');
    textSpan.className = 'log-text';
    textSpan.textContent = ` ${msg}`;

    entry.appendChild(timeSpan);
    entry.appendChild(textSpan);
    logContainer.appendChild(entry);
    logContainer.scrollTop = logContainer.scrollHeight;

    // Limit log entries to last 200 for smooth DOM performance
    while (logContainer.children.length > 200) {
      logContainer.removeChild(logContainer.firstChild);
    }
  };

  // Instantiate Protocols
  const csmaCd = new CsmaCdSimulator(logMessage);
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
  playPauseBtn.addEventListener('click', () => {
    if (engine.isRunning) {
      engine.pause();
      playPauseText.textContent = 'Play';
      playPauseIcon.textContent = '▶';
      playPauseBtn.classList.remove('btn-pause');
      playPauseBtn.classList.add('btn-play');
    } else {
      engine.start();
      playPauseText.textContent = 'Pause';
      playPauseIcon.textContent = '⏸';
      playPauseBtn.classList.remove('btn-play');
      playPauseBtn.classList.add('btn-pause');
    }
  });

  // Single Step Button
  stepBtn.addEventListener('click', () => {
    if (engine.isRunning) {
      engine.pause();
      playPauseText.textContent = 'Play';
      playPauseIcon.textContent = '▶';
    }
    engine.step(50);
  });

  // Reset Button
  resetBtn.addEventListener('click', () => {
    engine.reset();
    logMessage('System reset to initial state.', 'info');
  });

  // Speed Slider
  speedSlider.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    engine.setSpeed(val);
    speedDisplay.textContent = `${val}x`;
  });

  // Clear Logs
  clearLogBtn.addEventListener('click', () => {
    logContainer.innerHTML = '';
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
      // Scenario Presets
      scenarioActionsContainer.innerHTML = `
        <button id="btnForceCollision" class="action-btn btn-danger">
          💥 Trigger Simultaneous Collision (A & E)
        </button>
        <button id="btnBurstyCd" class="action-btn btn-warning">
          ⚡ Bursty Traffic (All Nodes Send)
        </button>
      `;

      document.getElementById('btnForceCollision').addEventListener('click', () => {
        csmaCd.forceSimultaneousCollision(0, 4);
      });
      document.getElementById('btnBurstyCd').addEventListener('click', () => {
        for (let i = 0; i < csmaCd.nodes.length; i++) {
          csmaCd.injectPacket(i);
        }
      });

      // Node Trigger Buttons
      csmaCd.nodes.forEach((node, idx) => {
        const btn = document.createElement('button');
        btn.className = 'node-action-btn';
        btn.textContent = `+ Send Frame from ${node.name}`;
        btn.addEventListener('click', () => csmaCd.injectPacket(idx));
        nodeButtonsContainer.appendChild(btn);
      });

      // Theory card
      theoryNotesContainer.innerHTML = `
        <div class="theory-card">
          <h4>CSMA/CD Mechanism (IEEE 802.3 / Slides 16–25, 41–48)</h4>
          <ul>
            <li><strong>1-Persistent Sensing:</strong> Node listens to bus; transmits immediately when channel is sensed idle.</li>
            <li><strong>Collision Detection (CD):</strong> Transceiver observes electrical signal mismatch on the cable during transmission.</li>
            <li><strong>JAM Signal:</strong> Sends 32–48 bit noise burst to ensure all nodes abort current frames.</li>
            <li><strong>Binary Exponential Backoff (BEB):</strong> After collision $m$, chooses $k \\in [0, 2^{\\min(m, 10)} - 1]$ slots of $2\\tau$.</li>
            <li><strong>Efficiency Formula (Slide 47):</strong> $W = \\frac{1}{1 + \\frac{2BLe}{cF}}$.</li>
          </ul>
        </div>
      `;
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

      // Theory card
      theoryNotesContainer.innerHTML = `
        <div class="theory-card">
          <h4>CSMA/CA Mechanism (IEEE 802.11 DCF / Slides 51–64)</h4>
          <ul>
            <li><strong>Hidden Terminal Problem (Slide 51-52):</strong> Nodes A & C cannot hear each other but both send to AP B.</li>
            <li><strong>SIFS vs DIFS:</strong> High-priority control frames (RTS, CTS, ACK) wait short SIFS; regular data waits longer DIFS.</li>
            <li><strong>Virtual Carrier Sense (NAV):</strong> CTS duration field reserves medium. Overhearing nodes set NAV timer to defer transmissions.</li>
            <li><strong>Fairness Backoff Freeze (Slide 60-61):</strong> When channel becomes busy, backoff countdown pauses, resuming after DIFS when idle.</li>
          </ul>
        </div>
      `;
    } else if (proto === 'bitmap') {
      // Bitmap Scenarios
      scenarioActionsContainer.innerHTML = `
        <button id="btnSlidePreset" class="action-btn btn-primary">
          📖 Load Slide 27 Pattern (S1, S3, S6)
        </button>
        <button id="btnFullLoadBitmap" class="action-btn btn-success">
          🚀 High Load (All 8 Stations Ready)
        </button>
      `;

      document.getElementById('btnSlidePreset').addEventListener('click', () => {
        bitmap.setSlidePreset();
      });
      document.getElementById('btnFullLoadBitmap').addEventListener('click', () => {
        bitmap.setFullLoadPreset();
      });

      // Station Toggles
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

      // Theory card
      theoryNotesContainer.innerHTML = `
        <div class="theory-card">
          <h4>Basic Bitmap Protocol (Collision-Free MAC / Slides 26–30)</h4>
          <ul>
            <li><strong>Phase 1 - Reservation:</strong> $N$ contention bit-slots. Station $i$ broadcasts $1$ if ready, $0$ otherwise.</li>
            <li><strong>Phase 2 - Data Transmission:</strong> Stations that announced $1$ transmit in strict numeric order.</li>
            <li><strong>Zero Data Collisions:</strong> Reservations eliminate collisions completely!</li>
            <li><strong>Slide 29 Efficiency:</strong> Low load $\\eta = \\frac{d}{d + N}$ vs Heavy load $\\eta = \\frac{d}{d + 1}$.</li>
          </ul>
        </div>
      `;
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
      statEfficiency.textContent = `${m.efficiencyPct}%`;
      statStatus.textContent = m.channelState;
      statStatus.className = `stat-val badge-${m.channelState.toLowerCase()}`;
    } else if (proto.name === 'CSMA/CA') {
      statDelivered.textContent = m.totalSuccessful;
      statCollisions.textContent = m.totalCollisions;
      statEfficiency.textContent = m.rtsCtsMode;
      statStatus.textContent = `ACKs: ${m.ackSent} | NAV: ${m.navBlocks}`;
      statStatus.className = 'stat-val';
    } else if (proto.name === 'Basic Bitmap Protocol') {
      statDelivered.textContent = m.totalDelivered;
      statCollisions.textContent = `${m.collisions} (Guaranteed Zero)`;
      statEfficiency.textContent = `${m.actualEfficiencyPct}%`;
      statStatus.textContent = `Phase: ${m.phase}`;
      statStatus.className = 'stat-val';
    }
  }

  // Initial UI Render
  renderProtocolControls('csmacd');
  updateDashboardStats();
});
