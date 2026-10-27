
class CsmaCdSimulator {
  constructor() {
    this.name = 'CSMA/CD'; 
    this.busLength = 1000; 
    this.propSpeed = 0.5;
    this.slotTime = 500;       //backoff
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
      x,   //current position of node
      state: 'IDLE', 
      queue: 0,  //node pase ketla packats chhe 
      collisionCount: 0, 
      backoffRemainingTime: 0, txElapsedTime: 0, jamElapsedTime: 0, packetColor: `hsl(${i * 65 + 180}, 85%, 60%)`
    }));
    this.busSignals = [];  //currently in the bus 
    this.collisionSpots = []; 
    this.stats = { totalSuccessful: 0, totalCollisions: 0, channelState: 'IDLE' };
  }

  reset() { this.init(); }

  injectPacket(id) { 
    const n = this.nodes[id]; 
    if(n){n.queue++; if (n.state === 'IDLE') n.state='SENSING'; }
  }

  step(dMs, simTime) {

    // updating signal
    const d = this.propSpeed * dMs;
    this.busSignals.forEach(s => {
      if (s.leftX > 0) s.leftX = Math.max(0, s.leftX - d);
      if (s.rightX < this.busLength) s.rightX = Math.min(this.busLength, s.rightX + d);
      if (!s.active) {
        s.tailLeftX = Math.max(0, (s.tailLeftX ?? s.originX) - d);
        s.tailRightX = Math.min(this.busLength, (s.tailRightX ?? s.originX) + d);
      }
    });
    //keep current signals 
    this.busSignals = this.busSignals.filter(s => s.active || s.tailLeftX > 0 || s.tailRightX < this.busLength);

    this.collisionSpots = this.collisionSpots.filter(s => simTime - s.timestamp < 600);

    for (let i = 0; i < this.busSignals.length; i++) {
      for (let j = i + 1; j < this.busSignals.length; j++) {
        const a = this.busSignals[i], b = this.busSignals[j];
        if (a.senderId !== b.senderId && (a.active || b.active) && Math.max(a.leftX, b.leftX) <= Math.min(a.rightX, b.rightX)) {
          const m = (Math.max(a.leftX, b.leftX) + Math.min(a.rightX, b.rightX)) / 2;
          if (!this.collisionSpots.some(c => Math.abs(c.x - m) < 30)) this.collisionSpots.push({ x: m, timestamp: simTime });
        }
      }
    }
    this._collisionCountedThisStep = false;
    this.nodes.forEach(n => this.updateNode(n, dMs));
    const tx = this.nodes.filter(n => n.state === 'TRANSMITTING' || n.state === 'JAMMING');
    this.stats.channelState = 
    (tx.length === 1 || this.busSignals.length > 0) ? 'BUSY' : 'IDLE';
  }
  //check if pos at the node is busy
  // Carrier sense
  isBusyAt(n) { 
    return this.busSignals.some(s => s.senderId !== n.id && n.x >= s.leftX && n.x <= s.rightX); 
  }

  stopSignal(n, t) { 
    const s = this.busSignals.find(
      s => s.senderId === n.id && s.active && (!t || s.type === t)
    ); 
    if (s) s.active = false; 
  }

  addSignal(n, t) { 
    this.busSignals.push({ 
      senderId: n.id, 
      originX: n.x, 
      leftX: n.x, rightX: n.x, 
      type: t, 
      active: true, 
      color: t === 'JAM' ? '#f97316' : n.packetColor 
    }); 
  }
  
  updateNode(n, dMs) { // start transmission
    if (n.state === 'IDLE' && n.queue > 0) n.state = 'SENSING';
    if (n.state === 'SENSING' && !this.isBusyAt(n)) {
      n.state = 'TRANSMITTING'; 
      n.txElapsedTime = 0; 
      this.addSignal(n, 'DATA');
    } 
    else if (n.state === 'TRANSMITTING') {
      n.txElapsedTime += dMs;
      if (this.isBusyAt(n)) {
        if (!this._collisionCountedThisStep) {
          this.stats.totalCollisions++;
          this._collisionCountedThisStep = true;
        }
        n.collisionCount++; 
        this.stopSignal(n);
        n.state = 'JAMMING';
        n.jamElapsedTime = 0; 
        this.addSignal(n, 'JAM');
      } 
      // transmission end
      else if (n.txElapsedTime >= this.frameDuration) {
        n.state = 'SUCCESS'; n.queue--; n.collisionCount = 0; this.stats.totalSuccessful++; this.stopSignal(n);
        setTimeout(() => { if (n.state === 'SUCCESS') n.state = n.queue > 0 ? 'SENSING' : 'IDLE'; }, 400);
      }
    }
    // jam
    else if (n.state === 'JAMMING') {
      n.jamElapsedTime += dMs;
      if (n.jamElapsedTime >= this.jamDuration) {
        this.stopSignal(n, 'JAM');
        if (n.collisionCount > this.maxRetries) {
          n.queue--; n.collisionCount = 0; n.state = n.queue > 0 ? 'SENSING' : 'IDLE';
        } else {
          n.backoffRemainingTime = Math.floor(Math.random() * (1 << Math.min(n.collisionCount, 10))) * this.slotTime;
          n.state = 'BACKOFF';
        }
      }
    }
    // backoff 
    else if (n.state === 'BACKOFF') {
      n.backoffRemainingTime -= dMs;
      if (n.backoffRemainingTime <= 0) n.state = 'SENSING';
    }
  }
  getMetrics() { 
    return { totalSuccessful: this.stats.totalSuccessful, totalCollisions: this.stats.totalCollisions, channelState: this.stats.channelState }; 
  }
}
window.CsmaCdSimulator = CsmaCdSimulator;
