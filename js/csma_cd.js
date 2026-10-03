/**
 * CSMA/CD Simulator
 * Carrier Sense Multiple Access with Collision Detection (IEEE 802.3)
 *
 * How it works:
 *  1. Node wants to send → senses the bus
 *  2. Bus idle → start transmitting
 *  3. Collision detected → send JAM, then Binary Exponential Backoff
 *  4. After backoff → go back to step 1
 */

class CsmaCdSimulator {
  constructor() {
    this.name = 'CSMA/CD';

    // Timing (in ms, scaled for visible simulation)
    this.busLength = 1000;
    this.propSpeed = 0.5;        // signal travels 0.5 units per ms
    this.slotTime = 500;         // one slot = 2τ
    this.frameDuration = 1200;   // time to send one full frame
    this.jamDuration = 250;      // JAM signal length
    this.maxRetries = 16;        // give up after 16 collisions
    this.maxBackoffExp = 10;     // BEB cap: 2^10 = 1024

    // 5 nodes on the bus
    this.nodePositions = [120, 310, 500, 690, 880];
    this.nodes = [];
    this.busSignals = [];        // signals traveling on the wire
    this.collisionSpots = [];    // visual collision sparks

    // Stats shown on dashboard
    this.stats = { totalSuccessful: 0, totalCollisions: 0, channelState: 'IDLE' };

    this.init();
  }

  init() {
    this.nodes = this.nodePositions.map((x, i) => ({
      id: i,
      name: `Node ${String.fromCharCode(65 + i)}`,
      x: x,
      state: 'IDLE',
      queue: 0,
      collisionCount: 0,
      backoffSlots: 0,
      backoffRemainingTime: 0,
      txElapsedTime: 0,
      jamElapsedTime: 0,
      packetColor: `hsl(${i * 65 + 180}, 85%, 60%)`
    }));
    this.busSignals = [];
    this.collisionSpots = [];
    this.stats = { totalSuccessful: 0, totalCollisions: 0, channelState: 'IDLE' };
  }

  reset() {
    this.init();
  }

  // User clicks "Send Frame from Node X" → enqueue a packet
  injectPacket(nodeId) {
    if (nodeId < 0 || nodeId >= this.nodes.length) return;
    const node = this.nodes[nodeId];
    node.queue++;
    if (node.state === 'IDLE') node.state = 'SENSING';
  }

  // Called every tick by the engine
  step(deltaMs, simTime) {
    this.moveSignals(deltaMs, simTime);
    this.collisionSpots = this.collisionSpots.filter(s => simTime - s.timestamp < 600);

    for (const node of this.nodes) {
      this.updateNode(node, deltaMs);
    }

    // Update channel state for the dashboard
    const active = this.nodes.filter(n => n.state === 'TRANSMITTING' || n.state === 'JAMMING');
    if (active.length > 1 || this.collisionSpots.length > 0) {
      this.stats.channelState = 'CONTENTION';
    } else if (active.length === 1 || this.busSignals.length > 0) {
      this.stats.channelState = 'BUSY';
    } else {
      this.stats.channelState = 'IDLE';
    }
  }

  // ── Signal Propagation ──────────────────────────────────

  moveSignals(deltaMs, simTime) {
    const dist = this.propSpeed * deltaMs;

    for (const sig of this.busSignals) {
      // Leading edges expand outward
      if (sig.leftX > 0) sig.leftX = Math.max(0, sig.leftX - dist);
      if (sig.rightX < this.busLength) sig.rightX = Math.min(this.busLength, sig.rightX + dist);

      // Trailing edges (after sender stops) also expand outward
      if (!sig.active) {
        if (sig.tailLeftX === undefined) {
          sig.tailLeftX = sig.originX;
          sig.tailRightX = sig.originX;
        }
        sig.tailLeftX = Math.max(0, sig.tailLeftX - dist);
        sig.tailRightX = Math.min(this.busLength, sig.tailRightX + dist);
      }
    }

    // Remove signals that have fully dissipated
    this.busSignals = this.busSignals.filter(sig => {
      if (sig.active) return true;
      return !(sig.tailLeftX <= 0 && sig.leftX <= 0 && sig.tailRightX >= this.busLength && sig.rightX >= this.busLength);
    });

    // Detect collisions (only if at least one signal is active)
    for (let i = 0; i < this.busSignals.length; i++) {
      for (let j = i + 1; j < this.busSignals.length; j++) {
        const a = this.busSignals[i];
        const b = this.busSignals[j];
        if (a.senderId === b.senderId || (!a.active && !b.active)) continue;

        const left = Math.max(a.leftX, b.leftX);
        const right = Math.min(a.rightX, b.rightX);
        if (left <= right) {
          const mid = (left + right) / 2;
          const alreadyExists = this.collisionSpots.some(c => Math.abs(c.x - mid) < 30);
          if (!alreadyExists) {
            this.collisionSpots.push({ x: mid, timestamp: simTime });
          }
        }
      }
    }
  }

