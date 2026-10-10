/**
 * csma_ca.js
 * Implementation of 802.11 CSMA/CA Access Method II (with RTS/CTS)
 * Updated for dynamic stations
 */

class CsmaCaSimulator {
  constructor(logger) {
    this.name = 'CSMA/CA';
    this.logger = logger || console.log;

    this.slotTime = 500;     // 1 slot = 500ms
    this.difsTime = 1500;    // DIFS = 3 slots
    this.sifsTime = 1000;    // SIFS = 2 slots (made it longer for observability)
    this.rtsDuration = 2000; // RTS frame duration
    this.ctsDuration = 2000; // CTS frame duration
    this.dataDuration = 4000;// DATA frame duration
    this.ackDuration = 2000; // ACK duration

    this.stations = [];
    this.medium = {
      state: 'IDLE',
      transmitters: [],
      timer: 0,
      currentSender: null
    };

    this.stats = {
      totalGenerated: 0,
      totalSuccessful: 0,
      totalCollisions: 0,
      ackSent: 0
    };

    this.init();
  }

  init() {
    this.stations = Array.from({ length: 3 }, (_, i) => ({
      id: i,
      name: `Node ${i + 1}`,
      state: 'IDLE',
      hasPacket: false,
      targetId: null,
      backoffSlots: 0,
      elapsedSlots: 0,
      difsTimer: 0,
      slotTimer: 0,
      txTimer: 0
    }));

    this.medium = {
      state: 'IDLE',
      transmitters: [],
      timer: 0,
      currentSender: null
    };

    this.resetStats();
  }

  reset() {
    this.init();
    this.logger('CSMA/CA reset to initial state.', 'info');
  }

  resetStats() {
    this.stats = {
      totalGenerated: 0,
      totalSuccessful: 0,
      totalCollisions: 0,
      ackSent: 0
    };
  }

  // Trigger packet arrival
  injectPacket(senderId, receiverId, customBackoff = null) {
    const st = this.stations[senderId];
    if (!st || st.state !== 'IDLE' && st.state !== 'SUCCESS') return; // Basic restriction

    st.hasPacket = true;
    st.targetId = receiverId;
    this.stats.totalGenerated += 1;

    const isBusy = (this.medium.state !== 'IDLE');

    if (!isBusy && st.state === 'IDLE') {
      st.state = 'DIFS_WAIT';
      st.difsTimer = this.difsTime;
      st.backoffSlots = 0;
      st.elapsedSlots = 0;
    } else {
      st.backoffSlots = customBackoff !== null ? customBackoff : (Math.floor(Math.random() * 4) + 2);
      st.elapsedSlots = 0;
      st.slotTimer = 0;
      st.state = 'WAITING_MEDIUM';
    }
  }

  runSlideDemo() {
    this.init();
  }

