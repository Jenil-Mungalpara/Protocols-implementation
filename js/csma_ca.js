/**
 * csma_ca.js
 * Implementation of CSMA/CA (Carrier Sense Multiple Access with Collision Avoidance)
 * Aligned with IEEE 802.11 DCF, Inter-Frame Spaces (DIFS/SIFS), NAV, RTS/CTS & Hidden Terminal (Slides 51–64)
 */

class CsmaCaSimulator {
  constructor(logger) {
    this.name = 'CSMA/CA';
    this.logger = logger || console.log;

    // Timing parameters in simulation milliseconds
    this.slotTime = 80;       // Slot duration for backoff countdown
    this.sifsTime = 120;      // Short Interframe Space
    this.difsTime = 280;      // DCF Interframe Space (DIFS > SIFS)
    this.rtsDuration = 200;   // RTS transmission time
    this.ctsDuration = 200;   // CTS transmission time
    this.dataDuration = 900;  // DATA packet transmission time
    this.ackDuration = 180;   // ACK transmission time
    this.cwMin = 7;           // Contention window initial slots
    this.cwMax = 63;          // Max contention window

    // Topology: Node A (Sender 1), Node B (AP / Receiver), Node C (Sender 2 - Hidden Terminal), Node D (Optional)
    // Transmission range: 350 units.
    // Distance A to B: 240 (Within range).
    // Distance C to B: 240 (Within range).
    // Distance A to C: 480 (OUT OF RANGE! They cannot hear each other = Hidden Terminal Problem!)
    this.nodes = [];
    this.radioWaves = []; // Visual animated expanding wireless packets

    this.rtsCtsEnabled = true; // Toggle for RTS/CTS mechanism

    // Metrics
    this.stats = {
      totalGenerated: 0,
      totalSuccessful: 0,
      totalCollisions: 0,
      rtsSent: 0,
      ctsSent: 0,
      ackSent: 0,
      navBlocks: 0,
      totalSimulationTime: 0
    };

    this.init();
  }

  init() {
    // Node definitions for 802.11 Hidden Terminal topology
    this.nodes = [
      {
        id: 0,
        name: 'Node A (Sender 1)',
        shortName: 'A',
        x: 200,
        y: 220,
        range: 280,
        role: 'SENDER',
        targetId: 1, // Target AP (Node B)
        state: 'IDLE', // IDLE, WAIT_DIFS, BACKOFF, SEND_RTS, WAIT_CTS, SEND_DATA, WAIT_ACK, SUCCESS
        queue: 0,
        cw: this.cwMin,
        backoffSlots: 0,
        difsTimer: 0,
        timer: 0,
        navTimer: 0,
        isFrozen: false,
        activePacket: null,
        color: '#38bdf8'
      },
      {
        id: 1,
        name: 'Node B (AP / Receiver)',
        shortName: 'B',
        x: 500,
        y: 220,
        range: 300,
        role: 'RECEIVER',
        targetId: null,
        state: 'IDLE', // IDLE, RX_RTS, WAIT_SIFS_CTS, SEND_CTS, RX_DATA, WAIT_SIFS_ACK, SEND_ACK
        queue: 0,
        cw: this.cwMin,
        backoffSlots: 0,
        difsTimer: 0,
        timer: 0,
        navTimer: 0,
        isFrozen: false,
        activePacket: null,
        color: '#10b981',
        rxBuffer: [] // Active packets currently reaching B
      },
      {
        id: 2,
        name: 'Node C (Sender 2 - Hidden)',
        shortName: 'C',
        x: 800,
        y: 220,
        range: 280,
        role: 'SENDER',
        targetId: 1, // Target AP (Node B)
        state: 'IDLE',
        queue: 0,
        cw: this.cwMin,
        backoffSlots: 0,
        difsTimer: 0,
        timer: 0,
        navTimer: 0,
        isFrozen: false,
        activePacket: null,
        color: '#f59e0b'
      }
    ];

    this.radioWaves = [];
    this.resetStats();
  }

  reset() {
    this.init();
    this.logger('CSMA/CA: Simulation reset to initial state.', 'info');
  }

  resetStats() {
    this.stats = {
      totalGenerated: 0,
      totalSuccessful: 0,
      totalCollisions: 0,
      rtsSent: 0,
      ctsSent: 0,
      ackSent: 0,
      navBlocks: 0,
      totalSimulationTime: 0
    };
  }

  toggleRtsCts(enabled) {
    this.rtsCtsEnabled = enabled !== undefined ? enabled : !this.rtsCtsEnabled;
    this.logger(`CSMA/CA: RTS/CTS virtual sensing ${this.rtsCtsEnabled ? 'ENABLED' : 'DISABLED'}.`, 'info');
  }

