# Project Plan: Simulation & Implementation of CSMA/CD, CSMA/CA, and Bitmap Protocols

## 1. Executive Summary & Objective

This project is an innovative computer networks simulation system designed for academic demonstration and laboratory evaluation. It simulates and visualizes three fundamental Medium Access Control (MAC) sublayer protocols as covered in **Tanenbaum's Computer Networks (Chapter 4 - MAC Sublayer)** and course lectures:

1. **CSMA/CD (Carrier Sense Multiple Access with Collision Detection)** — Classic wired Ethernet (IEEE 802.3).
2. **CSMA/CA (Carrier Sense Multiple Access with Collision Avoidance)** — Wireless LANs (IEEE 802.11 DCF with RTS/CTS, SIFS/DIFS, NAV, and ACK).
3. **Basic Bitmap Protocol (Reservation-Based Collision-Free MAC)** — Deterministic bit-reservation protocol eliminating data collisions under heavy loads.

The objective is to provide an **intuitive, interactive, zero-dependency visual web simulation** paired with **clean, modular Python reference scripts** to allow both interactive visual demonstration for professors and programmatic verification for lab submissions.

---

## 2. Protocol Theoretical Models (Slide Deck Alignment)

### 2.1 CSMA/CD (IEEE 802.3 / Classic Ethernet)
*Reference: Slides 16–25, 41–48*

* **Topology & Medium**: Shared 1-dimensional bus cable with end-to-end propagation delay $\tau = \frac{L}{c}$ (where $L$ is cable length, $c$ is signal propagation speed).
* **Carrier Sensing**: **1-persistent CSMA** — If the line is idle, transmit immediately. If busy, continue sensing continuously until idle, then transmit immediately.
* **Vulnerable Period**: Up to $2\tau$ round-trip propagation time before all stations have seen the start of the transmission.
* **Collision Detection (CD)**: Transceiver continuously monitors channel voltage/signal. If transmitted signal differs from observed signal (signal overlay/corruption), an abnormal electrical state is detected.
* **Action on Collision**:
  1. Abort data transmission immediately.
  2. Emit a **32–48 bit JAM signal** to ensure all network stations register the collision.
  3. Enter **Truncated Binary Exponential Backoff (BEB)**:
     - After $m$-th collision ($m \le 10$, max 16 retries), choose integer $k$ uniformly at random:
       $$k \in [0, 2^{\min(m, 10)} - 1]$$
     - Wait $k \times \text{slot\_time}$ (where $\text{slot\_time} = 2\tau$ or 512 bit-times in classic Ethernet).
     - Return to sensing state.
* **Theoretical Efficiency Formula**:
  $$W = \frac{1}{1 + \frac{2 B L e}{c F}}$$
  where $B$ is bandwidth, $L$ is length, $c$ is propagation speed, and $F$ is frame size.

---

### 2.2 CSMA/CA (IEEE 802.11 Wireless MAC / DCF)
*Reference: Slides 51–64*

* **Wireless Constraints**: Radios cannot transmit and listen simultaneously on the same channel (transceiver power dynamics overwhelm incoming signals); physical collisions cannot be detected on the air.
* **Key Wireless Problems**:
  - **Hidden Terminal Problem**: Station A and C cannot hear each other, but both transmit to access point B, causing a collision at B.
  - **Exposed Terminal Problem**: Station C senses transmission from B to A and unnecessarily defers transmitting to D.
* **Inter-Frame Spacings (IFS)**:
  - **SIFS (Short Interframe Spacing)**: Highest priority, used for ACK, CTS, and polling responses.
  - **DIFS (DCF Interframe Spacing)**: Lower priority, used for regular asynchronous data frames ($DIFS > SIFS$).
* **Access & Backoff Mechanism**:
  1. Station senses medium using Clear Channel Assessment (CCA).
  2. If idle for $\ge DIFS$, station transmits if no backoff pending.
  3. If channel is busy, wait until current transmission ends $+ DIFS$, then select random backoff:
     $$\text{Backoff} = \text{random}(0, CW) \times \text{SlotTime}$$
  4. **Fairness Freeze**: While medium is busy, backoff timer freezes (pauses). It resumes only after the medium has been idle again for DIFS.
* **Virtual Carrier Sensing (RTS/CTS Handshake & NAV)**:
  1. Sender sends **RTS** (Request to Send) frame reserving transmission duration.
  2. Receiver responds with **CTS** (Clear to Send) frame after SIFS.
  3. All overhearing stations read the duration field and set their **NAV (Network Allocation Vector)** countdown timer, deferring channel access even if they do not physically sense the transmitter.
  4. Sender transmits DATA frame; Receiver replies with **ACK** after SIFS.

---

### 2.3 Basic Bitmap Protocol (Collision-Free Reservation)
*Reference: Slides 26–30*