  step(deltaMs, simTime) {
    const isMediumBusy = (this.medium.state !== 'IDLE');

    // 1. Advance Medium & Receiver
    if (this.medium.state === 'BUSY_RTS') {
      this.medium.timer -= deltaMs;
      if (this.medium.timer <= 0) {
        this.medium.state = 'SIFS_CTS';
        this.medium.timer = this.sifsTime;
        const currentSender = this.stations[this.medium.currentSender];
        if (currentSender && currentSender.targetId !== null) {
            this.stations[currentSender.targetId].state = 'WAIT_SIFS_CTS';
        }
      }
    } else if (this.medium.state === 'SIFS_CTS') {
      this.medium.timer -= deltaMs;
      if (this.medium.timer <= 0) {
        this.medium.state = 'BUSY_CTS';
        this.medium.timer = this.ctsDuration;
        const currentSender = this.stations[this.medium.currentSender];
        if (currentSender && currentSender.targetId !== null) {
            this.stations[currentSender.targetId].state = 'SEND_CTS';
        }
      }
    } else if (this.medium.state === 'BUSY_CTS') {
      this.medium.timer -= deltaMs;
      if (this.medium.timer <= 0) {
        this.medium.state = 'SIFS_DATA';
        this.medium.timer = this.sifsTime;
        const currentSender = this.stations[this.medium.currentSender];
        if (currentSender && currentSender.targetId !== null) {
            currentSender.state = 'WAIT_SIFS_DATA';
            this.stations[currentSender.targetId].state = 'IDLE'; // receiver goes idle waiting for data
        }
      }
    } else if (this.medium.state === 'SIFS_DATA') {
      this.medium.timer -= deltaMs;
      if (this.medium.timer <= 0) {
        this.medium.state = 'BUSY_DATA';
        this.medium.timer = this.dataDuration;
        const currentSender = this.stations[this.medium.currentSender];
        if (currentSender) {
            currentSender.state = 'TRANSMITTING_DATA';
        }
      }
    } else if (this.medium.state === 'BUSY_DATA') {
      this.medium.timer -= deltaMs;
      if (this.medium.timer <= 0) {
        this.medium.state = 'SIFS_ACK';
        this.medium.timer = this.sifsTime;
        const currentSender = this.stations[this.medium.currentSender];
        if (currentSender && currentSender.targetId !== null) {
            this.stations[currentSender.targetId].state = 'WAIT_SIFS_ACK';
        }
      }
    } else if (this.medium.state === 'SIFS_ACK') {
      this.medium.timer -= deltaMs;
      if (this.medium.timer <= 0) {
        this.medium.state = 'BUSY_ACK';
        this.medium.timer = this.ackDuration;
        const currentSender = this.stations[this.medium.currentSender];
        if (currentSender && currentSender.targetId !== null) {
            this.stations[currentSender.targetId].state = 'SEND_ACK';
            this.stats.ackSent += 1;
        }
      }
    } else if (this.medium.state === 'BUSY_ACK') {
      this.medium.timer -= deltaMs;
      if (this.medium.timer <= 0) {
        this.medium.state = 'IDLE';
        
        const currentSender = this.stations[this.medium.currentSender];
        if (currentSender && currentSender.targetId !== null) {
            this.stations[currentSender.targetId].state = 'IDLE';
        }

        if (currentSender) {
            currentSender.state = 'SUCCESS';
            currentSender.txTimer = 400;
            currentSender.hasPacket = false;
            this.stats.totalSuccessful += 1;
        }
        this.medium.currentSender = null;
      }
    } else if (this.medium.state === 'BUSY_COLLISION') {
      this.medium.timer -= deltaMs;
      if (this.medium.timer <= 0) {
        this.medium.state = 'IDLE';
        for (const st of this.stations) {
          if (st.state === 'TRANSMITTING_RTS') {
            st.backoffSlots = Math.floor(Math.random() * 8) + 2;
            st.elapsedSlots = 0;
            st.slotTimer = 0;
            st.state = 'WAITING_MEDIUM';
          }
        }
      }
    }

    // 2. Advance Stations
    const attemptingToTx = [];
    for (const st of this.stations) {
      if (['WAIT_SIFS_CTS', 'SEND_CTS', 'WAIT_SIFS_DATA', 'TRANSMITTING_DATA', 'WAIT_SIFS_ACK', 'SEND_ACK'].includes(st.state)) continue;

      switch (st.state) {
        case 'IDLE':
          break;

        case 'WAITING_MEDIUM': {
          if (!isMediumBusy) {
            st.state = 'DIFS_WAIT';
            st.difsTimer = this.difsTime;
          }
          break;
        }

        case 'DIFS_WAIT': {
          if (isMediumBusy) {
            st.state = 'WAITING_MEDIUM';
          } else {
            st.difsTimer -= deltaMs;
            if (st.difsTimer <= 0) {
              if (st.backoffSlots > 0) {
                st.state = 'BACKOFF';
                st.slotTimer = 0;
              } else {
                attemptingToTx.push(st);
              }
            }
          }
          break;
        }

        case 'BACKOFF': {
          if (!isMediumBusy) {
            st.slotTimer += deltaMs;
            if (st.slotTimer >= this.slotTime) {   
              st.slotTimer -= this.slotTime;
              st.backoffSlots -= 1;
              st.elapsedSlots += 1;

              if (st.backoffSlots <= 0) {
                attemptingToTx.push(st);
              }
            }
          }
          break;
        }

        case 'TRANSMITTING_RTS': {
          break;
        }

        case 'SUCCESS': {
          st.txTimer -= deltaMs;
          if (st.txTimer <= 0) {
            st.state = 'IDLE';
            st.backoffSlots = 0;
            st.elapsedSlots = 0;
            st.targetId = null;
          }
          break;
        }
      }
    }

    if (attemptingToTx.length === 1) {
      this.startSending(attemptingToTx[0]);
    } else if (attemptingToTx.length > 1) {
      this.stats.totalCollisions += 1;
      this.medium.state = 'BUSY_COLLISION';
      this.medium.timer = this.rtsDuration;
      for (const st of attemptingToTx) {
        st.state = 'TRANSMITTING_RTS';
      }
    }
  }

  startSending(st) {
    if (this.medium.state !== 'IDLE') return;
    
    st.state = 'TRANSMITTING_RTS';
    this.medium.state = 'BUSY_RTS';
    this.medium.timer = this.rtsDuration;
    this.medium.currentSender = st.id;
  }

  getMetrics() {
    return {
      totalGenerated: this.stats.totalGenerated,
      totalSuccessful: this.stats.totalSuccessful,
      totalCollisions: this.stats.totalCollisions,
      ackSent: this.stats.ackSent,
      channelState: this.medium.state
    };
  }
}

window.CsmaCaSimulator = CsmaCaSimulator;
