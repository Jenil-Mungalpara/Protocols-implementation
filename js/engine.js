/**
 * engine.js
 * Universal Discrete-Time Event Engine & Simulation Clock
 */

class SimEngine {
  constructor() {
    this.simTime = 0;          // Simulation time in ticks (milliseconds equivalent)
    this.tickDuration = 20;    // Delta time per step (ms)
    this.speedMultiplier = 1;  // Speed factor: 0.25x to 4x
    this.isRunning = false;
    this.activeProtocol = null;
    this.listeners = [];
    this.animationFrameId = null;
    this.lastRealTimestamp = 0;
    this.accumulatedTime = 0;
  }

  setProtocol(protocolInstance) {
    this.activeProtocol = protocolInstance;
    if (this.activeProtocol && typeof this.activeProtocol.init === 'function') {
      this.activeProtocol.init();
    }
    this.notify({ type: 'protocol_changed', protocol: this.activeProtocol.name });
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastRealTimestamp = performance.now();
    this.accumulatedTime = 0;
    this.loop = (currentRealTimestamp) => {
      if (!this.isRunning) return;
      const deltaReal = Math.min(100, currentRealTimestamp - this.lastRealTimestamp);
      this.lastRealTimestamp = currentRealTimestamp;

      this.accumulatedTime += deltaReal * this.speedMultiplier;
      const stepTarget = 20; // 20ms sim tick

      while (this.accumulatedTime >= stepTarget) {
        this.step(stepTarget);
        this.accumulatedTime -= stepTarget;
      }

      this.notify({ type: 'render', simTime: this.simTime });
      this.animationFrameId = requestAnimationFrame(this.loop);
    };
    this.animationFrameId = requestAnimationFrame(this.loop);
    this.notify({ type: 'state_changed', isRunning: true });
  }

  pause() {
    this.isRunning = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    this.notify({ type: 'state_changed', isRunning: false });
  }

  step(stepDelta = 20) {
    this.simTime += stepDelta;
    if (this.activeProtocol && typeof this.activeProtocol.step === 'function') {
      this.activeProtocol.step(stepDelta, this.simTime);
    }
    this.notify({ type: 'step', simTime: this.simTime });
  }

  reset() {
    this.pause();
    this.simTime = 0;
    this.accumulatedTime = 0;
    if (this.activeProtocol && typeof this.activeProtocol.reset === 'function') {
      this.activeProtocol.reset();
    }
    this.notify({ type: 'reset', simTime: 0 });
    this.notify({ type: 'render', simTime: 0 });
  }

  setSpeed(multiplier) {
    this.speedMultiplier = Math.max(0.1, Math.min(10, multiplier));
    this.notify({ type: 'speed_changed', speed: this.speedMultiplier });
  }

  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  notify(event) {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (err) {
        console.error('Simulation engine listener error:', err);
      }
    }
  }
}

// Global engine instance
window.SimEngine = SimEngine;
