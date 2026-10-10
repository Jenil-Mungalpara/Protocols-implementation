/**
 * engine.js
 * Universal Discrete-Time Event Engine & Simulation Clock
 */

class SimEngine {
  constructor() {
    this.simTime = 0; this.tickDuration = 20; this.speedMultiplier = 1;
    this.isRunning = false; this.activeProtocol = null; this.listeners = [];
    this.animationFrameId = null; this.lastRealTimestamp = 0; this.accumulatedTime = 0;
  }
  setProtocol(p) {
    this.activeProtocol = p;
    if (p?.init) p.init();
    this.notify({ type: 'protocol_changed', protocol: p?.name });
  }
  start() {
    if (this.isRunning) return;
    this.isRunning = true; this.lastRealTimestamp = performance.now(); this.accumulatedTime = 0;
    this.loop = (curr) => {
      if (!this.isRunning) return;
      this.accumulatedTime += Math.min(100, curr - this.lastRealTimestamp) * this.speedMultiplier;
      this.lastRealTimestamp = curr;
      while (this.accumulatedTime >= 20) { this.step(20); this.accumulatedTime -= 20; }
      this.notify({ type: 'render', simTime: this.simTime });
      this.animationFrameId = requestAnimationFrame(this.loop);
    };
    this.animationFrameId = requestAnimationFrame(this.loop);
    this.notify({ type: 'state_changed', isRunning: true });
  }
  pause() {
    this.isRunning = false;
    if (this.animationFrameId) { cancelAnimationFrame(this.animationFrameId); this.animationFrameId = null; }
    this.notify({ type: 'state_changed', isRunning: false });
  }
  step(d = 20) {
    this.simTime += d;
    if (this.activeProtocol?.step) this.activeProtocol.step(d, this.simTime);
    this.notify({ type: 'step', simTime: this.simTime });
  }
  reset() {
    this.pause(); this.simTime = 0; this.accumulatedTime = 0;
    if (this.activeProtocol?.reset) this.activeProtocol.reset();
    this.notify({ type: 'reset', simTime: 0 }); this.notify({ type: 'render', simTime: 0 });
  }
  setSpeed(m) {
    this.speedMultiplier = Math.max(0.1, Math.min(10, m));
    this.notify({ type: 'speed_changed', speed: this.speedMultiplier });
  }
  subscribe(l) { this.listeners.push(l); return () => this.listeners = this.listeners.filter(x => x !== l); }
  notify(e) { this.listeners.forEach(l => { try { l(e); } catch(err) { console.error(err); } }); }
}
window.SimEngine = SimEngine;