  injectPacket(nodeId) {
    const node = this.nodes[nodeId];
    if (!node || node.role !== 'SENDER') return;
    node.queue += 1;
    this.stats.totalGenerated += 1;
    this.logger(`[${node.name}] Queued new transmission frame for Access Point. Queue: ${node.queue}`, 'info');

    if (node.state === 'IDLE') {
      node.state = 'WAIT_DIFS';
      node.difsTimer = this.difsTime;
    }
  }

  // Classic Hidden Terminal Scenario Demonstration (Slide 52)
  triggerHiddenTerminalScenario(enableRtsCts = false) {
    this.rtsCtsEnabled = enableRtsCts;
    this.logger(`\n==== SCENARIO: Hidden Terminal Demo (RTS/CTS ${enableRtsCts ? 'ON' : 'OFF'}) ====`, 'warn');
    this.logger(`Station A and Station C are hidden from each other (distance > range). Both send to B.`, 'warn');

    // Reset current active states of senders
    const nodeA = this.nodes[0];
    const nodeC = this.nodes[2];

    nodeA.queue = 1;
    nodeC.queue = 1;
    this.stats.totalGenerated += 2;

    nodeA.state = 'WAIT_DIFS';
    nodeA.difsTimer = this.difsTime;
    nodeA.backoffSlots = 0; // Transmit immediately after DIFS to trigger concurrent collision

    nodeC.state = 'WAIT_DIFS';
    nodeC.difsTimer = this.difsTime;
    nodeC.backoffSlots = 0;
  }

  // Check if two nodes can physically hear each other's radio waves
  inRadioRange(node1, node2) {
    const dx = node1.x - node2.x;
    const dy = node1.y - node2.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    return dist <= node1.range;
  }

  // Physical carrier sense: Is any transmitter within radio range currently radiating?
  sensePhysicalCarrier(node) {
    for (const wave of this.radioWaves) {
      if (wave.active && wave.senderId !== node.id) {
        const sender = this.nodes[wave.senderId];
        if (this.inRadioRange(sender, node)) {
          return true;
        }
      }
    }
    return false;
  }

  // Virtual carrier sensing: Is NAV countdown active?
  isVirtualCarrierBusy(node) {
    return node.navTimer > 0;
  }

  step(deltaMs, simTime) {
    this.stats.totalSimulationTime += deltaMs;

    // 1. Advance radio wave expansions on screen
    for (const wave of this.radioWaves) {
      wave.radius = Math.min(wave.maxRadius, wave.radius + (wave.maxRadius / (wave.duration / deltaMs)));
      wave.remainingDuration -= deltaMs;
      if (wave.remainingDuration <= 0) {
        wave.active = false;
      }
    }
    this.radioWaves = this.radioWaves.filter(w => w.active || w.radius < w.maxRadius);

    // 2. Decrement NAV timers (Virtual Carrier Sense) for all nodes
    for (const node of this.nodes) {
      if (node.navTimer > 0) {
        node.navTimer = Math.max(0, node.navTimer - deltaMs);
      }
    }

    // 3. Process each node
    this.updateReceiver(this.nodes[1], deltaMs, simTime);
    this.updateSender(this.nodes[0], deltaMs, simTime);
    this.updateSender(this.nodes[2], deltaMs, simTime);
  }