  // ── Channel Sensing ─────────────────────────────────────

  // Is the bus busy at this node's position? (Carrier Sense)
  isBusyAt(node) {
    for (const sig of this.busSignals) {
      if (sig.senderId !== node.id && node.x >= sig.leftX && node.x <= sig.rightX) {
        return true;
      }
    }
    return false;
  }

  // Helper: stop the active signal from a node
  stopSignal(node, type) {
    const sig = this.busSignals.find(s => s.senderId === node.id && s.active && (!type || s.type === type));
    if (sig) sig.active = false;
  }

  // Helper: put a new signal on the bus
  addSignal(node, type) {
    this.busSignals.push({
      id: type + '_' + Math.random().toString(36).substr(2, 6),
      senderId: node.id,
      originX: node.x,
      leftX: node.x,
      rightX: node.x,
      type: type,
      active: true,
      color: type === 'JAM' ? '#f97316' : node.packetColor
    });
  }

  // ── Node State Machine ──────────────────────────────────

  updateNode(node, deltaMs) {
    switch (node.state) {

      case 'IDLE':
        if (node.queue > 0) node.state = 'SENSING';
        break;

      case 'SENSING':
        // 1-persistent: if idle → transmit immediately, if busy → keep waiting
        if (!this.isBusyAt(node)) {
          node.state = 'TRANSMITTING';
          node.txElapsedTime = 0;
          this.addSignal(node, 'DATA');
        }
        break;

      case 'TRANSMITTING':
        node.txElapsedTime += deltaMs;

        // Check for collision while transmitting
        if (this.isBusyAt(node)) {
          this.stats.totalCollisions++;
          node.collisionCount++;
          this.stopSignal(node);
          node.state = 'JAMMING';
          node.jamElapsedTime = 0;
          this.addSignal(node, 'JAM');
          return;
        }

        // Frame sent successfully
        if (node.txElapsedTime >= this.frameDuration) {
          node.state = 'SUCCESS';
          node.queue--;
          node.collisionCount = 0;
          this.stats.totalSuccessful++;
          this.stopSignal(node);
          setTimeout(() => {
            if (node.state === 'SUCCESS') {
              node.state = node.queue > 0 ? 'SENSING' : 'IDLE';
            }
          }, 400);
        }
        break;

      case 'JAMMING':
        node.jamElapsedTime += deltaMs;

        if (node.jamElapsedTime >= this.jamDuration) {
          this.stopSignal(node, 'JAM');

          // Too many retries → drop the frame
          if (node.collisionCount > this.maxRetries) {
            node.queue--;
            node.collisionCount = 0;
            node.state = node.queue > 0 ? 'SENSING' : 'IDLE';
            return;
          }

          // Binary Exponential Backoff (BEB)
          // Pick random k from [0, 2^min(m, 10) - 1], wait k slots
          const m = Math.min(node.collisionCount, this.maxBackoffExp);
          const maxK = Math.pow(2, m) - 1;
          const k = Math.floor(Math.random() * (maxK + 1));
          node.backoffSlots = k;
          node.backoffRemainingTime = k * this.slotTime;
          node.state = 'BACKOFF';
        }
        break;

      case 'BACKOFF':
        node.backoffRemainingTime -= deltaMs;
        if (node.backoffRemainingTime <= 0) {
          node.backoffRemainingTime = 0;
          node.state = 'SENSING';
        }
        break;

      case 'SUCCESS':
        // Wait for setTimeout to transition back
        break;
    }
  }

  getMetrics() {
    return {
      totalSuccessful: this.stats.totalSuccessful,
      totalCollisions: this.stats.totalCollisions,
      channelState: this.stats.channelState
    };
  }
}

window.CsmaCdSimulator = CsmaCdSimulator;
