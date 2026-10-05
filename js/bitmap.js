/**
 * bitmap.js - Basic Bitmap Protocol (Collision-Free Reservation MAC)
 */
class BitmapSimulator {
  constructor() {
    this.name = 'Basic Bitmap Protocol';
    this.numStations = 8;
    this.frameDuration = 1500;
    this.contentionDuration = 4000; // 4s contention
    this.init();
  }

  init() {
    this.phase = 'IDLE'; // 'IDLE', 'RESERVATION', 'TRANSMISSION'
    this.contentionTimer = 0;
    this.currentReservationSlot = 0;
    this.phaseTimer = 0;
    this.activeTransmittingStationIndex = -1;
    this.transmissionSchedule = [];
    this.currentSchedulePointer = 0;
    this.bitmap = new Array(this.numStations).fill(0);

    this.stations = Array.from({ length: this.numStations }, (_, i) => ({
      id: i,
      name: `Station S${i}`,
      hasFrame: false,
      totalTransmitted: 0
    }));

    this.stats = { roundNumber: 0, totalFramesDelivered: 0, activeStationsCount: 0 };
  }

  reset() {
    this.init();
  }

  toggleStationReady(id) {
    if (id < 0 || id >= this.numStations) return;
    if (this.phase !== 'IDLE' && this.phase !== 'RESERVATION') return;
    const st = this.stations[id];
    st.hasFrame = !st.hasFrame;
    this.bitmap[id] = st.hasFrame ? 1 : 0;
  }

  setFullLoadPreset() {
    if (this.phase !== 'IDLE' && this.phase !== 'RESERVATION') return;
    this.stations.forEach((st, i) => {
      st.hasFrame = true;
      this.bitmap[i] = 1;
    });
  }

  startContention() {
    if (this.phase !== 'IDLE') return;
    this.phase = 'RESERVATION';
    this.contentionTimer = this.contentionDuration;
    this.currentReservationSlot = 0;
    this.stations.forEach((st, i) => { this.bitmap[i] = st.hasFrame ? 1 : 0; });
    this.stats.roundNumber++;
  }

  step(deltaMs) {
    if (this.phase === 'IDLE') return;

    if (this.phase === 'RESERVATION') {
      this.contentionTimer -= deltaMs;
      const elapsed = this.contentionDuration - this.contentionTimer;
      const slotTime = this.contentionDuration / this.numStations;
      this.currentReservationSlot = Math.min(Math.floor(elapsed / slotTime), this.numStations - 1);

      if (this.contentionTimer <= 0) {
        this.contentionTimer = 0;
        this.currentReservationSlot = this.numStations;
        this.transmissionSchedule = [];

        this.stations.forEach((st, i) => {
          this.bitmap[i] = st.hasFrame ? 1 : 0;
          if (st.hasFrame) this.transmissionSchedule.push(i);
        });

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
        const currentId = this.transmissionSchedule[this.currentSchedulePointer];
        const st = this.stations[currentId];
        st.totalTransmitted++;
        st.hasFrame = false;
        this.bitmap[currentId] = 0;
        this.stats.totalFramesDelivered++;

        this.currentSchedulePointer++;
        if (this.currentSchedulePointer < this.transmissionSchedule.length) {
          this.activeTransmittingStationIndex = this.transmissionSchedule[this.currentSchedulePointer];
          this.phaseTimer = this.frameDuration;
        } else {
          this.phase = 'IDLE';
          this.activeTransmittingStationIndex = -1;
          this.transmissionSchedule = [];
        }
      }
    }
  }

  getMetrics() {
    const N = this.numStations;
    const d = this.frameDuration / 250;
    const k = this.stats.activeStationsCount || 1;
    return {
      roundNumber: this.stats.roundNumber,
      phase: this.phase,
      currentSlot: this.phase === 'RESERVATION' ? this.currentReservationSlot : 'N/A',
      activeTransmitter: this.activeTransmittingStationIndex >= 0 ? `S${this.activeTransmittingStationIndex}` : 'None',
      totalDelivered: this.stats.totalFramesDelivered,
      collisions: 0,
      actualEfficiencyPct: ((d / (d + 1)) * 100).toFixed(1),
      theoreticalLowLoadEffPct: ((d / (d + N)) * 100).toFixed(1),
      theoreticalHighLoadEffPct: ((d / (d + 1)) * 100).toFixed(1),
      overheadSlotsPerFrame: (N / Math.max(1, k)).toFixed(2)
    };
  }
}

window.BitmapSimulator = BitmapSimulator;
