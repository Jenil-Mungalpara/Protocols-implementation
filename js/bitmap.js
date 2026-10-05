/**
 * bitmap.js
 * Implementation of the Basic Bitmap Protocol (Collision-Free / Reservation-Based MAC)
 * Aligned with Tanenbaum & Dr. Vijay Ukani Slides 26–30
 *
 * Flow: IDLE → user clicks "Start Contention" → RESERVATION (4s, user picks stations)
 *       → TRANSMISSION (selected stations transmit one by one) → back to IDLE
 */

class BitmapSimulator {
  constructor(logger) {
    this.name = 'Basic Bitmap Protocol';
    this.logger = logger || console.log;

    this.numStations = 8;
    this.frameDuration = 1500;
    this.contentionDuration = 4000; // 4 seconds

    // Phase: 'IDLE', 'RESERVATION', 'TRANSMISSION'
    this.phase = 'IDLE';
    this.contentionTimer = 0;
    this.currentReservationSlot = 0;
    this.activeTransmittingStationIndex = -1;
    this.phaseTimer = 0;

    this.bitmap = [];
    this.stations = [];
    this.transmissionSchedule = [];
    this.currentSchedulePointer = 0;

    this.stats = {
      roundNumber: 0,
      totalFramesDelivered: 0,
      totalCollisions: 0,
      activeStationsCount: 0,
    };

    this.init();
  }

  init() {
    this.bitmap = new Array(this.numStations).fill(0);
    this.stations = [];

    for (let i = 0; i < this.numStations; i++) {
      this.stations.push({
        id: i,
        name: `Station S${i}`,
        hasFrame: false,
        transmittedThisRound: false,
        totalTransmitted: 0,
        color: `hsl(${i * 45 + 140}, 80%, 55%)`
      });
    }

    this.phase = 'IDLE';
    this.contentionTimer = 0;
    this.currentReservationSlot = 0;
    this.phaseTimer = 0;
    this.transmissionSchedule = [];
    this.currentSchedulePointer = 0;
    this.activeTransmittingStationIndex = -1;
    this.resetStats();
  }

  reset() {
    this.init();
  }

  resetStats() {
    this.stats = {
      roundNumber: 0,
      totalFramesDelivered: 0,
      totalCollisions: 0,
      activeStationsCount: 0,
    };
  }

  toggleStationReady(stationId, forceState) {
    if (stationId < 0 || stationId >= this.numStations) return;
    if (this.phase !== 'IDLE' && this.phase !== 'RESERVATION') return;
    const st = this.stations[stationId];
    st.hasFrame = forceState !== undefined ? forceState : !st.hasFrame;
    this.bitmap[stationId] = st.hasFrame ? 1 : 0;
  }

  setSlidePreset() {
    if (this.phase !== 'IDLE' && this.phase !== 'RESERVATION') return;
    for (let i = 0; i < this.numStations; i++) {
      this.stations[i].hasFrame = (i === 1 || i === 3 || i === 6);
      this.bitmap[i] = this.stations[i].hasFrame ? 1 : 0;
    }
  }

  setFullLoadPreset() {
    if (this.phase !== 'IDLE' && this.phase !== 'RESERVATION') return;
    for (let i = 0; i < this.numStations; i++) {
      this.stations[i].hasFrame = true;
      this.bitmap[i] = 1;
    }
  }

  // Called by UI button
  startContention() {
    if (this.phase !== 'IDLE') return;
    this.phase = 'RESERVATION';
    this.contentionTimer = this.contentionDuration;
    this.currentReservationSlot = 0;
    this.bitmap = new Array(this.numStations).fill(0);
    for (let i = 0; i < this.numStations; i++) {
      this.bitmap[i] = this.stations[i].hasFrame ? 1 : 0;
    }
    this.stats.roundNumber += 1;
  }

  step(deltaMs, simTime) {
    if (this.phase === 'IDLE') return;

    if (this.phase === 'RESERVATION') {
      this.contentionTimer -= deltaMs;
      // Animate the slot cursor across the N slots during the 4s window
      const elapsed = this.contentionDuration - this.contentionTimer;
      const slotTime = this.contentionDuration / this.numStations;
      this.currentReservationSlot = Math.min(
        Math.floor(elapsed / slotTime),
        this.numStations - 1
      );

      if (this.contentionTimer <= 0) {
        this.contentionTimer = 0;
        this.currentReservationSlot = this.numStations; // past last slot

        // Finalize bitmap
        this.transmissionSchedule = [];
        for (let i = 0; i < this.numStations; i++) {
          this.bitmap[i] = this.stations[i].hasFrame ? 1 : 0;
          if (this.bitmap[i] === 1) {
            this.transmissionSchedule.push(i);
          }
        }

        this.stats.activeStationsCount = this.transmissionSchedule.length;

        if (this.transmissionSchedule.length > 0) {
          this.phase = 'TRANSMISSION';
          this.currentSchedulePointer = 0;
          this.activeTransmittingStationIndex = this.transmissionSchedule[0];
          this.phaseTimer = this.frameDuration;
        } else {
          this.phase = 'IDLE';
        }
      }
      return;
    }

    if (this.phase === 'TRANSMISSION') {
      this.phaseTimer -= deltaMs;

      if (this.phaseTimer <= 0) {
        const currentStationId = this.transmissionSchedule[this.currentSchedulePointer];
        const station = this.stations[currentStationId];
        station.totalTransmitted += 1;
        station.hasFrame = false;
        this.bitmap[currentStationId] = 0;
        this.stats.totalFramesDelivered += 1;

        this.currentSchedulePointer += 1;

        if (this.currentSchedulePointer < this.transmissionSchedule.length) {
          this.activeTransmittingStationIndex = this.transmissionSchedule[this.currentSchedulePointer];
          this.phaseTimer = this.frameDuration;
        } else {
          this.phase = 'IDLE';
          this.activeTransmittingStationIndex = -1;
          this.transmissionSchedule = [];
          this.currentSchedulePointer = 0;
        }
      }
    }
  }

  getMetrics() {
    const N = this.numStations;
    const d = this.frameDuration / 250;
    const k = this.stats.activeStationsCount || 1;

    const theoreticalLowLoadEff = (d / (d + N)) * 100;
    const theoreticalHighLoadEff = (d / (d + 1)) * 100;

    return {
      roundNumber: this.stats.roundNumber,
      phase: this.phase,
      currentSlot: this.phase === 'RESERVATION' ? this.currentReservationSlot : 'N/A',
      activeTransmitter: this.activeTransmittingStationIndex >= 0 ? `S${this.activeTransmittingStationIndex}` : 'None',
      totalDelivered: this.stats.totalFramesDelivered,
      collisions: 0,
      actualEfficiencyPct: theoreticalHighLoadEff.toFixed(1),
      theoreticalLowLoadEffPct: theoreticalLowLoadEff.toFixed(1),
      theoreticalHighLoadEffPct: theoreticalHighLoadEff.toFixed(1),
      overheadSlotsPerFrame: (N / Math.max(1, k)).toFixed(2)
    };
  }
}

window.BitmapSimulator = BitmapSimulator;
