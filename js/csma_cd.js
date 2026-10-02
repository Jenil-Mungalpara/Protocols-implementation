/**
 * csma_cd.js
 * Implementation of CSMA/CD (Carrier Sense Multiple Access with Collision Detection)
 * Aligned with IEEE 802.3 Classic Ethernet (Slides 16–25, 41–48)
 */

class CsmaCdSimulator {
  constructor(logger) {
    this.name = 'CSMA/CD';
    this.logger = logger || console.log;

    // Physical & timing parameters (scaled for human-observable simulation)
    this.busLength = 1000;           // Normalized bus length (0 to 1000)
    this.propSpeed = 0.5;            // Propagation units per ms (one-way tau = 1000ms from 0 to 1000)
    this.slotTime = 500;             // Contention slot time 2*tau normalized (ms)
    this.frameDuration = 1200;       // Frame transmission time (must be >= 2*tau)
    this.jamDuration = 250;          // 32-bit JAM signal duration (ms)
    this.maxRetries = 16;            // Max attempts before frame drop
    this.maxBackoffExponent = 10;    // Binary Exponential Backoff ceiling

    // Node definitions along the bus (X coordinates from 100 to 900)
    this.nodePositions = [120, 310, 500, 690, 880];
    this.nodes = [];

    // Active wave pulses on the bus: Array of { id, senderId, type: 'DATA'|'JAM', leftX, rightX, originX, active, color }
    this.busSignals = [];

    // Collision spots on the bus for visual spark effects: Array of { x, timestamp, intensity }
    this.collisionSpots = [];

    // Metrics
    this.stats = {
      totalGenerated: 0,
      totalSuccessful: 0,
      totalCollisions: 0,
      totalAborted: 0,
      totalBackoffs: 0,
      channelState: 'IDLE', // IDLE, TRANSMITTING, CONTENTION
      totalBusyTime: 0,
      totalSimulationTime: 0
    };

    this.init();
  }

  init() {
    this.nodes = this.nodePositions.map((xPos, idx) => ({
      id: idx,
      name: `Node ${String.fromCharCode(65 + idx)}`, // Node A, B, C, D, E
      x: xPos,
      state: 'IDLE', // IDLE, SENSING, TRANSMITTING, JAMMING, BACKOFF, SUCCESS
      queue: 0,
      collisionCount: 0, // m
      backoffSlots: 0,   // k
      backoffRemainingTime: 0,
      txElapsedTime: 0,
      jamElapsedTime: 0,
      packetColor: `hsl(${idx * 65 + 180}, 85%, 60%)`,
      successfulPackets: 0,
      totalCollisions: 0
    }));

    this.busSignals = [];
    this.collisionSpots = [];
    this.resetStats();
  }

  reset() {
    this.init();
    this.logger('CSMA/CD: Simulation reset to initial state.', 'info');
  }

  resetStats() {
    this.stats = {
      totalGenerated: 0,
      totalSuccessful: 0,
      totalCollisions: 0,
      totalAborted: 0,
      totalBackoffs: 0,
      channelState: 'IDLE',
      totalBusyTime: 0,
      totalSimulationTime: 0
    };
  }

  // Inject a packet into a specific node's queue
  injectPacket(nodeId) {
    if (nodeId < 0 || nodeId >= this.nodes.length) return;
    const node = this.nodes[nodeId];
    node.queue += 1;
    this.stats.totalGenerated += 1;
    this.logger(`[${node.name}] Packet enqueued. Queue length: ${node.queue}`, 'info');

    if (node.state === 'IDLE') {
      node.state = 'SENSING';
    }
  }

  // Force two or more nodes to attempt transmission simultaneously (Textbook Demo)
  forceSimultaneousCollision(nodeId1 = 0, nodeId2 = 4) {
    this.logger(`--> SCENARIO TRIGGERED: Forced simultaneous collision between ${this.nodes[nodeId1].name} and ${this.nodes[nodeId2].name}!`, 'warn');
    this.injectPacket(nodeId1);
    this.injectPacket(nodeId2);
  }

  // Discrete time step (called by engine every deltaMs)
  step(deltaMs, simTime) {
    this.stats.totalSimulationTime += deltaMs;

    // 1. Advance all signal wavefronts traveling along the coaxial bus
    this.propagateSignals(deltaMs);

    // 2. Clear old visual collision sparks
    this.collisionSpots = this.collisionSpots.filter(spot => (simTime - spot.timestamp) < 600);

    // 3. Update each node's state machine
    for (const node of this.nodes) {
      this.updateNode(node, deltaMs, simTime);
    }

    // 4. Update overall channel state metrics
    const transmittingNodes = this.nodes.filter(n => n.state === 'TRANSMITTING' || n.state === 'JAMMING');
    if (transmittingNodes.length > 1 || this.collisionSpots.length > 0) {
      this.stats.channelState = 'CONTENTION';
      this.stats.totalBusyTime += deltaMs;
    } else if (transmittingNodes.length === 1 || this.busSignals.length > 0) {
      this.stats.channelState = 'BUSY';
      this.stats.totalBusyTime += deltaMs;
    } else {
      this.stats.channelState = 'IDLE';
    }
  }