  // SENDER (Node A & Node C) State Machine
  updateSender(node, deltaMs, simTime) {
    const mediumBusy = this.sensePhysicalCarrier(node) || this.isVirtualCarrierBusy(node);

    switch (node.state) {
      case 'IDLE':
        if (node.queue > 0) {
          node.state = 'WAIT_DIFS';
          node.difsTimer = this.difsTime;
        }
        break;

      case 'WAIT_DIFS': {
        if (mediumBusy) {
          // Channel is busy or NAV active: reset DIFS waiting
          node.difsTimer = this.difsTime;
        } else {
          node.difsTimer -= deltaMs;
          if (node.difsTimer <= 0) {
            // DIFS complete! If backoff is needed, start backoff; otherwise send
            if (node.backoffSlots <= 0) {
              node.backoffSlots = Math.floor(Math.random() * (node.cw + 1));
            }
            node.state = 'BACKOFF';
            this.logger(`[${node.name}] Medium free for DIFS (${this.difsTime}ms). Contention backoff initialized: ${node.backoffSlots} slots.`, 'info');
          }
        }
        break;
      }

      case 'BACKOFF': {
        // Slide 60 & 61: If medium becomes busy, backoff timer FREEZES (fairness)
        if (mediumBusy) {
          node.isFrozen = true;
          // While medium is busy, backoff does not decrement
        } else {
          // Channel is idle: unfreeze and count down
          node.isFrozen = false;
          node.timer = (node.timer || 0) + deltaMs;
          if (node.timer >= this.slotTime) {
            node.timer -= this.slotTime;
            node.backoffSlots -= 1;

            if (node.backoffSlots <= 0) {
              // Backoff reached zero! Transmit!
              node.timer = 0;
              if (this.rtsCtsEnabled) {
                // RTS/CTS Mode (Slide 63)
                node.state = 'SEND_RTS';
                node.timer = this.rtsDuration;
                this.emitWave(node, 'RTS', this.rtsDuration, '#818cf8');
                this.stats.rtsSent += 1;
                this.logger(`[${node.name}] Backoff finished. Sending RTS to ${this.nodes[node.targetId].shortName} (reserving medium).`, 'info');
              } else {
                // Basic Access Mode (Slide 62)
                node.state = 'SEND_DATA';
                node.timer = this.dataDuration;
                this.emitWave(node, 'DATA', this.dataDuration, node.color);
                this.logger(`[${node.name}] Backoff finished. Sending DATA frame directly to ${this.nodes[node.targetId].shortName}.`, 'info');
              }
            }
          }
        }
        break;
      }

      case 'SEND_RTS': {
        node.timer -= deltaMs;
        if (node.timer <= 0) {
          node.state = 'WAIT_CTS';
          node.timer = this.sifsTime + this.ctsDuration + 300; // Timeout for CTS
          this.logger(`[${node.name}] RTS transmission completed. Waiting for CTS...`, 'info');
        }
        break;
      }

      case 'WAIT_CTS': {
        node.timer -= deltaMs;
        // Checked in wave reception if CTS arrives
        if (node.timer <= 0) {
          // CTS Timeout! Collision on RTS or receiver busy!
          this.stats.totalCollisions += 1;
          node.cw = Math.min(this.cwMax, (node.cw + 1) * 2 - 1);
          node.backoffSlots = Math.floor(Math.random() * (node.cw + 1));
          node.state = 'WAIT_DIFS';
          node.difsTimer = this.difsTime;
          this.logger(`[${node.name}] ⚠️ CTS Timeout! RTS collided. Doubled CW to ${node.cw}. Backoff chosen: ${node.backoffSlots} slots.`, 'warn');
        }
        break;
      }

      case 'SEND_DATA': {
        node.timer -= deltaMs;
        if (node.timer <= 0) {
          node.state = 'WAIT_ACK';
          node.timer = this.sifsTime + this.ackDuration + 400; // Timeout for ACK
          this.logger(`[${node.name}] DATA frame sent. Awaiting SIFS + ACK...`, 'info');
        }
        break;
      }

      case 'WAIT_ACK': {
        node.timer -= deltaMs;
        if (node.timer <= 0) {
          // ACK Timeout! Collision occurred at receiver!
          this.stats.totalCollisions += 1;
          node.cw = Math.min(this.cwMax, (node.cw + 1) * 2 - 1);
          node.backoffSlots = Math.floor(Math.random() * (node.cw + 1));
          node.state = 'WAIT_DIFS';
          node.difsTimer = this.difsTime;
          this.logger(`[${node.name}] 💥 ACK Timeout! Frame collided at receiver. Re-entering backoff (CW=${node.cw}).`, 'error');
        }
        break;
      }

      case 'SUCCESS': {
        node.timer -= deltaMs;
        if (node.timer <= 0) {
          node.state = node.queue > 0 ? 'WAIT_DIFS' : 'IDLE';
          node.difsTimer = this.difsTime;
        }
        break;
      }
    }
  }

