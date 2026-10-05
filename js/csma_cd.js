/**
 * csma_cd.js - CSMA/CD Simulator (IEEE 802.3 Wired Ethernet)
 */
class CsmaCdSimulator {
  constructor() {
    this.name = 'CSMA/CD';
    this.busLength = 1000;
    this.propSpeed = 0.5;
    this.slotTime = 500;
    this.frameDuration = 1200;
    this.jamDuration = 250;
    this.maxRetries = 16;
    this.maxBackoffExp = 10;
    this.nodePositions = [120, 310, 500, 690, 880];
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

  injectPacket(nodeId) {
    if (nodeId < 0 || nodeId >= this.nodes.length) return;
    const node = this.nodes[nodeId];
    node.queue++;
    if (node.state === 'IDLE') node.state = 'SENSING';
  }

  step(deltaMs, simTime) {
    this.moveSignals(deltaMs, simTime);
    this.collisionSpots = this.collisionSpots.filter(s => simTime - s.timestamp < 600);

    for (const node of this.nodes) {
      this.updateNode(node, deltaMs);
    }

    const active = this.nodes.filter(n => n.state === 'TRANSMITTING' || n.state === 'JAMMING');
    if (active.length > 1 || this.collisionSpots.length > 0) {
      this.stats.channelState = 'CONTENTION';
    } else if (active.length === 1 || this.busSignals.length > 0) {
      this.stats.channelState = 'BUSY';
    } else {
      this.stats.channelState = 'IDLE';
    }
  }

  moveSignals(deltaMs, simTime) {
    const dist = this.propSpeed * deltaMs;

    for (const sig of this.busSignals) {
      if (sig.leftX > 0) sig.leftX = Math.max(0, sig.leftX - dist);
      if (sig.rightX < this.busLength) sig.rightX = Math.min(this.busLength, sig.rightX + dist);

      if (!sig.active) {
        if (sig.tailLeftX === undefined) sig.tailLeftX = sig.tailRightX = sig.originX;
        sig.tailLeftX = Math.max(0, sig.tailLeftX - dist);
        sig.tailRightX = Math.min(this.busLength, sig.tailRightX + dist);
      }
    }

    this.busSignals = this.busSignals.filter(sig =>
      sig.active || !(sig.tailLeftX <= 0 && sig.leftX <= 0 && sig.tailRightX >= this.busLength && sig.rightX >= this.busLength)
    );

    // Collision detection on overlapping active signals
    for (let i = 0; i < this.busSignals.length; i++) {
      for (let j = i + 1; j < this.busSignals.length; j++) {
        const a = this.busSignals[i], b = this.busSignals[j];
        if (a.senderId === b.senderId || (!a.active && !b.active)) continue;
        const left = Math.max(a.leftX, b.leftX), right = Math.min(a.rightX, b.rightX);
        if (left <= right) {
          const mid = (left + right) / 2;
          if (!this.collisionSpots.some(c => Math.abs(c.x - mid) < 30)) {
            this.collisionSpots.push({ x: mid, timestamp: simTime });
          }
        }
      }
    }
  }

  isBusyAt(node) {
    return this.busSignals.some(s => s.senderId !== node.id && node.x >= s.leftX && node.x <= s.rightX);
  }

  stopSignal(node, type) {
    const sig = this.busSignals.find(s => s.senderId === node.id && s.active && (!type || s.type === type));
    if (sig) sig.active = false;
  }

  addSignal(node, type) {
    this.busSignals.push({
      id: `${type}_${Math.random().toString(36).substr(2, 6)}`,
      senderId: node.id,
      originX: node.x,
      leftX: node.x,
      rightX: node.x,
      type: type,
      active: true,
      color: type === 'JAM' ? '#f97316' : node.packetColor
    });
  }

  updateNode(node, deltaMs) {
    switch (node.state) {
      case 'IDLE':
        if (node.queue > 0) node.state = 'SENSING';
        break;

      case 'SENSING':
        if (!this.isBusyAt(node)) {
          node.state = 'TRANSMITTING';
          node.txElapsedTime = 0;
          this.addSignal(node, 'DATA');
        }
        break;

      case 'TRANSMITTING':
        node.txElapsedTime += deltaMs;
        if (this.isBusyAt(node)) {
          this.stats.totalCollisions++;
          node.collisionCount++;
          this.stopSignal(node);
          node.state = 'JAMMING';
          node.jamElapsedTime = 0;
          this.addSignal(node, 'JAM');
          return;
        }

        if (node.txElapsedTime >= this.frameDuration) {
          node.state = 'SUCCESS';
          node.queue--;
          node.collisionCount = 0;
          this.stats.totalSuccessful++;
          this.stopSignal(node);
          setTimeout(() => {
            if (node.state === 'SUCCESS') node.state = node.queue > 0 ? 'SENSING' : 'IDLE';
          }, 400);
        }
        break;

      case 'JAMMING':
        node.jamElapsedTime += deltaMs;
        if (node.jamElapsedTime >= this.jamDuration) {
          this.stopSignal(node, 'JAM');
          if (node.collisionCount > this.maxRetries) {
            node.queue--;
            node.collisionCount = 0;
            node.state = node.queue > 0 ? 'SENSING' : 'IDLE';
            return;
          }
          const m = Math.min(node.collisionCount, this.maxBackoffExp);
          const k = Math.floor(Math.random() * (Math.pow(2, m)));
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