  // Propagate electrical signals along the wire in both directions
  propagateSignals(deltaMs) {
    const dist = this.propSpeed * deltaMs;

    for (const signal of this.busSignals) {
      // Expand leftwards
      if (signal.leftX > 0) {
        signal.leftX = Math.max(0, signal.leftX - dist);
      }
      // Expand rightwards
      if (signal.rightX < this.busLength) {
        signal.rightX = Math.min(this.busLength, signal.rightX + dist);
      }

      // If sender has stopped transmitting, trailing edge contracts towards boundaries
      if (!signal.active) {
        signal.tailAge = (signal.tailAge || 0) + deltaMs;
        const tailDist = this.propSpeed * deltaMs;
        if (signal.tailLeftX === undefined) {
          signal.tailLeftX = signal.originX;
          signal.tailRightX = signal.originX;
        }
        signal.tailLeftX = Math.max(0, signal.tailLeftX - tailDist);
        signal.tailRightX = Math.min(this.busLength, signal.tailRightX + tailDist);
      }
    }

    // Filter out dissipated waves that reached both cable ends after source ended
    this.busSignals = this.busSignals.filter(sig => {
      if (sig.active) return true;
      const leftDone = sig.tailLeftX <= 0 && sig.leftX <= 0;
      const rightDone = sig.tailRightX >= this.busLength && sig.rightX >= this.busLength;
      return !(leftDone && rightDone);
    });

    // Detect collision on the wire (where two different senders' waves overlap)
    for (let i = 0; i < this.busSignals.length; i++) {
      for (let j = i + 1; j < this.busSignals.length; j++) {
        const s1 = this.busSignals[i];
        const s2 = this.busSignals[j];
        if (s1.senderId !== s2.senderId) {
          // Check spatial overlap
          const overlapLeft = Math.max(s1.leftX, s2.leftX);
          const overlapRight = Math.min(s1.rightX, s2.rightX);
          if (overlapLeft <= overlapRight) {
            const collisionMid = (overlapLeft + overlapRight) / 2;
            // Record collision spark if not already recent at this area
            const exists = this.collisionSpots.some(c => Math.abs(c.x - collisionMid) < 30);
            if (!exists) {
              this.collisionSpots.push({ x: collisionMid, timestamp: performance.now(), intensity: 1 });
            }
          }
        }
      }
    }
  }

  // Carrier sensing helper: Check if any foreign signal is physically passing through node.x
  senseChannel(node) {
    for (const signal of this.busSignals) {
      const leftBound = signal.tailLeftX !== undefined ? signal.tailLeftX : signal.leftX;
      const rightBound = signal.tailRightX !== undefined ? signal.tailRightX : signal.rightX;

      // Is foreign signal currently covering this node's tap position?
      if (signal.senderId !== node.id) {
        if (node.x >= signal.leftX && node.x <= signal.rightX) {
          return true; // Sensed busy!
        }
      }
    }
    return false; // Channel sensed idle
  }

  // Check if a transmitting node has suffered a collision (another signal reached its tap)
  checkNodeCollision(node) {
    for (const signal of this.busSignals) {
      if (signal.senderId !== node.id) {
        if (node.x >= signal.leftX && node.x <= signal.rightX) {
          return true; // Transceiver observes voltage mismatch!
        }
      }
    }
    return false;
  }

