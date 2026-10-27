const { useState, useEffect, useRef } = window.React || (typeof React !== 'undefined' ? React : {});


export function CsmaCdComponent({ sim }) {
  const nodes = sim.nodes || [];
  const signals = sim.busSignals || [];
  const collisions = sim.collisionSpots || [];

  const stateColors = {
    IDLE: 'bg-slate-700 text-slate-300 border-slate-600',
    SENSING: 'bg-purple-900/80 text-purple-200 border-purple-500 animate-pulse',
    TRANSMITTING: 'bg-sky-600 text-white border-sky-400 shadow-lg shadow-sky-500/40',
    JAMMING: 'bg-orange-600 text-white border-orange-400 animate-bounce',
    BACKOFF: 'bg-amber-600/90 text-amber-100 border-amber-400',
    SUCCESS: 'bg-emerald-600 text-white border-emerald-400 shadow-md shadow-emerald-500/30'
  };

  return (
    <div className="space-y-6">
      {/* Bus Visualization Viewport */}
      <div className="relative bg-slate-950 border border-slate-800 rounded-2xl p-6 min-h-[300px] flex flex-col justify-center overflow-hidden shadow-2xl">
        {/* Background Grid Pattern */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:2rem_2rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-30 pointer-events-none" />

        {/* Bus Title & Cable Terminations */}
        <div className="flex justify-between items-center text-xs font-mono text-slate-400 mb-12 px-4 z-10">
          <span className="bg-slate-800 px-2.5 py-1 rounded border border-slate-700">50Ω Terminator (Left)</span>
          <span className="font-semibold text-slate-300 tracking-wider">COAXIAL BUS MEDIUM (1000m IEEE 802.3 BASEBAND)</span>
          <span className="bg-slate-800 px-2.5 py-1 rounded border border-slate-700">50Ω Terminator (Right)</span>
        </div>

        {/* Stations Lineup */}
        <div className="relative w-full h-32 mb-6 z-10">
          {nodes.map((node) => {
            const leftPercent = (node.x / sim.busLength) * 100;
            return (
              <div
                key={node.id}
                className="absolute -translate-x-1/2 flex flex-col items-center transition-all duration-75"
                style={{ left: `${leftPercent}%` }}
              >
                {/* Station Box */}
                <div
                  className={`w-28 p-2.5 rounded-xl border text-center shadow-lg transition-all ${
                    stateColors[node.state] || 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  <div className="font-bold text-sm tracking-wide">{node.name}</div>
                  <div className="text-[11px] font-mono mt-0.5 uppercase tracking-wider font-semibold">
                    {node.state}
                  </div>
                  {node.state === 'BACKOFF' && (
                    <div className="text-[10px] font-mono text-amber-200 mt-0.5">
                      k={node.collisionCount} ({Math.ceil(node.backoffRemainingTime)}ms)
                    </div>
                  )}
                  {node.queue > 0 && (
                    <div className="text-[10px] text-sky-200 mt-0.5">
                      Queue: {node.queue}
                    </div>
                  )}
                </div>

                {/* Drop Cable (Tap to Bus) */}
                <div className="w-0.5 h-10 bg-slate-600 my-1 relative">
                  <div className="absolute -bottom-1 -left-1 w-2.5 h-2.5 rounded-full bg-slate-400 border border-slate-900" />
                </div>

                {/* Send Button */}
                <button
                  onClick={() => sim.injectPacket(node.id)}
                  className="mt-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-800 hover:bg-sky-600 text-slate-200 hover:text-white border border-slate-700 hover:border-sky-500 transition-colors shadow"
                >
                  + Frame
                </button>
              </div>
            );
          })}
        </div>

        {/* Physical Bus Wire */}
        <div className="relative w-full h-3 bg-slate-800 rounded-full border border-slate-700 z-10 shadow-inner">
          {/* Signals Traveling on the Bus */}
          {signals.map((sig, idx) => {
            const leftPct = (sig.leftX / sim.busLength) * 100;
            const rightPct = (sig.rightX / sim.busLength) * 100;
            const widthPct = Math.max(0.5, rightPct - leftPct);
            const isJam = sig.type === 'JAM';

            return (
              <div
                key={idx}
                className={`absolute top-0 bottom-0 rounded-full transition-all ${
                  isJam ? 'bg-orange-500 shadow-lg shadow-orange-500/80 animate-pulse' : 'bg-sky-400 shadow-md shadow-sky-400/80'
                }`}
                style={{
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  backgroundColor: isJam ? '#f97316' : sig.color || '#38bdf8'
                }}
              />
            );
          })}

          {/* Collision Spots */}
          {collisions.map((spot, idx) => {
            const spotPct = (spot.x / sim.busLength) * 100;
            return (
              <div
                key={idx}
                className="absolute -top-6 -translate-x-1/2 z-20 flex flex-col items-center animate-bounce"
                style={{ left: `${spotPct}%` }}
              >
                <span className="bg-red-600 text-white text-[11px] font-bold px-2 py-0.5 rounded-full shadow-lg shadow-red-600/50">
                  💥 COLLISION
                </span>
                <div className="w-1.5 h-3 bg-red-500" />
              </div>
            );
          })}
        </div>
      </div>

      {/* CSMA/CD Quick Presets & Explanation */}
      <div className="flex flex-wrap gap-3 items-center justify-between p-4 bg-slate-900 border border-slate-800 rounded-xl">
        <div className="flex gap-3">
          <button
            onClick={() => {
              sim.injectPacket(0);
              sim.injectPacket(4);
            }}
            className="px-4 py-2 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white font-medium text-sm rounded-lg shadow-lg shadow-red-500/20 transition-all"
          >
            💥 Force Collision (Node A & E)
          </button>
          <button
            onClick={() => sim.injectPacket(2)}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm rounded-lg border border-slate-700 transition-all"
          >
            Clean Transmit (Node C)
          </button>
          <button
            onClick={() => sim.reset()}
            className="px-4 py-2 bg-slate-800 hover:bg-red-950/60 text-slate-300 hover:text-red-300 font-medium text-sm rounded-lg border border-slate-700 hover:border-red-800 transition-all"
          >
            Reset Nodes
          </button>
        </div>

        <div className="text-xs text-slate-400 font-mono">
          Backoff Formula: k ∈ [0, 2<sup>min(m, 10)</sup> - 1] × SlotTime
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. CSMA/CA COMPONENT (Wireless 802.11 DCF, RTS/CTS, SIFS/DIFS & NAV)
// ============================================================================
export function CsmaCaComponent({ sim }) {
  const stations = sim.stations || [];
  const medium = sim.medium || { state: 'IDLE', currentSender: null };
  const [selectedTx, setSelectedTx] = useState([true, false, false]);
  const [targetRx, setTargetRx] = useState([1, 0, 1]);

  const stateBadges = {
    IDLE: 'bg-slate-800 text-slate-300 border-slate-700',
    DIFS_WAIT: 'bg-amber-950/80 text-amber-300 border-amber-600 animate-pulse',
    BACKOFF: 'bg-amber-600 text-white border-amber-400 shadow-md shadow-amber-500/30',
    WAITING_MEDIUM: 'bg-orange-950/80 text-orange-300 border-orange-700',
    TRANSMITTING_RTS: 'bg-yellow-600 text-white border-yellow-400 shadow-md shadow-yellow-500/30',
    WAIT_SIFS_CTS: 'bg-purple-950/80 text-purple-300 border-purple-700',
    SEND_CTS: 'bg-emerald-600 text-white border-emerald-400 shadow-md shadow-emerald-500/30',
    WAIT_SIFS_DATA: 'bg-purple-950/80 text-purple-300 border-purple-700',
    TRANSMITTING_DATA: 'bg-sky-600 text-white border-sky-400 shadow-lg shadow-sky-500/40 animate-pulse',
    WAIT_SIFS_ACK: 'bg-purple-950/80 text-purple-300 border-purple-700',
    SEND_ACK: 'bg-emerald-600 text-white border-emerald-400 shadow-md shadow-emerald-500/30',
    SUCCESS: 'bg-emerald-500 text-white border-emerald-300 shadow-lg shadow-emerald-500/40'
  };

  const handleSendCustom = () => {
    selectedTx.forEach((checked, i) => {
      if (checked) {
        sim.injectPacket(i, targetRx[i]);
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Channel Medium Status Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div
            className={`w-3.5 h-3.5 rounded-full ${
              medium.state === 'IDLE' ? 'bg-emerald-500' : 'bg-amber-500 animate-ping'
            }`}
          />
          <div>
            <div className="text-xs uppercase tracking-wider font-mono text-slate-400">Wireless Medium</div>
            <div className="text-lg font-bold text-white tracking-wide font-mono">
              {medium.state === 'IDLE' ? 'IDLE (Medium Available)' : medium.state}
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          {['DIFS', 'SIFS', 'RTS', 'CTS', 'DATA', 'ACK'].map((tag) => {
            const active = medium.state.includes(tag);
            return (
              <span
                key={tag}
                className={`px-3 py-1 text-xs font-mono font-bold rounded-lg border transition-all ${
                  active
                    ? 'bg-sky-600 border-sky-400 text-white shadow-md shadow-sky-500/30 scale-105'
                    : 'bg-slate-800/80 border-slate-700 text-slate-400'
                }`}
              >
                {tag}
              </span>
            );
          })}
        </div>
      </div>

      {/* Spatial Stations Layout */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-8 relative min-h-[320px] flex items-center justify-around shadow-2xl overflow-hidden">
        {/* Coverage Rings Simulation */}
        <div className="absolute inset-0 flex items-center justify-center opacity-10 pointer-events-none">
          <div className="w-[500px] h-[500px] rounded-full border border-sky-400 animate-pulse" />
        </div>

        {stations.slice(0, 3).map((st, idx) => {
          const isSender = medium.currentSender === st.id;
          const isTarget =
            medium.currentSender !== null && stations[medium.currentSender]?.targetId === st.id;
          const isNav =
            medium.state !== 'IDLE' &&
            medium.currentSender !== null &&
            !isSender &&
            !isTarget;

          return (
            <div key={st.id} className="relative z-10 flex flex-col items-center">
              {/* Antenna Icon */}
              <div className="text-2xl mb-1">📡</div>

              {/* Station Circle Card */}
              <div
                className={`w-44 p-4 rounded-2xl border text-center transition-all shadow-xl ${
                  stateBadges[st.state] || 'bg-slate-800 text-slate-300 border-slate-700'
                } ${isSender ? 'ring-4 ring-sky-500/40 scale-105' : ''}`}
              >
                <div className="font-bold text-base text-white">{st.name}</div>
                <div className="text-xs font-mono font-bold mt-1 uppercase tracking-wider">
                  {st.state}
                </div>

                {st.state === 'BACKOFF' && (
                  <div className="text-xs font-mono font-bold text-amber-200 mt-1">
                    Backoff: {st.backoffSlots} slots
                  </div>
                )}

                {isNav && (
                  <div className="mt-2 text-[10px] font-mono font-bold bg-red-600/90 text-white px-2 py-0.5 rounded shadow">
                    NAV Active (Defer)
                  </div>
                )}
              </div>

              {/* Station Tag */}
              <span className="mt-2 text-xs font-mono text-slate-400">
                {idx === 0 ? 'Transmitter A' : idx === 1 ? 'Access Point / Recv' : 'Hidden Terminal C'}
              </span>
            </div>
          );
        })}
      </div>

      {/* CSMA/CA Interactive Trigger Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="text-sm font-semibold text-slate-200">Manual Station Transmission Settings:</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex items-center gap-3 p-3 bg-slate-950 border border-slate-800 rounded-lg text-sm"
            >
              <label className="flex items-center gap-2 cursor-pointer text-slate-200 font-medium flex-1">
                <input
                  type="checkbox"
                  checked={selectedTx[i]}
                  onChange={(e) => {
                    const next = [...selectedTx];
                    next[i] = e.target.checked;
                    setSelectedTx(next);
                  }}
                  className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500 bg-slate-800 border-slate-700"
                />
                Transmit {stations[i]?.name || `Node ${i + 1}`}
              </label>
              <span className="text-xs text-slate-400 font-mono">to</span>
              <select
                value={targetRx[i]}
                onChange={(e) => {
                  const next = [...targetRx];
                  next[i] = parseInt(e.target.value);
                  setTargetRx(next);
                }}
                className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded px-2 py-1 font-mono focus:outline-none"
              >
                {[0, 1, 2]
                  .filter((r) => r !== i)
                  .map((r) => (
                    <option key={r} value={r}>
                      Node {r + 1}
                    </option>
                  ))}
              </select>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            onClick={handleSendCustom}
            className="px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-medium text-sm rounded-lg shadow-lg shadow-sky-600/30 transition-all"
          >
            ▶ Send Selected Frames
          </button>
          <button
            onClick={() => {
              sim.injectPacket(0, 1);
              sim.injectPacket(2, 1);
            }}
            className="px-4 py-2 bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-medium text-sm rounded-lg shadow transition-all"
          >
            Hidden Terminal Demo (Node 1 & 3 → Node 2)
          </button>
          <button
            onClick={() => sim.reset()}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-sm rounded-lg border border-slate-700 transition-all"
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. BITMAP PROTOCOL COMPONENT (N-bit Reservation Register & Ordered Tx)
// ============================================================================
export function BitmapComponent({ sim }) {
  const N = sim.numStations || 8;
  const stations = sim.stations || [];
  const bitmap = sim.bitmap || new Array(N).fill(0);
  const phase = sim.phase || 'IDLE';
  const currentSlot = sim.currentReservationSlot;
  const activeTx = sim.activeTransmittingStationIndex;

  return (
    <div className="space-y-6">
      {/* Phase Status Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <span className="text-2xl">
            {phase === 'RESERVATION' ? '📝' : phase === 'TRANSMISSION' ? '🚀' : '⏳'}
          </span>
          <div>
            <div className="text-xs uppercase tracking-wider font-mono text-slate-400">
              Bitmap Protocol State
            </div>
            <div className="text-lg font-bold text-white tracking-wide">
              {phase === 'RESERVATION' && (
                <span className="text-amber-400">
                  PHASE 1: CONTENTION / RESERVATION (Slot S{currentSlot} of {N})
                </span>
              )}
              {phase === 'TRANSMISSION' && (
                <span className="text-emerald-400">
                  PHASE 2: COLLISION-FREE DATA TRANSMISSION (Orderly Delivery)
                </span>
              )}
              {phase === 'IDLE' && <span className="text-slate-300">IDLE (Ready for New Cycle)</span>}
            </div>
          </div>
        </div>

        <div className="text-xs font-mono text-slate-400 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
          Efficiency: <span className="text-emerald-400 font-bold">d / (d + 1)</span> (Zero Collision)
        </div>
      </div>

      {/* 8-bit Reservation Bitmap Register */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
        <div className="text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold text-center">
          RESERVATION BITMAP REGISTER (1 Mini-Slot per Station)
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
          {Array.from({ length: N }).map((_, i) => {
            const isCurSlot = phase === 'RESERVATION' && currentSlot === i;
            const bit = bitmap[i] || 0;

            return (
              <div
                key={i}
                className={`p-3 rounded-xl border text-center transition-all ${
                  isCurSlot
                    ? 'bg-amber-500/20 border-amber-400 ring-2 ring-amber-400 shadow-lg shadow-amber-500/20 scale-105'
                    : bit === 1
                    ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                <div className="text-xs font-mono text-slate-400">S{i}</div>
                <div
                  className={`text-2xl font-mono font-bold my-1 ${
                    bit === 1 ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {bit}
                </div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                  {isCurSlot ? 'Scanning' : bit === 1 ? 'Reserved' : 'Empty'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 8 Stations Queue Toggles & Live Transmitter Display */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
        <div className="text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">
          Network Stations Status (Click to Queue / Dequeue Frame):
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {stations.map((st, i) => {
            const isTransmitting = phase === 'TRANSMISSION' && activeTx === i;

            return (
              <div
                key={i}
                onClick={() => sim.toggleStationReady(i)}
                className={`cursor-pointer p-3 rounded-xl border text-center transition-all ${
                  isTransmitting
                    ? 'bg-emerald-600 text-white border-emerald-400 ring-4 ring-emerald-500/40 shadow-xl scale-105 animate-pulse'
                    : st.hasFrame
                    ? 'bg-sky-950/80 border-sky-500 text-sky-200 shadow-md shadow-sky-500/20'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="font-bold text-sm text-slate-200">{st.name}</div>
                <div
                  className={`text-xs font-mono font-semibold my-1 ${
                    st.hasFrame ? 'text-sky-300' : 'text-slate-500'
                  }`}
                >
                  {st.hasFrame ? 'QUEUED [1]' : 'IDLE [0]'}
                </div>
                <div className="text-[10px] font-mono text-slate-400">Tx: {st.totalTransmitted}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bitmap Action Buttons */}
      <div className="flex flex-wrap gap-3 p-4 bg-slate-900 border border-slate-800 rounded-xl">
        <button
          onClick={() => phase === 'IDLE' && sim.startContention()}
          disabled={phase !== 'IDLE'}
          className={`px-5 py-2.5 font-medium text-sm rounded-lg shadow-lg transition-all ${
            phase === 'IDLE'
              ? 'bg-sky-600 hover:bg-sky-500 text-white shadow-sky-600/30'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          ▶ Start Contention Period (4s)
        </button>
        <button
          onClick={() => sim.setFullLoadPreset()}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm rounded-lg shadow-md shadow-emerald-600/30 transition-all"
        >
          🚀 Full Load (All 8 Ready)
        </button>
        <button
          onClick={() => {
            sim.reset();
            sim.toggleStationReady(1);
            sim.toggleStationReady(3);
            sim.toggleStationReady(6);
          }}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm rounded-lg border border-slate-700 transition-all"
        >
          📖 Textbook Preset (S1, S3, S6)
        </button>
        <button
          onClick={() => sim.reset()}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-sm rounded-lg border border-slate-700 transition-all"
        >
          Reset
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 4. MAIN APP CONTAINER (Tabs, Playback Loop & Global Metrics)
// ============================================================================
export default function App() {
  // Protocol Simulator Instances (persisted across renders)
  const csmaCdRef = useRef(null);
  const csmaCaRef = useRef(null);
  const bitmapRef = useRef(null);

  if (!csmaCdRef.current && window.CsmaCdSimulator) {
    csmaCdRef.current = new window.CsmaCdSimulator();
  }
  if (!csmaCaRef.current && window.CsmaCaSimulator) {
    csmaCaRef.current = new window.CsmaCaSimulator();
  }
  if (!bitmapRef.current && window.BitmapSimulator) {
    bitmapRef.current = new window.BitmapSimulator();
  }

  const [activeTab, setActiveTab] = useState('csmacd'); // 'csmacd' | 'csmaca' | 'bitmap'
  const [isRunning, setIsRunning] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [, setTick] = useState(0);

  const activeSim =
    activeTab === 'csmacd'
      ? csmaCdRef.current
      : activeTab === 'csmaca'
      ? csmaCaRef.current
      : bitmapRef.current;

  // Discrete-time Animation Loop
  useEffect(() => {
    let animId;
    let lastTime = performance.now();

    const loop = (currTime) => {
      const dt = Math.min(50, currTime - lastTime) * speed;
      lastTime = currTime;

      if (isRunning && activeSim) {
        activeSim.step(dt, currTime);
        setTick((t) => (t + 1) % 1000000); // trigger React re-render
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [isRunning, speed, activeSim]);

  // Read live metrics
  const metrics = activeSim?.getMetrics ? activeSim.getMetrics() : {};

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-sky-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">
              MAC Sublayer Protocols Simulator
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Interactive Computer Networks Laboratory System • Tanenbaum Chapter 4 & Dr. Vijay Ukani Reference
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-sky-950 text-sky-300 border border-sky-800">
              IEEE 802.3 CSMA/CD
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-purple-950 text-purple-300 border border-purple-800">
              IEEE 802.11 CSMA/CA
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800">
              Bitmap Protocol
            </span>
          </div>
        </header>

        {/* Protocol Navigation Tabs */}
        <nav className="flex space-x-2 bg-slate-900 p-1.5 rounded-xl border border-slate-800">
          {[
            { id: 'csmacd', label: 'CSMA/CD (Wired Ethernet)' },
            { id: 'csmaca', label: 'CSMA/CA (Wireless DCF)' },
            { id: 'bitmap', label: 'Basic Bitmap (Reservation)' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2.5 px-4 rounded-lg font-medium text-sm transition-all ${
                activeTab === tab.id
                  ? 'bg-sky-600 text-white shadow-lg shadow-sky-600/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Global Simulation Playback Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsRunning(!isRunning)}
              className={`px-5 py-2 rounded-lg font-medium text-sm flex items-center gap-2 transition-all shadow ${
                isRunning
                  ? 'bg-amber-600 hover:bg-amber-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              <span>{isRunning ? '⏸ Pause' : '▶ Play'}</span>
            </button>

            <button
              onClick={() => activeSim?.reset && activeSim.reset()}
              className="px-3 py-2 rounded-lg font-medium text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
            >
              Reset Protocol
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-slate-400">Simulation Speed:</span>
            <input
              type="range"
              min="0.25"
              max="3"
              step="0.25"
              value={speed}
              onChange={(e) => setSpeed(parseFloat(e.target.value))}
              className="w-32 accent-sky-500 cursor-pointer"
            />
            <span className="text-xs font-mono text-sky-400 font-bold min-w-[32px]">{speed}x</span>
          </div>
        </div>

        {/* Active Protocol Viewport */}
        <main>
          {activeTab === 'csmacd' && csmaCdRef.current && (
            <CsmaCdComponent sim={csmaCdRef.current} />
          )}
          {activeTab === 'csmaca' && csmaCaRef.current && (
            <CsmaCaComponent sim={csmaCaRef.current} />
          )}
          {activeTab === 'bitmap' && bitmapRef.current && (
            <BitmapComponent sim={bitmapRef.current} />
          )}
        </main>

        {/* Live Performance Analytics Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400 font-medium">Frames Successfully Delivered</div>
            <div className="text-2xl font-bold text-emerald-400 font-mono mt-1">
              {metrics.totalSuccessful ?? metrics.totalDelivered ?? 0}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400 font-medium">Collisions Detected</div>
            <div className="text-2xl font-bold text-rose-500 font-mono mt-1">
              {metrics.totalCollisions ?? metrics.collisions ?? 0}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400 font-medium">Medium / Channel Status</div>
            <div className="text-lg font-bold text-sky-400 font-mono mt-1">
              {metrics.channelState || metrics.phase || 'IDLE'}
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="text-center text-xs text-slate-500 pt-6 border-t border-slate-900">
          Computer Networks Assignment • Department of Computer Science & Engineering • Dr. Vijay Ukani / Tanenbaum Reference
        </footer>
      </div>
    </div>
  );
}

// Browser Mount Target
if (typeof document !== 'undefined') {
  const mount = () => {
    const rootEl = document.getElementById('root');
    if (rootEl && window.ReactDOM) {
      if (window.ReactDOM.createRoot) {
        window.ReactDOM.createRoot(rootEl).render(<App />);
      } else {
        window.ReactDOM.render(<App />, rootEl);
      }
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
}
