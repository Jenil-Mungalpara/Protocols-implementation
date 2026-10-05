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
    this.nodePositions = [120, 310, 500, 690, 880];
    this.init();
  }

  init() {
    this.nodes = this.nodePositions.map((x, i) => ({
      id: i,
      name: `Node ${String.fromCharCode(65 + i)}`,
      x,
      state: 'IDLE',
      queue: 0,
      collisionCount: 0,
      backoffRemainingTime: 0,
      txElapsedTime: 0,
      jamElapsedTime: 0,
      packetColor: `hsl(${i * 65 + 180}, 85%, 60%)`
    }));
    this.busSignals = [];
    this.collisionSpots = [];
    this.stats = { totalSuccessful: 0, totalCollisions: 0, channelState: 'IDLE' };
  }

  reset() { this.init(); }

  injectPacket(nodeId) {
    const node = this.nodes[nodeId];
    if (!node) return;
    node.queue++;
    if (node.state === 'IDLE') node.state = 'SENSING';
  }

  step(deltaMs, simTime) {
    const dist = this.propSpeed * deltaMs;

    // Propagate signals
    for (const s of this.busSignals) {
      if (s.leftX > 0) s.leftX = Math.max(0, s.leftX - dist);
      if (s.rightX < this.busLength) s.rightX = Math.min(this.busLength, s.rightX + dist);
      if (!s.active) {
        s.tailLeftX = Math.max(0, (s.tailLeftX ?? s.originX) - dist);
        s.tailRightX = Math.min(this.busLength, (s.tailRightX ?? s.originX) + dist);
      }
    }
    this.busSignals = this.busSignals.filter(s => s.active || s.tailLeftX > 0 || s.tailRightX < this.busLength);

    // Collision detection on overlapping active signals
    this.collisionSpots = this.collisionSpots.filter(s => simTime - s.timestamp < 600);
    for (let i = 0; i < this.busSignals.length; i++) {
      for (let j = i + 1; j < this.busSignals.length; j++) {
        const a = this.busSignals[i], b = this.busSignals[j];
        if (a.senderId !== b.senderId && (a.active || b.active) && Math.max(a.leftX, b.leftX) <= Math.min(a.rightX, b.rightX)) {
          const mid = (Math.max(a.leftX, b.leftX) + Math.min(a.rightX, b.rightX)) / 2;
          if (!this.collisionSpots.some(c => Math.abs(c.x - mid) < 30)) {
            this.collisionSpots.push({ x: mid, timestamp: simTime });
          }
        }
      }
    }

    // Update nodes
    this.nodes.forEach(n => this.updateNode(n, deltaMs));

    // Channel state
    const transmitting = this.nodes.filter(n => n.state === 'TRANSMITTING' || n.state === 'JAMMING');
    this.stats.channelState = (transmitting.length > 1 || this.collisionSpots.length > 0) ? 'CONTENTION'
      : (transmitting.length === 1 || this.busSignals.length > 0) ? 'BUSY' : 'IDLE';
  }

  isBusyAt(node) {
    return this.busSignals.some(s => s.senderId !== node.id && node.x >= s.leftX && node.x <= s.rightX);
  }

  stopSignal(node, type) {
    const s = this.busSignals.find(s => s.senderId === node.id && s.active && (!type || s.type === type));
    if (s) s.active = false;
  }

  addSignal(node, type) {
    this.busSignals.push({
      senderId: node.id,
      originX: node.x,
      leftX: node.x,
      rightX: node.x,
      type,
      active: true,
      color: type === 'JAM' ? '#f97316' : node.packetColor
    });
  }

  updateNode(node, deltaMs) {
    if (node.state === 'IDLE' && node.queue > 0) node.state = 'SENSING';

    if (node.state === 'SENSING' && !this.isBusyAt(node)) {
      node.state = 'TRANSMITTING';
      node.txElapsedTime = 0;
      this.addSignal(node, 'DATA');
    } else if (node.state === 'TRANSMITTING') {
      node.txElapsedTime += deltaMs;
      if (this.isBusyAt(node)) {
        this.stats.totalCollisions++;
        node.collisionCount++;
        this.stopSignal(node);
        node.state = 'JAMMING';
        node.jamElapsedTime = 0;
        this.addSignal(node, 'JAM');
      } else if (node.txElapsedTime >= this.frameDuration) {
        node.state = 'SUCCESS';
        node.queue--;
        node.collisionCount = 0;
        this.stats.totalSuccessful++;
        this.stopSignal(node);
        setTimeout(() => {
          if (node.state === 'SUCCESS') node.state = node.queue > 0 ? 'SENSING' : 'IDLE';
        }, 400);
      }
    } else if (node.state === 'JAMMING') {
      node.jamElapsedTime += deltaMs;
      if (node.jamElapsedTime >= this.jamDuration) {
        this.stopSignal(node, 'JAM');
        if (node.collisionCount > this.maxRetries) {
          node.queue--;
          node.collisionCount = 0;
          node.state = node.queue > 0 ? 'SENSING' : 'IDLE';
        } else {
          const k = Math.floor(Math.random() * (1 << Math.min(node.collisionCount, 10)));
          node.backoffRemainingTime = k * this.slotTime;
          node.state = 'BACKOFF';
        }
      }
    } else if (node.state === 'BACKOFF') {
      node.backoffRemainingTime -= deltaMs;
      if (node.backoffRemainingTime <= 0) node.state = 'SENSING';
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