  // Node state machine implementation
  updateNode(node, deltaMs, simTime) {
    switch (node.state) {
      case 'IDLE':
        if (node.queue > 0) {
          node.state = 'SENSING';
        }
        break;

      case 'SENSING': {
        // 1-persistent CSMA: Listen before transmit
        const isBusy = this.senseChannel(node);
        if (!isBusy) {
          // Channel is idle! Start transmission immediately (1-persistent)
          node.state = 'TRANSMITTING';
          node.txElapsedTime = 0;
          this.logger(`[${node.name}] Sensed channel IDLE. Started transmission.`, 'info');

          // Add new signal wave to bus
          const newSignal = {
            id: 'sig_' + Math.random().toString(36).substr(2, 9),
            senderId: node.id,
            originX: node.x,
            leftX: node.x,
            rightX: node.x,
            type: 'DATA',
            active: true,
            color: node.packetColor
          };
          this.busSignals.push(newSignal);
        } else {
          // Channel is busy: 1-persistent keeps sensing continuously until idle
        }
        break;
      }

      case 'TRANSMITTING': {
        node.txElapsedTime += deltaMs;

        // Physical collision detection while transmitting
        if (this.checkNodeCollision(node)) {
          // Collision detected! Abort frame and send JAM signal
          this.stats.totalCollisions += 1;
          node.totalCollisions += 1;
          node.collisionCount += 1;

          this.logger(`[${node.name}] 💥 COLLISION DETECTED! Voltage mismatch observed on cable. Aborting transmission!`, 'error');

          // Deactivate current DATA signal
          const activeSig = this.busSignals.find(s => s.senderId === node.id && s.active);
          if (activeSig) {
            activeSig.active = false;
          }

          // Emit JAM signal (orange pulse) so everyone hears the collision
          node.state = 'JAMMING';
          node.jamElapsedTime = 0;
          const jamSignal = {
            id: 'jam_' + Math.random().toString(36).substr(2, 9),
            senderId: node.id,
            originX: node.x,
            leftX: node.x,
            rightX: node.x,
            type: 'JAM',
            active: true,
            color: '#f97316'
          };
          this.busSignals.push(jamSignal);
          return;
        }

        // Check if full frame completed transmission without collision
        if (node.txElapsedTime >= this.frameDuration) {
          node.state = 'SUCCESS';
          node.queue -= 1;
          node.successfulPackets += 1;
          node.collisionCount = 0; // Reset collision counter on success
          this.stats.totalSuccessful += 1;
          this.logger(`[${node.name}] ✅ Frame transmitted successfully without collision!`, 'success');

          // Release active signal on wire
          const activeSig = this.busSignals.find(s => s.senderId === node.id && s.active);
          if (activeSig) {
            activeSig.active = false;
          }

          setTimeout(() => {
            if (node.state === 'SUCCESS') {
              node.state = node.queue > 0 ? 'SENSING' : 'IDLE';
            }
          }, 400);
        }
        break;
      }

      case 'JAMMING': {
        node.jamElapsedTime += deltaMs;
        if (node.jamElapsedTime >= this.jamDuration) {
          // Deactivate jam signal
          const jamSig = this.busSignals.find(s => s.senderId === node.id && s.active && s.type === 'JAM');
          if (jamSig) {
            jamSig.active = false;
          }

          // Check retry limit
          if (node.collisionCount > this.maxRetries) {
            this.logger(`[${node.name}] ❌ Dropped frame after exceeding ${this.maxRetries} collisions!`, 'error');
            node.queue -= 1;
            node.collisionCount = 0;
            node.state = node.queue > 0 ? 'SENSING' : 'IDLE';
            this.stats.totalAborted += 1;
            return;
          }

          // Calculate Binary Exponential Backoff (BEB): k in [0, 2^min(m, 10) - 1]
          const m = Math.min(node.collisionCount, this.maxBackoffExponent);
          const maxK = Math.pow(2, m) - 1;
          const k = Math.floor(Math.random() * (maxK + 1));
          node.backoffSlots = k;
          node.backoffRemainingTime = k * this.slotTime;
          node.state = 'BACKOFF';
          this.stats.totalBackoffs += 1;

          this.logger(`[${node.name}] BEB: Collision #${node.collisionCount}. Window: [0, ${maxK}]. Chose k=${k} (${node.backoffRemainingTime} ms).`, 'warn');
        }
        break;
      }

      case 'BACKOFF': {
        node.backoffRemainingTime -= deltaMs;
        if (node.backoffRemainingTime <= 0) {
          node.backoffRemainingTime = 0;
          this.logger(`[${node.name}] Backoff timer expired. Returning to 1-persistent sensing.`, 'info');
          node.state = 'SENSING';
        }
        break;
      }

      case 'SUCCESS':
        // Transition back handled by timeout or tick
        break;
    }
  }

  // Calculate live theoretical vs simulated metrics
  getMetrics() {
    const efficiency = this.stats.totalSimulationTime > 0
      ? ((this.stats.totalSuccessful * this.frameDuration) / this.stats.totalSimulationTime) * 100
      : 0;

    const collisionRate = (this.stats.totalSuccessful + this.stats.totalCollisions) > 0
      ? (this.stats.totalCollisions / (this.stats.totalSuccessful + this.stats.totalCollisions)) * 100
      : 0;

    return {
      totalGenerated: this.stats.totalGenerated,
      totalSuccessful: this.stats.totalSuccessful,
      totalCollisions: this.stats.totalCollisions,
      totalAborted: this.stats.totalAborted,
      channelState: this.stats.channelState,
      efficiencyPct: efficiency.toFixed(1),
      collisionRatePct: collisionRate.toFixed(1)
    };
  }
}

window.CsmaCdSimulator = CsmaCdSimulator;
