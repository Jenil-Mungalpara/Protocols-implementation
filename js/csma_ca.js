/**
 * csma_ca.js
 * Implementation of 802.11 CSMA/CA Access Method I
 * Updated for dynamic stations
 */

class CsmaCaSimulator {
  constructor(logger) {
    this.name = 'CSMA/CA';
    this.logger = logger || console.log;

    this.slotTime = 120;     // 1 slot = 120ms
    this.difsTime = 360;     // DIFS = 3 slots
    this.sifsTime = 120;     // SIFS = 1 slot
    this.dataDuration = 1000;// DATA frame duration
    this.ackDuration = 300;  // ACK duration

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
    this.stations = Array.from({ length: 5 }, (_, i) => ({
      id: i,
      name: `Station ${i + 1}`,
      state: 'IDLE',        // IDLE, WAITING_MEDIUM, DIFS_WAIT, BACKOFF, TRANSMITTING, WAIT_ACK, SUCCESS, SIFS_WAIT, SEND_ACK
      hasPacket: false,
      targetId: null,
      backoffSlots: 0,      // residual backoff
      elapsedSlots: 0,      // elapsed backoff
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
      this.logger(`[${st.name}] Ready to send to Station ${receiverId + 1}. Medium Free. Waiting DIFS.`, 'info');
    } else {
      st.backoffSlots = customBackoff !== null ? customBackoff : (Math.floor(Math.random() * 4) + 2);
      st.elapsedSlots = 0;
      st.slotTimer = 0;
      st.state = 'WAITING_MEDIUM';
      this.logger(`[${st.name}] Medium busy! Waiting for free IFS + random backoff.`, 'info');
    }
  }

  runSlideDemo() {
    this.init();
    this.injectPacket(0, 1, 0); // Sender 0 to 1
    setTimeout(() => {
      this.injectPacket(2, 4, 2); // Sender 2 to 4 arrives while busy
    }, 250);
  }

  step(deltaMs, simTime) {
    const isMediumBusy = (this.medium.state !== 'IDLE');

    // 1. Advance Medium & Receiver
    if (this.medium.state === 'BUSY_DATA') {
      this.medium.timer -= deltaMs;
      if (this.medium.timer <= 0) {
        this.medium.state = 'SIFS';
        this.medium.timer = this.sifsTime;
        const currentSender = this.stations[this.medium.currentSender];
        if (currentSender && currentSender.targetId !== null) {
            this.stations[currentSender.targetId].state = 'SIFS_WAIT';
        }
      }
    } else if (this.medium.state === 'SIFS') {
      this.medium.timer -= deltaMs;
      if (this.medium.timer <= 0) {
        this.medium.state = 'BUSY_ACK';
        this.medium.timer = this.ackDuration;
        const currentSender = this.stations[this.medium.currentSender];
        if (currentSender && currentSender.targetId !== null) {
            this.stations[currentSender.targetId].state = 'SEND_ACK';
            this.stats.ackSent += 1;
            this.logger(`[Station ${currentSender.targetId + 1}] Sending ACK.`, 'info');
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
            this.logger(`[${currentSender.name}] ACK received!`, 'info');
        }
        this.medium.currentSender = null;
      }
    }

    // 2. Advance Stations
    for (const st of this.stations) {
      if (st.state === 'SIFS_WAIT' || st.state === 'SEND_ACK') continue;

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
                this.startSending(st);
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
                this.startSending(st);
              }
            }
          }
          break;
        }

        case 'TRANSMITTING': {
          st.txTimer -= deltaMs;
          if (st.txTimer <= 0) {
            st.state = 'WAIT_ACK';
          }
          break;
        }

        case 'WAIT_ACK': {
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
  }

  startSending(st) {
    if (this.medium.state !== 'IDLE' && this.medium.state !== 'BUSY_DATA') return;
    
    // Very naive collision representation
    if (this.medium.state === 'BUSY_DATA') {
        this.stats.totalCollisions++;
    }

    st.state = 'TRANSMITTING';
    st.txTimer = this.dataDuration;
    this.medium.state = 'BUSY_DATA';
    this.medium.timer = this.dataDuration;
    this.medium.currentSender = st.id;
    this.logger(`[${st.name}] Sending DATA frame.`, 'info');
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
