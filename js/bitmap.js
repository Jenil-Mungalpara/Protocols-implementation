/**
 * bitmap.js
 * Implementation of the Basic Bitmap Protocol (Collision-Free / Reservation-Based MAC)
 * Aligned with Tanenbaum & Dr. Vijay Ukani Slides 26–30
 */

class BitmapSimulator {
  constructor(logger) {
    this.name = 'Basic Bitmap Protocol';
    this.logger = logger || console.log;

    // Protocol parameters (from Slide 27-29)
    this.numStations = 8;        // N stations: S0 to S7
    this.frameDuration = 800;    // d time units (simulation ms)
    this.slotDuration = 250;     // Contention reservation bit-slot duration (ms)

    // Current State
    this.phase = 'RESERVATION';  // 'RESERVATION' or 'TRANSMISSION'
    this.currentReservationSlot = 0; // Current bit slot 0 to N-1
    this.activeTransmittingStationIndex = -1; // Current station transmitting full frame
    this.phaseTimer = 0;

    // Reservation bitmap array of N bits [0, 0, ...]
    this.bitmap = [];

    // Stations definitions
    this.stations = [];

    // Transmission schedule for current round
    this.transmissionSchedule = [];
    this.currentSchedulePointer = 0;

    // Metrics & Statistics
    this.stats = {
      roundNumber: 1,
      totalFramesDelivered: 0,
      totalCollisions: 0,        // Always 0 in Bitmap Protocol!
      reservationSlotsPassed: 0,
      activeStationsCount: 0,
      totalPayloadTime: 0,
      totalOverheadTime: 0,
      totalSimulationTime: 0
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
        hasFrame: i === 1 || i === 3 || i === 6, // Default demo matching slide 27: S1, S3, S6 active (0 1 0 1 0 0 1 0)
        transmittedThisRound: false,
        totalTransmitted: 0,
        color: `hsl(${i * 45 + 140}, 80%, 55%)`
      });
    }

    this.phase = 'RESERVATION';
    this.currentReservationSlot = 0;
    this.phaseTimer = this.slotDuration;
    this.transmissionSchedule = [];
    this.currentSchedulePointer = 0;
    this.activeTransmittingStationIndex = -1;

    this.resetStats();
  }

  reset() {
    this.init();
    this.logger('Bitmap Protocol: Reset to initial reservation state.', 'info');
  }

  resetStats() {
    this.stats = {
      roundNumber: 1,
      totalFramesDelivered: 0,
      totalCollisions: 0,
      reservationSlotsPassed: 0,
      activeStationsCount: 0,
      totalPayloadTime: 0,
      totalOverheadTime: 0,
      totalSimulationTime: 0
    };
  }

  // Toggle whether station has a frame to send in the upcoming reservation round
  toggleStationReady(stationId, forceState) {
    if (stationId < 0 || stationId >= this.numStations) return;
    const st = this.stations[stationId];
    st.hasFrame = forceState !== undefined ? forceState : !st.hasFrame;
    this.logger(`[${st.name}] Frame queue is now ${st.hasFrame ? 'READY (1)' : 'EMPTY (0)'}.`, 'info');
  }

  // Preset: Load pattern matching Dr. Vijay Ukani Slide 27/28
  setSlidePreset() {
    // S1, S3, S6 set to 1 (0 1 0 1 0 0 1 0)
    for (let i = 0; i < this.numStations; i++) {
      this.stations[i].hasFrame = (i === 1 || i === 3 || i === 6);
    }
    this.logger(`--> Loaded Textbook Scenario: Stations S1, S3, S6 active (Bitmap: 0 1 0 1 0 0 1 0).`, 'warn');
  }

  // Preset: Heavy network load (All 8 stations have frames)
  setFullLoadPreset() {
    for (let i = 0; i < this.numStations; i++) {
      this.stations[i].hasFrame = true;
    }
    this.logger(`--> Loaded High-Load Scenario: All ${this.numStations} stations active (Bitmap: 1 1 1 1 1 1 1 1).`, 'warn');
  }

  step(deltaMs, simTime) {
    this.stats.totalSimulationTime += deltaMs;

    if (this.phase === 'RESERVATION') {
      this.stats.totalOverheadTime += deltaMs;
      this.phaseTimer -= deltaMs;

      if (this.phaseTimer <= 0) {
        // Evaluate currently active reservation bit-slot
        const slotIdx = this.currentReservationSlot;
        const station = this.stations[slotIdx];

        // Station announces 1 if it has a frame, else 0
        const announcedBit = station.hasFrame ? 1 : 0;
        this.bitmap[slotIdx] = announcedBit;
        this.stats.reservationSlotsPassed += 1;

        this.logger(`[Reservation Slot ${slotIdx}] Station S${slotIdx} broadcasts: "${announcedBit}"`, announcedBit === 1 ? 'success' : 'info');

        this.currentReservationSlot += 1;
        this.phaseTimer = this.slotDuration;

        // Check if all N contention slots finished
        if (this.currentReservationSlot >= this.numStations) {
          // Reservation phase complete! Prepare transmission schedule
          this.logger(`\n===== RESERVATION PHASE COMPLETE =====`, 'warn');
          this.logger(`Global Shared Bitmap: [ ${this.bitmap.join('  ')} ]`, 'warn');

          this.transmissionSchedule = [];
          for (let i = 0; i < this.numStations; i++) {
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
            const st = this.stations[this.activeTransmittingStationIndex];
            this.logger(`>> DATA PHASE: Station ${st.name} transmitting frame (Duration: ${this.frameDuration}ms)...`, 'info');
          } else {
            // No stations had frames to send; loop to next reservation cycle
            this.logger(`>> No stations reserved frames. Starting Round ${this.stats.roundNumber + 1}...`, 'info');
            this.startNewReservationCycle();
          }
        }
      }
    } else if (this.phase === 'TRANSMISSION') {
      this.stats.totalPayloadTime += deltaMs;
      this.phaseTimer -= deltaMs;

      if (this.phaseTimer <= 0) {
        // Current station finished transmission
        const currentStationId = this.transmissionSchedule[this.currentSchedulePointer];
        const station = this.stations[currentStationId];
        station.totalTransmitted += 1;
        station.hasFrame = false; // Packet sent!
        this.stats.totalFramesDelivered += 1;

        this.logger(`[${station.name}] ✅ Frame delivered with ZERO collisions!`, 'success');

        this.currentSchedulePointer += 1;

        if (this.currentSchedulePointer < this.transmissionSchedule.length) {
          // Next reserved station transmits
          this.activeTransmittingStationIndex = this.transmissionSchedule[this.currentSchedulePointer];
          this.phaseTimer = this.frameDuration;
          const nextStation = this.stations[this.activeTransmittingStationIndex];
          this.logger(`>> DATA PHASE: Station ${nextStation.name} transmitting frame (${this.currentSchedulePointer + 1}/${this.transmissionSchedule.length})...`, 'info');
        } else {
          // All reserved stations finished their transmissions
          this.logger(`\n===== DATA TRANSMISSION COMPLETE =====`, 'success');
          this.logger(`All ${this.transmissionSchedule.length} frames transmitted in order without contention. Starting next cycle...`, 'info');
          this.startNewReservationCycle();
        }
      }
    }
  }

  startNewReservationCycle() {
    this.stats.roundNumber += 1;
    this.phase = 'RESERVATION';
    this.currentReservationSlot = 0;
    this.phaseTimer = this.slotDuration;
    this.bitmap = new Array(this.numStations).fill(0);
    this.transmissionSchedule = [];
    this.currentSchedulePointer = 0;
    this.activeTransmittingStationIndex = -1;
  }

  // Calculate Slide 29 theoretical metrics vs simulated
  getMetrics() {
    const N = this.numStations;
    const d = this.frameDuration / this.slotDuration; // Frame size normalized to slot units
    const k = this.stats.activeStationsCount || 1;

    // Formulas from Slide 29:
    // Low load (1 station): efficiency = d / (d + N)
    // High load (N stations): efficiency = d / (d + 1)
    const theoreticalLowLoadEff = (d / (d + N)) * 100;
    const theoreticalHighLoadEff = (d / (d + 1)) * 100;

    const actualEfficiency = this.stats.totalSimulationTime > 0
      ? (this.stats.totalPayloadTime / this.stats.totalSimulationTime) * 100
      : 0;

    return {
      roundNumber: this.stats.roundNumber,
      phase: this.phase,
      currentSlot: this.phase === 'RESERVATION' ? this.currentReservationSlot : 'N/A',
      activeTransmitter: this.activeTransmittingStationIndex >= 0 ? `S${this.activeTransmittingStationIndex}` : 'None',
      totalDelivered: this.stats.totalFramesDelivered,
      collisions: 0, // Guarantees 0
      actualEfficiencyPct: actualEfficiency.toFixed(1),
      theoreticalLowLoadEffPct: theoreticalLowLoadEff.toFixed(1),
      theoreticalHighLoadEffPct: theoreticalHighLoadEff.toFixed(1),
      overheadSlotsPerFrame: (N / Math.max(1, k)).toFixed(2)
    };
  }
}

window.BitmapSimulator = BitmapSimulator;