* **Core Principle**: Completely eliminates collisions by pre-scheduling transmission through reservation mini-slots.
* **Assumptions**: $N$ stations on the network, numbered uniquely from $0$ to $N - 1$. Negligible propagation delay.
* **Two Operating Phases**:
  1. **Contention / Reservation Phase**:
     - Exactly $N$ reservation bit-slots ($0, 1, \dots, N-1$).
     - During slot $i$, station $i$ transmits a `1` bit if it has a frame ready to transmit; otherwise transmits `0`.
     - At the end of $N$ slots, all stations share an identical reservation bitmask (e.g., `0 1 0 1 0 0 1 0`).
  2. **Data Transmission Phase**:
     - Stations that announced `1` transmit their full data frames sequentially in ascending order of station ID.
     - Zero competition and zero data collisions occur during this phase.
  3. Cycle repeats immediately for the next round.
* **Theoretical Efficiency & Delay**:
  - Low load: Mean delay $= N$ slots; Efficiency $= \frac{d}{d + N}$ (where $d$ is frame size in bit-slots).
  - High load: Mean delay $= (N - 1)d + N$; Efficiency $= \frac{d}{d + 1}$.

---

## 3. Technology Stack & Architecture

### Pure Frontend Web Application (Zero Backend, Zero Python)
1. **Interactive Visual Web Application**:
   - **Frontend Core**: Pure HTML5 (semantic structure, high-DPI Canvas 2D elements) and Vanilla CSS (Modern dark-mode glassmorphic design, smooth micro-interactions).
   - **Simulation Engine**: 100% Client-Side Pure JavaScript (ES6+ modular architecture).
   - **Zero Setup / Portability**: Runs instantly by opening `index.html` in any modern web browser on Windows, Mac, or Linux without any build tools, server setup, or npm installations.
2. **Key Capabilities**:
   - Discrete-event tick engine running in real-time or step-by-step.
   - Interactive canvas visualizers for bus wave propagation, wireless coverage & NAV, and bitmap reservation registers.
   - Scenario presets for textbook edge-cases: simultaneous collision, hidden terminal conflict with/without RTS-CTS, and bursty vs heavy load bitmap scheduling.
   - Live comparative statistics and theoretical formula verification.

---

## 4. System Components & Module Breakdown

```
Protocols-implementation/
│
├── index.html                   # Unified Web GUI Dashboard with Protocol Tabs
├── css/
│   └── styles.css               # Modern, responsive, dark-mode glassmorphic theme
├── js/
│   ├── engine.js                # Core discrete-event tick engine & time-step controller
│   ├── csma_cd.js               # CSMA/CD bus simulation logic & pulse propagation
│   ├── csma_ca.js               # CSMA/CA wireless simulation, RTS/CTS & NAV state
│   ├── bitmap.js                # Bitmap reservation slots & sequential transmission
│   ├── renderer.js              # Canvas 2D visualization (bus lines, radio waves, bit strips)
│   └── ui-controller.js         # Controls, sliders, scenario presets, event logs & stats
│
├── README.md                    # Project documentation & presentation guide
└── plan.md                      # This specification document
```

---

## 5. Detailed State Machines & Simulation Specifications

### 5.1 CSMA/CD State Machine
```
[IDLE] ──── Packet Generated ────> [SENSING CHANNEL]
                                           │
                       Channel Idle        │ Channel Busy
                  ┌────────────────────────┴───────────────────────┐
                  ▼                                                ▼
         [TRANSMITTING FRAME]                           [WAIT UNTIL IDLE]
                  │                                     (1-persistent loop)
      ┌───────────┴───────────┐
      │                       │
No collision             Collision Detected
      │                       │
      ▼                       ▼
 [TX SUCCESS]           [SEND JAM SIGNAL]
      │                       │
      ▼                       ▼
    [IDLE]            [BINARY EXPONENTIAL BACKOFF]
                      k = random(0, 2^m - 1)
                      Wait k * SlotTime
                              │
                              └───────> (Return to SENSING)
```

### 5.2 CSMA/CA State Machine (802.11 DCF)
```
[IDLE] ──── Packet Generated ────> [SENSE CCA]
                                           │
                       Channel Idle        │ Channel Busy
                  ┌────────────────────────┴───────────────────────┐
                  ▼                                                ▼
             [WAIT DIFS]                               [WAIT BUSY END + DIFS]
                  │                                                │
         Channel stays idle                                        ▼
                  │                                    [GENERATE RANDOM BACKOFF]
                  ▼                                                │
           [ACTIVE BACKOFF] <──────────────────────────────────────┘
                  │
        Count down each slot (Freeze if medium busy)
                  │
            Counter == 0
                  │
      ┌───────────┴──────────────────────────────┐
      │ (If RTS/CTS Enabled)                     │ (Basic Access)
      ▼                                          ▼
 [SEND RTS] ──> [WAIT CTS + SIFS]           [SEND DATA]
      │                                          │
 [SEND DATA] ──> [WAIT ACK + SIFS]          [WAIT ACK + SIFS]
      │                                          │
      ▼                                          ▼
[TX SUCCESS]                               [TX SUCCESS]
```

