class CsmaCaSimulator {
  constructor(logger) {
    this.name = 'CSMA/CA';
    this.logger = logger || console.log;
    this.slotTime = 500;
    this.difsTime = 1500;
    this.sifsTime = 1000;
    this.rtsDuration = 2000;
    this.ctsDuration = 2000;
    this.dataDuration = 4000;
    this.ackDuration = 2000;
    this.init();
  }
  init() {
    this.stations = Array.from(
      { length: 3 }, (_, i) => ({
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
    this.medium = { state: 'IDLE', transmitters: [], timer: 0, currentSender: null };
    this.stats = { totalGenerated: 0, totalSuccessful: 0, totalCollisions: 0, ackSent: 0 };
  }

  reset() {
    this.init(); this.logger('CSMA/CA reset', 'info');
  }
  injectPacket(sId, rId, cBackoff = null) {
    const st = this.stations[sId];
    // idle or success (transmitted once)
    if (!st || (st.state !== 'IDLE' && st.state !== 'SUCCESS')) return;

    st.hasPacket = true;
    st.targetId = rId;
    this.stats.totalGenerated++;

    if (this.medium.state === 'IDLE' && st.state === 'IDLE') {
      st.state = 'DIFS_WAIT';
      st.difsTimer = this.difsTime;
      st.backoffSlots = 0;
      st.elapsedSlots = 0;
    } else {
      st.backoffSlots = cBackoff !== null ? cBackoff : Math.floor(Math.random() * 4) + 2;
      st.elapsedSlots = 0;
      st.slotTimer = 0;
      st.state = 'WAITING_MEDIUM';
    }
  }
  runSlideDemo() { this.init(); }
  step(dMs) {
    const m = this.medium, s = this.stations;
    if (m.state.startsWith('BUSY_') || m.state.startsWith('SIFS_')) {
      m.timer -= dMs;
      if (m.timer <= 0) {
        const cS = s[m.currentSender],
          tS = cS && cS.targetId !== null ? s[cS.targetId] : null;
        if (m.state === 'BUSY_RTS') {
          m.state = 'SIFS_CTS';
          m.timer = this.sifsTime;
          if (tS) tS.state = 'WAIT_SIFS_CTS';
        }
        else if (m.state === 'SIFS_CTS') {
          m.state = 'BUSY_CTS';
          m.timer = this.ctsDuration;
          if (tS) tS.state = 'SEND_CTS';
        }
        else if (m.state === 'BUSY_CTS') {
          m.state = 'SIFS_DATA';
          m.timer = this.sifsTime;
          if (tS) {
            cS.state = 'WAIT_SIFS_DATA';
            tS.state = 'IDLE';
          }
        }
        else if (m.state === 'SIFS_DATA') {
          m.state = 'BUSY_DATA';
          m.timer = this.dataDuration;
          if (cS) cS.state = 'TRANSMITTING_DATA';
        }
        else if (m.state === 'BUSY_DATA') {
          m.state = 'SIFS_ACK';
          m.timer = this.sifsTime;
          if (tS) tS.state = 'WAIT_SIFS_ACK';
        }
        else if (m.state === 'SIFS_ACK') {
          m.state = 'BUSY_ACK';
          m.timer = this.ackDuration;
          if (tS) { tS.state = 'SEND_ACK'; this.stats.ackSent++; }
        }
        else if (m.state === 'BUSY_ACK') {
          m.state = 'IDLE'; if (tS) tS.state = 'IDLE';
          if (cS) { cS.state = 'SUCCESS'; cS.txTimer = 400; cS.hasPacket = false; this.stats.totalSuccessful++; }
          m.currentSender = null;
        }
        else if (m.state === 'BUSY_COLLISION') {
          m.state = 'IDLE';
          s.forEach(st => { if (st.state === 'TRANSMITTING_RTS') { st.backoffSlots = Math.floor(Math.random() * 8) + 2; st.elapsedSlots = 0; st.slotTimer = 0; st.state = 'WAITING_MEDIUM'; } });
        }
      }
    }
    const attempting = [], isBusy = m.state !== 'IDLE';
    s.forEach(st => {
      if (['WAIT_SIFS_CTS', 'SEND_CTS', 'WAIT_SIFS_DATA', 'TRANSMITTING_DATA', 'WAIT_SIFS_ACK', 'SEND_ACK'].includes(st.state)) return;
      //station which is waiting (now can transmit)
      if (st.state === 'WAITING_MEDIUM' && !isBusy) {
        st.state = 'DIFS_WAIT';
        st.difsTimer = this.difsTime;
      }
      else if (st.state === 'DIFS_WAIT') {
        if (isBusy) st.state = 'WAITING_MEDIUM';
        else {
          st.difsTimer -= dMs;
          if (st.difsTimer <= 0) {
            if (st.backoffSlots > 0) {
              st.state = 'BACKOFF'; st.slotTimer = 0;
            }
            else attempting.push(st);
          }
        }
      }
      //medium idle hase to j time dec thse nkr pause 
      else if (st.state === 'BACKOFF') {
        if (!isBusy) {
          st.slotTimer += dMs;
          if (st.slotTimer >= this.slotTime) {
            st.slotTimer -= this.slotTime;
            st.backoffSlots--;
            st.elapsedSlots++;
            if (st.backoffSlots <= 0) attempting.push(st);
          }
        }
      }
      else if (st.state === 'SUCCESS') {
        st.txTimer -= dMs;
        if (st.txTimer <= 0) {
          st.state = 'IDLE';
          st.backoffSlots = 0;
          st.elapsedSlots = 0;
          st.targetId = null;
        }
      }
    });
    if (attempting.length === 1) {
      const st = attempting[0];
      if (m.state === 'IDLE') {
        st.state = 'TRANSMITTING_RTS';
        m.state = 'BUSY_RTS';
        m.timer = this.rtsDuration;
        m.currentSender = st.id;
      }
    }
    // Colision Detection
    else if (attempting.length > 1) {
      this.stats.totalCollisions++;
      m.state = 'BUSY_COLLISION';
      m.timer = this.rtsDuration;
      attempting.forEach(st => st.state = 'TRANSMITTING_RTS');
    }
  }
  getMetrics() {
    return { totalGenerated: this.stats.totalGenerated, totalSuccessful: this.stats.totalSuccessful, totalCollisions: this.stats.totalCollisions, ackSent: this.stats.ackSent, channelState: this.medium.state };
  }
}
window.CsmaCaSimulator = CsmaCaSimulator;
