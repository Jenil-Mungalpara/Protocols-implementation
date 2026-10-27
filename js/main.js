var SimulatorApp = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  var main_exports = {};
  __export(main_exports, {
    BitmapComponent: () => BitmapComponent,
    CsmaCaComponent: () => CsmaCaComponent,
    CsmaCdComponent: () => CsmaCdComponent,
    default: () => App
  });
  const { useState, useEffect, useRef } = window.React || (typeof React !== "undefined" ? React : {});
  function CsmaCdComponent({ sim }) {
    const nodes = sim.nodes || [];
    const signals = sim.busSignals || [];
    const collisions = sim.collisionSpots || [];
    const stateColors = {
      IDLE: "bg-slate-700 text-slate-300 border-slate-600",
      SENSING: "bg-purple-900/80 text-purple-200 border-purple-500 animate-pulse",
      TRANSMITTING: "bg-sky-600 text-white border-sky-400 shadow-lg shadow-sky-500/40",
      JAMMING: "bg-orange-600 text-white border-orange-400 animate-bounce",
      BACKOFF: "bg-amber-600/90 text-amber-100 border-amber-400",
      SUCCESS: "bg-emerald-600 text-white border-emerald-400 shadow-md shadow-emerald-500/30"
    };
    return /* @__PURE__ */ React.createElement("div", { className: "space-y-6" }, /* @__PURE__ */ React.createElement("div", { className: "relative bg-slate-950 border border-slate-800 rounded-2xl p-6 min-h-[300px] flex flex-col justify-center overflow-hidden shadow-2xl" }, /* @__PURE__ */ React.createElement("div", { className: "absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:2rem_2rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-30 pointer-events-none" }), /* @__PURE__ */ React.createElement("div", { className: "flex justify-between items-center text-xs font-mono text-slate-400 mb-12 px-4 z-10" }, /* @__PURE__ */ React.createElement("span", { className: "bg-slate-800 px-2.5 py-1 rounded border border-slate-700" }, "50\u03A9 Terminator (Left)"), /* @__PURE__ */ React.createElement("span", { className: "font-semibold text-slate-300 tracking-wider" }, "COAXIAL BUS MEDIUM (1000m IEEE 802.3 BASEBAND)"), /* @__PURE__ */ React.createElement("span", { className: "bg-slate-800 px-2.5 py-1 rounded border border-slate-700" }, "50\u03A9 Terminator (Right)")), /* @__PURE__ */ React.createElement("div", { className: "relative w-full h-32 mb-6 z-10" }, nodes.map((node) => {
      const leftPercent = node.x / sim.busLength * 100;
      return /* @__PURE__ */ React.createElement(
        "div",
        {
          key: node.id,
          className: "absolute -translate-x-1/2 flex flex-col items-center transition-all duration-75",
          style: { left: `${leftPercent}%` }
        },
        /* @__PURE__ */ React.createElement(
          "div",
          {
            className: `w-28 p-2.5 rounded-xl border text-center shadow-lg transition-all ${stateColors[node.state] || "bg-slate-800 text-slate-300 border-slate-700"}`
          },
          /* @__PURE__ */ React.createElement("div", { className: "font-bold text-sm tracking-wide" }, node.name),
          /* @__PURE__ */ React.createElement("div", { className: "text-[11px] font-mono mt-0.5 uppercase tracking-wider font-semibold" }, node.state),
          node.state === "BACKOFF" && /* @__PURE__ */ React.createElement("div", { className: "text-[10px] font-mono text-amber-200 mt-0.5" }, "k=", node.collisionCount, " (", Math.ceil(node.backoffRemainingTime), "ms)"),
          node.queue > 0 && /* @__PURE__ */ React.createElement("div", { className: "text-[10px] text-sky-200 mt-0.5" }, "Queue: ", node.queue)
        ),
        /* @__PURE__ */ React.createElement("div", { className: "w-0.5 h-10 bg-slate-600 my-1 relative" }, /* @__PURE__ */ React.createElement("div", { className: "absolute -bottom-1 -left-1 w-2.5 h-2.5 rounded-full bg-slate-400 border border-slate-900" })),
        /* @__PURE__ */ React.createElement(
          "button",
          {
            onClick: () => sim.injectPacket(node.id),
            className: "mt-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-800 hover:bg-sky-600 text-slate-200 hover:text-white border border-slate-700 hover:border-sky-500 transition-colors shadow"
          },
          "+ Frame"
        )
      );
    })), /* @__PURE__ */ React.createElement("div", { className: "relative w-full h-3 bg-slate-800 rounded-full border border-slate-700 z-10 shadow-inner" }, signals.map((sig, idx) => {
      const leftPct = sig.leftX / sim.busLength * 100;
      const rightPct = sig.rightX / sim.busLength * 100;
      const widthPct = Math.max(0.5, rightPct - leftPct);
      const isJam = sig.type === "JAM";
      return /* @__PURE__ */ React.createElement(
        "div",
        {
          key: idx,
          className: `absolute top-0 bottom-0 rounded-full transition-all ${isJam ? "bg-orange-500 shadow-lg shadow-orange-500/80 animate-pulse" : "bg-sky-400 shadow-md shadow-sky-400/80"}`,
          style: {
            left: `${leftPct}%`,
            width: `${widthPct}%`,
            backgroundColor: isJam ? "#f97316" : sig.color || "#38bdf8"
          }
        }
      );
    }), collisions.map((spot, idx) => {
      const spotPct = spot.x / sim.busLength * 100;
      return /* @__PURE__ */ React.createElement(
        "div",
        {
          key: idx,
          className: "absolute -top-6 -translate-x-1/2 z-20 flex flex-col items-center animate-bounce",
          style: { left: `${spotPct}%` }
        },
        /* @__PURE__ */ React.createElement("span", { className: "bg-red-600 text-white text-[11px] font-bold px-2 py-0.5 rounded-full shadow-lg shadow-red-600/50" }, "\u{1F4A5} COLLISION"),
        /* @__PURE__ */ React.createElement("div", { className: "w-1.5 h-3 bg-red-500" })
      );
    }))), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-3 items-center justify-between p-4 bg-slate-900 border border-slate-800 rounded-xl" }, /* @__PURE__ */ React.createElement("div", { className: "flex gap-3" }, /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: () => {
          sim.injectPacket(0);
          sim.injectPacket(4);
        },
        className: "px-4 py-2 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white font-medium text-sm rounded-lg shadow-lg shadow-red-500/20 transition-all"
      },
      "\u{1F4A5} Force Collision (Node A & E)"
    ), /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: () => sim.injectPacket(2),
        className: "px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm rounded-lg border border-slate-700 transition-all"
      },
      "Clean Transmit (Node C)"
    ), /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: () => sim.reset(),
        className: "px-4 py-2 bg-slate-800 hover:bg-red-950/60 text-slate-300 hover:text-red-300 font-medium text-sm rounded-lg border border-slate-700 hover:border-red-800 transition-all"
      },
      "Reset Nodes"
    )), /* @__PURE__ */ React.createElement("div", { className: "text-xs text-slate-400 font-mono" }, "Backoff Formula: k \u2208 [0, 2", /* @__PURE__ */ React.createElement("sup", null, "min(m, 10)"), " - 1] \xD7 SlotTime")));
  }
  function CsmaCaComponent({ sim }) {
    const stations = sim.stations || [];
    const medium = sim.medium || { state: "IDLE", currentSender: null };
    const [selectedTx, setSelectedTx] = useState([true, false, false]);
    const [targetRx, setTargetRx] = useState([1, 0, 1]);
    const stateBadges = {
      IDLE: "bg-slate-800 text-slate-300 border-slate-700",
      DIFS_WAIT: "bg-amber-950/80 text-amber-300 border-amber-600 animate-pulse",
      BACKOFF: "bg-amber-600 text-white border-amber-400 shadow-md shadow-amber-500/30",
      WAITING_MEDIUM: "bg-orange-950/80 text-orange-300 border-orange-700",
      TRANSMITTING_RTS: "bg-yellow-600 text-white border-yellow-400 shadow-md shadow-yellow-500/30",
      WAIT_SIFS_CTS: "bg-purple-950/80 text-purple-300 border-purple-700",
      SEND_CTS: "bg-emerald-600 text-white border-emerald-400 shadow-md shadow-emerald-500/30",
      WAIT_SIFS_DATA: "bg-purple-950/80 text-purple-300 border-purple-700",
      TRANSMITTING_DATA: "bg-sky-600 text-white border-sky-400 shadow-lg shadow-sky-500/40 animate-pulse",
      WAIT_SIFS_ACK: "bg-purple-950/80 text-purple-300 border-purple-700",
      SEND_ACK: "bg-emerald-600 text-white border-emerald-400 shadow-md shadow-emerald-500/30",
      SUCCESS: "bg-emerald-500 text-white border-emerald-300 shadow-lg shadow-emerald-500/40"
    };
    const handleSendCustom = () => {
      selectedTx.forEach((checked, i) => {
        if (checked) {
          sim.injectPacket(i, targetRx[i]);
        }
      });
    };
    return /* @__PURE__ */ React.createElement("div", { className: "space-y-6" }, /* @__PURE__ */ React.createElement("div", { className: "bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xl" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-3" }, /* @__PURE__ */ React.createElement(
      "div",
      {
        className: `w-3.5 h-3.5 rounded-full ${medium.state === "IDLE" ? "bg-emerald-500" : "bg-amber-500 animate-ping"}`
      }
    ), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "text-xs uppercase tracking-wider font-mono text-slate-400" }, "Wireless Medium"), /* @__PURE__ */ React.createElement("div", { className: "text-lg font-bold text-white tracking-wide font-mono" }, medium.state === "IDLE" ? "IDLE (Medium Available)" : medium.state))), /* @__PURE__ */ React.createElement("div", { className: "flex gap-2" }, ["DIFS", "SIFS", "RTS", "CTS", "DATA", "ACK"].map((tag) => {
      const active = medium.state.includes(tag);
      return /* @__PURE__ */ React.createElement(
        "span",
        {
          key: tag,
          className: `px-3 py-1 text-xs font-mono font-bold rounded-lg border transition-all ${active ? "bg-sky-600 border-sky-400 text-white shadow-md shadow-sky-500/30 scale-105" : "bg-slate-800/80 border-slate-700 text-slate-400"}`
        },
        tag
      );
    }))), /* @__PURE__ */ React.createElement("div", { className: "bg-slate-950 border border-slate-800 rounded-2xl p-8 relative min-h-[320px] flex items-center justify-around shadow-2xl overflow-hidden" }, /* @__PURE__ */ React.createElement("div", { className: "absolute inset-0 flex items-center justify-center opacity-10 pointer-events-none" }, /* @__PURE__ */ React.createElement("div", { className: "w-[500px] h-[500px] rounded-full border border-sky-400 animate-pulse" })), stations.slice(0, 3).map((st, idx) => {
      const isSender = medium.currentSender === st.id;
      const isTarget = medium.currentSender !== null && stations[medium.currentSender]?.targetId === st.id;
      const isNav = medium.state !== "IDLE" && medium.currentSender !== null && !isSender && !isTarget;
      return /* @__PURE__ */ React.createElement("div", { key: st.id, className: "relative z-10 flex flex-col items-center" }, /* @__PURE__ */ React.createElement("div", { className: "text-2xl mb-1" }, "\u{1F4E1}"), /* @__PURE__ */ React.createElement(
        "div",
        {
          className: `w-44 p-4 rounded-2xl border text-center transition-all shadow-xl ${stateBadges[st.state] || "bg-slate-800 text-slate-300 border-slate-700"} ${isSender ? "ring-4 ring-sky-500/40 scale-105" : ""}`
        },
        /* @__PURE__ */ React.createElement("div", { className: "font-bold text-base text-white" }, st.name),
        /* @__PURE__ */ React.createElement("div", { className: "text-xs font-mono font-bold mt-1 uppercase tracking-wider" }, st.state),
        st.state === "BACKOFF" && /* @__PURE__ */ React.createElement("div", { className: "text-xs font-mono font-bold text-amber-200 mt-1" }, "Backoff: ", st.backoffSlots, " slots"),
        isNav && /* @__PURE__ */ React.createElement("div", { className: "mt-2 text-[10px] font-mono font-bold bg-red-600/90 text-white px-2 py-0.5 rounded shadow" }, "NAV Active (Defer)")
      ), /* @__PURE__ */ React.createElement("span", { className: "mt-2 text-xs font-mono text-slate-400" }, idx === 0 ? "Transmitter A" : idx === 1 ? "Access Point / Recv" : "Hidden Terminal C"));
    })), /* @__PURE__ */ React.createElement("div", { className: "bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4" }, /* @__PURE__ */ React.createElement("div", { className: "text-sm font-semibold text-slate-200" }, "Manual Station Transmission Settings:"), /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-4" }, [0, 1, 2].map((i) => /* @__PURE__ */ React.createElement(
      "div",
      {
        key: i,
        className: "flex items-center gap-3 p-3 bg-slate-950 border border-slate-800 rounded-lg text-sm"
      },
      /* @__PURE__ */ React.createElement("label", { className: "flex items-center gap-2 cursor-pointer text-slate-200 font-medium flex-1" }, /* @__PURE__ */ React.createElement(
        "input",
        {
          type: "checkbox",
          checked: selectedTx[i],
          onChange: (e) => {
            const next = [...selectedTx];
            next[i] = e.target.checked;
            setSelectedTx(next);
          },
          className: "w-4 h-4 rounded text-sky-600 focus:ring-sky-500 bg-slate-800 border-slate-700"
        }
      ), "Transmit ", stations[i]?.name || `Node ${i + 1}`),
      /* @__PURE__ */ React.createElement("span", { className: "text-xs text-slate-400 font-mono" }, "to"),
      /* @__PURE__ */ React.createElement(
        "select",
        {
          value: targetRx[i],
          onChange: (e) => {
            const next = [...targetRx];
            next[i] = parseInt(e.target.value);
            setTargetRx(next);
          },
          className: "bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded px-2 py-1 font-mono focus:outline-none"
        },
        [0, 1, 2].filter((r) => r !== i).map((r) => /* @__PURE__ */ React.createElement("option", { key: r, value: r }, "Node ", r + 1))
      )
    ))), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-3 pt-2" }, /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: handleSendCustom,
        className: "px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-medium text-sm rounded-lg shadow-lg shadow-sky-600/30 transition-all"
      },
      "\u25B6 Send Selected Frames"
    ), /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: () => {
          sim.injectPacket(0, 1);
          sim.injectPacket(2, 1);
        },
        className: "px-4 py-2 bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-medium text-sm rounded-lg shadow transition-all"
      },
      "Hidden Terminal Demo (Node 1 & 3 \u2192 Node 2)"
    ), /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: () => sim.reset(),
        className: "px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-sm rounded-lg border border-slate-700 transition-all"
      },
      "Reset"
    ))));
  }
  function BitmapComponent({ sim }) {
    const N = sim.numStations || 8;
    const stations = sim.stations || [];
    const bitmap = sim.bitmap || new Array(N).fill(0);
    const phase = sim.phase || "IDLE";
    const currentSlot = sim.currentReservationSlot;
    const activeTx = sim.activeTransmittingStationIndex;
    return /* @__PURE__ */ React.createElement("div", { className: "space-y-6" }, /* @__PURE__ */ React.createElement("div", { className: "bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xl" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-3" }, /* @__PURE__ */ React.createElement("span", { className: "text-2xl" }, phase === "RESERVATION" ? "\u{1F4DD}" : phase === "TRANSMISSION" ? "\u{1F680}" : "\u23F3"), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "text-xs uppercase tracking-wider font-mono text-slate-400" }, "Bitmap Protocol State"), /* @__PURE__ */ React.createElement("div", { className: "text-lg font-bold text-white tracking-wide" }, phase === "RESERVATION" && /* @__PURE__ */ React.createElement("span", { className: "text-amber-400" }, "PHASE 1: CONTENTION / RESERVATION (Slot S", currentSlot, " of ", N, ")"), phase === "TRANSMISSION" && /* @__PURE__ */ React.createElement("span", { className: "text-emerald-400" }, "PHASE 2: COLLISION-FREE DATA TRANSMISSION (Orderly Delivery)"), phase === "IDLE" && /* @__PURE__ */ React.createElement("span", { className: "text-slate-300" }, "IDLE (Ready for New Cycle)")))), /* @__PURE__ */ React.createElement("div", { className: "text-xs font-mono text-slate-400 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800" }, "Efficiency: ", /* @__PURE__ */ React.createElement("span", { className: "text-emerald-400 font-bold" }, "d / (d + 1)"), " (Zero Collision)")), /* @__PURE__ */ React.createElement("div", { className: "bg-slate-950 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4" }, /* @__PURE__ */ React.createElement("div", { className: "text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold text-center" }, "RESERVATION BITMAP REGISTER (1 Mini-Slot per Station)"), /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-4 sm:grid-cols-8 gap-3" }, Array.from({ length: N }).map((_, i) => {
      const isCurSlot = phase === "RESERVATION" && currentSlot === i;
      const bit = bitmap[i] || 0;
      return /* @__PURE__ */ React.createElement(
        "div",
        {
          key: i,
          className: `p-3 rounded-xl border text-center transition-all ${isCurSlot ? "bg-amber-500/20 border-amber-400 ring-2 ring-amber-400 shadow-lg shadow-amber-500/20 scale-105" : bit === 1 ? "bg-emerald-950/60 border-emerald-500 text-emerald-200" : "bg-slate-900 border-slate-800 text-slate-400"}`
        },
        /* @__PURE__ */ React.createElement("div", { className: "text-xs font-mono text-slate-400" }, "S", i),
        /* @__PURE__ */ React.createElement(
          "div",
          {
            className: `text-2xl font-mono font-bold my-1 ${bit === 1 ? "text-emerald-400" : "text-slate-500"}`
          },
          bit
        ),
        /* @__PURE__ */ React.createElement("div", { className: "text-[10px] font-mono uppercase tracking-wider text-slate-500" }, isCurSlot ? "Scanning" : bit === 1 ? "Reserved" : "Empty")
      );
    }))), /* @__PURE__ */ React.createElement("div", { className: "bg-slate-950 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4" }, /* @__PURE__ */ React.createElement("div", { className: "text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold" }, "Network Stations Status (Click to Queue / Dequeue Frame):"), /* @__PURE__ */ React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3" }, stations.map((st, i) => {
      const isTransmitting = phase === "TRANSMISSION" && activeTx === i;
      return /* @__PURE__ */ React.createElement(
        "div",
        {
          key: i,
          onClick: () => sim.toggleStationReady(i),
          className: `cursor-pointer p-3 rounded-xl border text-center transition-all ${isTransmitting ? "bg-emerald-600 text-white border-emerald-400 ring-4 ring-emerald-500/40 shadow-xl scale-105 animate-pulse" : st.hasFrame ? "bg-sky-950/80 border-sky-500 text-sky-200 shadow-md shadow-sky-500/20" : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"}`
        },
        /* @__PURE__ */ React.createElement("div", { className: "font-bold text-sm text-slate-200" }, st.name),
        /* @__PURE__ */ React.createElement(
          "div",
          {
            className: `text-xs font-mono font-semibold my-1 ${st.hasFrame ? "text-sky-300" : "text-slate-500"}`
          },
          st.hasFrame ? "QUEUED [1]" : "IDLE [0]"
        ),
        /* @__PURE__ */ React.createElement("div", { className: "text-[10px] font-mono text-slate-400" }, "Tx: ", st.totalTransmitted)
      );
    }))), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-3 p-4 bg-slate-900 border border-slate-800 rounded-xl" }, /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: () => phase === "IDLE" && sim.startContention(),
        disabled: phase !== "IDLE",
        className: `px-5 py-2.5 font-medium text-sm rounded-lg shadow-lg transition-all ${phase === "IDLE" ? "bg-sky-600 hover:bg-sky-500 text-white shadow-sky-600/30" : "bg-slate-800 text-slate-500 cursor-not-allowed"}`
      },
      "\u25B6 Start Contention Period (4s)"
    ), /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: () => sim.setFullLoadPreset(),
        className: "px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm rounded-lg shadow-md shadow-emerald-600/30 transition-all"
      },
      "\u{1F680} Full Load (All 8 Ready)"
    ), /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: () => {
          sim.reset();
          sim.toggleStationReady(1);
          sim.toggleStationReady(3);
          sim.toggleStationReady(6);
        },
        className: "px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm rounded-lg border border-slate-700 transition-all"
      },
      "\u{1F4D6} Textbook Preset (S1, S3, S6)"
    ), /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: () => sim.reset(),
        className: "px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-sm rounded-lg border border-slate-700 transition-all"
      },
      "Reset"
    )));
  }
  function App() {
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
    const [activeTab, setActiveTab] = useState("csmacd");
    const [isRunning, setIsRunning] = useState(true);
    const [speed, setSpeed] = useState(1);
    const [, setTick] = useState(0);
    const activeSim = activeTab === "csmacd" ? csmaCdRef.current : activeTab === "csmaca" ? csmaCaRef.current : bitmapRef.current;
    useEffect(() => {
      let animId;
      let lastTime = performance.now();
      const loop = (currTime) => {
        const dt = Math.min(50, currTime - lastTime) * speed;
        lastTime = currTime;
        if (isRunning && activeSim) {
          activeSim.step(dt, currTime);
          setTick((t) => (t + 1) % 1e6);
        }
        animId = requestAnimationFrame(loop);
      };
      animId = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(animId);
    }, [isRunning, speed, activeSim]);
    const metrics = activeSim?.getMetrics ? activeSim.getMetrics() : {};
    return /* @__PURE__ */ React.createElement("div", { className: "min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-8 font-sans" }, /* @__PURE__ */ React.createElement("div", { className: "max-w-6xl mx-auto space-y-6" }, /* @__PURE__ */ React.createElement("header", { className: "flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h1", { className: "text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-sky-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent" }, "MAC Sublayer Protocols Simulator"), /* @__PURE__ */ React.createElement("p", { className: "text-sm text-slate-400 mt-1" }, "Interactive Computer Networks Laboratory System \u2022 Tanenbaum Chapter 4 & Dr. Vijay Ukani Reference")), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap gap-2" }, /* @__PURE__ */ React.createElement("span", { className: "px-3 py-1 rounded-full text-xs font-semibold bg-sky-950 text-sky-300 border border-sky-800" }, "IEEE 802.3 CSMA/CD"), /* @__PURE__ */ React.createElement("span", { className: "px-3 py-1 rounded-full text-xs font-semibold bg-purple-950 text-purple-300 border border-purple-800" }, "IEEE 802.11 CSMA/CA"), /* @__PURE__ */ React.createElement("span", { className: "px-3 py-1 rounded-full text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800" }, "Bitmap Protocol"))), /* @__PURE__ */ React.createElement("nav", { className: "flex space-x-2 bg-slate-900 p-1.5 rounded-xl border border-slate-800" }, [
      { id: "csmacd", label: "CSMA/CD (Wired Ethernet)" },
      { id: "csmaca", label: "CSMA/CA (Wireless DCF)" },
      { id: "bitmap", label: "Basic Bitmap (Reservation)" }
    ].map((tab) => /* @__PURE__ */ React.createElement(
      "button",
      {
        key: tab.id,
        onClick: () => setActiveTab(tab.id),
        className: `flex-1 py-2.5 px-4 rounded-lg font-medium text-sm transition-all ${activeTab === tab.id ? "bg-sky-600 text-white shadow-lg shadow-sky-600/30" : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"}`
      },
      tab.label
    ))), /* @__PURE__ */ React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 rounded-xl" }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-3" }, /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: () => setIsRunning(!isRunning),
        className: `px-5 py-2 rounded-lg font-medium text-sm flex items-center gap-2 transition-all shadow ${isRunning ? "bg-amber-600 hover:bg-amber-500 text-white" : "bg-emerald-600 hover:bg-emerald-500 text-white"}`
      },
      /* @__PURE__ */ React.createElement("span", null, isRunning ? "\u23F8 Pause" : "\u25B6 Play")
    ), /* @__PURE__ */ React.createElement(
      "button",
      {
        onClick: () => activeSim?.reset && activeSim.reset(),
        className: "px-3 py-2 rounded-lg font-medium text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
      },
      "Reset Protocol"
    )), /* @__PURE__ */ React.createElement("div", { className: "flex items-center gap-3" }, /* @__PURE__ */ React.createElement("span", { className: "text-xs font-mono text-slate-400" }, "Simulation Speed:"), /* @__PURE__ */ React.createElement(
      "input",
      {
        type: "range",
        min: "0.25",
        max: "3",
        step: "0.25",
        value: speed,
        onChange: (e) => setSpeed(parseFloat(e.target.value)),
        className: "w-32 accent-sky-500 cursor-pointer"
      }
    ), /* @__PURE__ */ React.createElement("span", { className: "text-xs font-mono text-sky-400 font-bold min-w-[32px]" }, speed, "x"))), /* @__PURE__ */ React.createElement("main", null, activeTab === "csmacd" && csmaCdRef.current && /* @__PURE__ */ React.createElement(CsmaCdComponent, { sim: csmaCdRef.current }), activeTab === "csmaca" && csmaCaRef.current && /* @__PURE__ */ React.createElement(CsmaCaComponent, { sim: csmaCaRef.current }), activeTab === "bitmap" && bitmapRef.current && /* @__PURE__ */ React.createElement(BitmapComponent, { sim: bitmapRef.current })), /* @__PURE__ */ React.createElement("section", { className: "grid grid-cols-1 sm:grid-cols-3 gap-4" }, /* @__PURE__ */ React.createElement("div", { className: "bg-slate-900 border border-slate-800 rounded-xl p-4" }, /* @__PURE__ */ React.createElement("div", { className: "text-xs text-slate-400 font-medium" }, "Frames Successfully Delivered"), /* @__PURE__ */ React.createElement("div", { className: "text-2xl font-bold text-emerald-400 font-mono mt-1" }, metrics.totalSuccessful ?? metrics.totalDelivered ?? 0)), /* @__PURE__ */ React.createElement("div", { className: "bg-slate-900 border border-slate-800 rounded-xl p-4" }, /* @__PURE__ */ React.createElement("div", { className: "text-xs text-slate-400 font-medium" }, "Collisions Detected"), /* @__PURE__ */ React.createElement("div", { className: "text-2xl font-bold text-rose-500 font-mono mt-1" }, metrics.totalCollisions ?? metrics.collisions ?? 0)), /* @__PURE__ */ React.createElement("div", { className: "bg-slate-900 border border-slate-800 rounded-xl p-4" }, /* @__PURE__ */ React.createElement("div", { className: "text-xs text-slate-400 font-medium" }, "Medium / Channel Status"), /* @__PURE__ */ React.createElement("div", { className: "text-lg font-bold text-sky-400 font-mono mt-1" }, metrics.channelState || metrics.phase || "IDLE"))), /* @__PURE__ */ React.createElement("footer", { className: "text-center text-xs text-slate-500 pt-6 border-t border-slate-900" }, "Computer Networks Assignment \u2022 Department of Computer Science & Engineering \u2022 Dr. Vijay Ukani / Tanenbaum Reference")));
  }
  if (typeof document !== "undefined") {
    const mount = () => {
      const rootEl = document.getElementById("root");
      if (rootEl && window.ReactDOM) {
        if (window.ReactDOM.createRoot) {
          window.ReactDOM.createRoot(rootEl).render(/* @__PURE__ */ React.createElement(App, null));
        } else {
          window.ReactDOM.render(/* @__PURE__ */ React.createElement(App, null), rootEl);
        }
      }
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", mount);
    } else {
      mount();
    }
  }
  return __toCommonJS(main_exports);
})();