### 5.3 Bitmap Protocol State Machine
```
[NEW CYCLE STARTS]
       │
       ▼
[RESERVATION PHASE (N bit-slots)]
  For i = 0 to N - 1:
    - Slot i active.
    - If Node i has frame: Output '1' to bus, set bitmap[i] = 1
    - Else: Output '0' to bus, set bitmap[i] = 0
       │
       ▼
[RESERVATION COMPLETE] (Shared bitmask known to all)
       │
       ▼
[TRANSMISSION PHASE]
  For i = 0 to N - 1:
    - If bitmap[i] == 1:
        Node i transmits full frame for duration d.
        All other nodes wait deterministically.
       │
       ▼
[CYCLE FINISHED] ──> (Loop back to NEW CYCLE)
```

---

## 6. Interactive Visual Features & Demonstration Presets

To ensure high grading marks, the web UI will incorporate direct demonstration presets corresponding to the lecture slides:

1. **CSMA/CD Tab**:
   - **Bus Wire Graphic**: Visual Ethernet coaxial cable with 4–8 stations attached.
   - **Signal Pulse Animation**: Left and right traveling signal pulses.
   - **"Force Collision" Button**: Forces Node 1 and Node 4 to transmit at the exact same moment; visual collision burst in center of bus; orange JAM wave propagation; backoff counter displays over stations.
   - **BEB Inspector**: Real-time counter showing $m$ (collision count), current window $[0, 2^m - 1]$, chosen $k$, and countdown.

2. **CSMA/CA Tab**:
   - **Wireless Nodes Graphic**: Spatial layout with Node A, Node B (Receiver/AP), and Node C.
   - **Coverage Circles**: Dotted circles indicating wireless broadcast radii.
   - **"Hidden Terminal Demo" Button**: Demonstrates Node A and Node C attempting to transmit to Node B without sensing each other, showing how RTS/CTS resolves collisions.
   - **Timing & NAV Bar**: Visual horizontal bar timeline showing DIFS, SIFS, RTS, CTS, DATA, ACK, and the NAV reservation period.

3. **Bitmap Protocol Tab**:
   - **Interactive Reservation Grid**: Visual slots $0$ through $N - 1$.
   - **Node Queue Toggles**: Checkboxes or click-to-queue on nodes to select which stations have data.
   - **Live Phase Indicator**: Distinct visual highlight between **Reservation Phase (Contention mini-slots)** and **Transmission Phase (Data frames)**.
   - **Efficiency Calculator**: Displays real-time overhead ratio vs payload ratio: $\frac{d}{d + N}$ vs $\frac{d}{d + 1}$.

---

## 7. Metrics & Analytics Dashboard

The simulation UI will calculate and display live comparative graphs:
* **Throughput ($S$)**: Successful bits transferred per unit time.
* **Collision Rate**: Ratio of aborted frames to total attempts.
* **Average Latency / Delay**: Time spent from frame arrival to successful transmission.
* **Theoretical Curve vs Simulated Comparison**:
  - Visual plotting of CSMA/CD efficiency curve against load ($G$).
  - Visual plotting of Bitmap efficiency under light vs heavy load.

---

## 8. Step-by-Step Implementation Roadmap

| Step | Milestone | Key Deliverables |
| :---: | :--- | :--- |
| **1** | **Simulation Engine Core** | `js/engine.js`: Universal event scheduler, clock ticks, queue management. |
| **2** | **CSMA/CD Module** | `js/csma_cd.js`: Bus propagation delay, 1-persistent sensing, CD, JAM, BEB backoff. |
| **3** | **CSMA/CA Module** | `js/csma_ca.js`: Radio distance sensing, DIFS/SIFS timers, Backoff pause/resume, RTS/CTS, NAV. |
| **4** | **Bitmap Module** | `js/bitmap.js`: N-bit reservation cycle, bitmask aggregation, ordered transmission. |
| **5** | **Canvas Rendering** | `js/renderer.js`: Animated electrical waves, radio ripples, collision sparks, timeline bars. |
| **6** | **UI & Dashboard** | `index.html` + `css/styles.css`: Tabbed switching, controls, scenario presets, charts. |
| **7** | **Documentation & Testing** | Comprehensive `README.md` with usage instructions, slide references, and verification. |

---

## 9. Verification & Success Criteria

1. **CSMA/CD**:
   - Simultaneous transmissions must detect collision within $2\tau$.
   - JAM signals must be visible and reach all active nodes.
   - BEB backoff must double the contention window up to $m = 10$.
2. **CSMA/CA**:
   - Hidden terminal scenario without RTS/CTS must fail at the receiver; with RTS/CTS enabled, NAV must prevent collision.
   - Backoff countdown must freeze whenever carrier is sensed busy and resume after DIFS.
3. **Bitmap**:
   - Zero collisions guaranteed across all load levels.
   - Transmission order strictly matches ascending active station IDs.