  // RECEIVER / AP (Node B) State Machine
  updateReceiver(node, deltaMs, simTime) {
    // Check incoming active radio waves reaching Receiver B
    const activeReachingB = this.radioWaves.filter(w => {
      if (!w.active) return false;
      const sender = this.nodes[w.senderId];
      return this.inRadioRange(sender, node) && w.senderId !== node.id;
    });

    // Detect concurrent collision at receiver B (Hidden Terminal without RTS/CTS!)
    if (activeReachingB.length > 1) {
      if (!node.collisionActive) {
        node.collisionActive = true;
        this.stats.totalCollisions += 1;
        this.logger(`[${node.name}] 💥 COLLISION AT RECEIVER! Concurrent signals overlapping from senders (${activeReachingB.map(w => this.nodes[w.senderId].shortName).join(' & ')}). Packets corrupted!`, 'error');
      }
      return;
    } else {
      node.collisionActive = false;
    }

    switch (node.state) {
      case 'IDLE': {
        if (activeReachingB.length === 1) {
          const incoming = activeReachingB[0];
          if (incoming.type === 'RTS') {
            node.state = 'WAIT_SIFS_CTS';
            node.pendingSenderId = incoming.senderId;
            node.timer = this.sifsTime; // Wait SIFS before CTS (Slide 63)
            this.logger(`[${node.name}] Received clean RTS from ${this.nodes[incoming.senderId].shortName}. SIFS delay (${this.sifsTime}ms) before CTS.`, 'info');
          } else if (incoming.type === 'DATA') {
            node.state = 'RX_DATA';
            node.pendingSenderId = incoming.senderId;
            node.timer = this.dataDuration;
            this.logger(`[${node.name}] Receiving DATA packet from ${this.nodes[incoming.senderId].shortName}...`, 'info');
          }
        }
        break;
      }

      case 'WAIT_SIFS_CTS': {
        node.timer -= deltaMs;
        if (node.timer <= 0) {
          // Send CTS with reservation duration
          node.state = 'SEND_CTS';
          node.timer = this.ctsDuration;
          this.emitWave(node, 'CTS', this.ctsDuration, '#ec4899');
          this.stats.ctsSent += 1;
          this.logger(`[${node.name}] Broadcasting CTS to ${this.nodes[node.pendingSenderId].shortName}. Overhearing nodes will set NAV!`, 'info');

          // Notify sender and other nodes
          const sender = this.nodes[node.pendingSenderId];
          sender.state = 'SEND_DATA';
          sender.timer = this.dataDuration;

          // Virtual carrier sensing: Set NAV for hidden terminals (e.g. Node C receives B's CTS!)
          const totalNavDuration = this.sifsTime + this.dataDuration + this.sifsTime + this.ackDuration;
          for (const other of this.nodes) {
            if (other.id !== node.id && other.id !== sender.id) {
              if (this.inRadioRange(node, other)) {
                other.navTimer = totalNavDuration;
                this.stats.navBlocks += 1;
                this.logger(`[${other.name}] 🛡️ Read CTS reservation duration! Set NAV = ${totalNavDuration}ms (Virtual Carrier Sense Deferral).`, 'warn');
              }
            }
          }

          // Trigger sender's DATA wave
          setTimeout(() => {
            this.emitWave(sender, 'DATA', this.dataDuration, sender.color);
          }, this.sifsTime);
        }
        break;
      }

      case 'SEND_CTS': {
        node.timer -= deltaMs;
        if (node.timer <= 0) {
          node.state = 'IDLE';
        }
        break;
      }

      case 'RX_DATA': {
        node.timer -= deltaMs;
        if (node.timer <= 0) {
          // Successfully received DATA! Wait SIFS, then reply with ACK
          node.state = 'WAIT_SIFS_ACK';
          node.timer = this.sifsTime;
          this.logger(`[${node.name}] DATA frame received without CRC error. SIFS before sending ACK.`, 'info');
        }
        break;
      }

      case 'WAIT_SIFS_ACK': {
        node.timer -= deltaMs;
        if (node.timer <= 0) {
          node.state = 'SEND_ACK';
          node.timer = this.ackDuration;
          this.emitWave(node, 'ACK', this.ackDuration, '#10b981');
          this.stats.ackSent += 1;
          this.logger(`[${node.name}] Sent ACK to sender. Transmission successfully completed!`, 'success');

          // Mark sender success
          if (node.pendingSenderId !== null && this.nodes[node.pendingSenderId]) {
            const sender = this.nodes[node.pendingSenderId];
            sender.state = 'SUCCESS';
            sender.timer = 500;
            sender.queue = Math.max(0, sender.queue - 1);
            sender.cw = this.cwMin; // Reset CW after success
            this.stats.totalSuccessful += 1;
          }
        }
        break;
      }

      case 'SEND_ACK': {
        node.timer -= deltaMs;
        if (node.timer <= 0) {
          node.state = 'IDLE';
          node.pendingSenderId = null;
        }
        break;
      }
    }
  }

  // Radiate a wireless transmission wave from node
  emitWave(node, type, duration, color) {
    const wave = {
      id: 'wave_' + Math.random().toString(36).substr(2, 9),
      senderId: node.id,
      x: node.x,
      y: node.y,
      radius: 10,
      maxRadius: node.range,
      type: type,
      duration: duration,
      remainingDuration: duration,
      active: true,
      color: color
    };
    this.radioWaves.push(wave);
  }

  getMetrics() {
    const collisionRate = (this.stats.totalSuccessful + this.stats.totalCollisions) > 0
      ? (this.stats.totalCollisions / (this.stats.totalSuccessful + this.stats.totalCollisions)) * 100
      : 0;

    return {
      totalGenerated: this.stats.totalGenerated,
      totalSuccessful: this.stats.totalSuccessful,
      totalCollisions: this.stats.totalCollisions,
      rtsSent: this.stats.rtsSent,
      ctsSent: this.stats.ctsSent,
      ackSent: this.stats.ackSent,
      navBlocks: this.stats.navBlocks,
      collisionRatePct: collisionRate.toFixed(1),
      rtsCtsMode: this.rtsCtsEnabled ? 'Enabled (Virtual Sense)' : 'Disabled (Basic Access)'
    };
  }
}

window.CsmaCaSimulator = CsmaCaSimulator;
