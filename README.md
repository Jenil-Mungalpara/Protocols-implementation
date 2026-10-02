# MAC Sublayer Protocols Simulator

### Computer Networks Innovative Assignment
**Implementation & Visual Simulation of:**
1. **CSMA/CD (Carrier Sense Multiple Access with Collision Detection)** — IEEE 802.3 Classic Wired Ethernet
2. **CSMA/CA (Carrier Sense Multiple Access with Collision Avoidance)** — IEEE 802.11 Wireless DCF (RTS/CTS & NAV)
3. **Basic Bitmap Protocol (Collision-Free Reservation MAC)** — Tanenbaum Chapter 4

---

## 🌟 Overview & Key Highlights

This project provides an interactive, zero-dependency, pure client-side web simulator built in modern HTML5, CSS3, and JavaScript (Canvas 2D). It visualizes the physical mechanisms and timing constraints of the three core multiple-access protocols directly based on **Dr. Vijay Ukani's lecture slides** and **Andrew S. Tanenbaum's Computer Networks (5th/6th Ed.)**.

### ✨ Highlights
- **100% Pure Frontend / Zero Installation**: No backend server, no Python, no npm, and no external dependencies required. Simply double-click `index.html` to run in Google Chrome, Microsoft Edge, Firefox, or Safari.
- **Physical Wave Propagation (CSMA/CD)**: Visualizes electrical signal waves expanding in both directions across a 50-ohm terminated coaxial cable, overlapping, triggering transceiver voltage mismatches, transmitting 32-bit JAM signals, and executing Truncated Binary Exponential Backoff.
- **Hidden Terminal Solution (CSMA/CA)**: Simulates 2D radio broadcast ranges where Station A and Station C are hidden from each other. Demonstrates concurrent collision at Access Point B without RTS/CTS, and shows how the RTS/CTS handshake and NAV (Network Allocation Vector) virtual sensing eliminates collisions.
- **Deterministic Scheduling (Bitmap Protocol)**: Visualizes the $N$-bit reservation phase ($S_0 \dots S_{N-1}$) generating a shared bitmask (e.g., `0 1 0 1 0 0 1 0`), followed by guaranteed collision-free sequential frame transmission.
- **Live Performance Metrics & Formulas**: Real-time counters for delivered packets, collisions, channel efficiency, backoff countdowns, and slide formulas.

---

## 🚀 How to Run the Simulator

1. Clone or download this repository.
2. Open `index.html` directly in any web browser:
   - On Windows: Double-click `index.html` or right-click $\to$ *Open with Google Chrome / Microsoft Edge*.
   - Or optionally via terminal:
     ```powershell
     Start-Process index.html
     ```

---

## 🔬 Protocol Implementation Details

### 1. CSMA/CD (Wired Ethernet IEEE 802.3)
*Slide Reference: Slides 16–25, 41–48*

- **Channel**: 1-dimensional coaxial bus with propagation velocity $c$ and delay $\tau$.
- **Sensing Mode**: **1-persistent CSMA** — If the line is sensed idle, transmit immediately. If busy, sense continuously until idle, then transmit.
- **Collision Detection**: While transmitting, transceiver monitors voltage. If incoming electrical wave overlaps with outgoing wave, collision is flagged.
- **JAM Signal**: Station immediately halts data frame and broadcasts an orange JAM pulse to ensure all tap transceivers notice the collision.
- **Binary Exponential Backoff (BEB)**:
  $$\text{Window} = [0, 2^{\min(m, 10)} - 1]$$
  Randomly selects slot $k \in \text{Window}$ and waits $k \times \text{SlotTime}$ before re-sensing the channel.
- **Theoretical Channel Efficiency (Slide 47)**:
  $$W = \frac{1}{1 + \frac{2 B L e}{c F}}$$

### 2. CSMA/CA (Wireless LAN IEEE 802.11 DCF)
*Slide Reference: Slides 51–64*

- **Physical Limitation**: Wireless transceivers cannot transmit and listen simultaneously; physical collisions cannot be sensed on air.
- **Hidden Terminal Problem**: Station A and C cannot hear each other, but both reach Access Point B.
- **Inter-Frame Spacings**:
  - **SIFS**: Highest priority, used for RTS, CTS, and ACK.
  - **DIFS**: Used for asynchronous data frames ($DIFS > SIFS$).
- **Fairness Backoff Pause/Resume**: While medium is busy, the backoff countdown freezes. Resumes only when channel is idle for $\ge DIFS$.
- **RTS/CTS Virtual Sensing**:
  - Sender transmits **RTS** specifying duration.
  - Receiver responds with **CTS** after SIFS.
  - Hidden stations (Node C) overhear CTS and set **NAV (Network Allocation Vector)** timer to defer access until ACK finishes.

### 3. Basic Bitmap Protocol (Collision-Free Reservation)
*Slide Reference: Slides 26–30*

- **Reservation Phase**: $N$ contention mini-slots (0 to $N-1$). Station $i$ broadcasts `1` if ready, else `0`.
- **Data Phase**: Stations that announced `1` transmit full frames in ascending numerical order.
- **Zero Collision Guarantee**: Eliminates all data collisions.
- **Theoretical Performance (Slide 29)**:
  - Low load efficiency: $\eta = \frac{d}{d + N}$
  - High load efficiency: $\eta = \frac{d}{d + 1}$
  - Mean delay (low load): $N$ slots.
  - Mean delay (high load): $(N - 1)d + N$.

---

## 📋 Evaluation & Demonstration Guide (For Teachers / Examiners)

When demonstrating this project to professors, use the following preset workflows:

| Protocol | Demonstration Action | What Evaluators Will See |
| :--- | :--- | :--- |
| **CSMA/CD** | Click **"💥 Trigger Simultaneous Collision (A & E)"** | Pulses from Station A and E travel along the bus wire, collide in the center with spark particles, abort, emit an orange JAM signal, and display doubling backoff slot numbers ($k$). |
| **CSMA/CD** | Click **"+ Send Frame from Node C"** | Clean single-station transmission showing 1-persistent sensing and green success indicator. |
| **CSMA/CA** | Click **"❌ Hidden Terminal Collision (RTS/CTS OFF)"** | Stations A and C transmit simultaneously without sensing each other; Access Point B flags collision error due to overlapping signals. |
| **CSMA/CA** | Click **"🛡️ Hidden Terminal Solved (RTS/CTS ON)"** | Station A sends RTS $\to$ AP B replies with CTS $\to$ Hidden Node C receives CTS and sets pink **NAV deferral bar**, allowing Station A's frame to deliver cleanly with ACK. |
| **Bitmap** | Click **"📖 Load Slide 27 Pattern (S1, S3, S6)"** | The 8 contention bit-slots scan through, setting bitmap to `[0 1 0 1 0 0 1 0]`. Stations S1, S3, and S6 then transmit in order with 0 collisions. |
| **Bitmap** | Click **"🚀 High Load (All 8 Stations Ready)"** | All 8 slots set to `1`; sequential transmission runs at maximum theoretical efficiency ($\frac{d}{d+1}$). |

---

## 📁 Repository Structure

```
Protocols-implementation/
│
├── index.html                   # Unified Web GUI Dashboard with Protocol Tabs
├── plan.md                      # Detailed technical specification document
├── README.md                    # Project documentation & demonstration manual
├── css/
│   └── styles.css               # Responsive dark-mode glassmorphic interface
└── js/
    ├── engine.js                # Universal discrete-time simulator clock & loop
    ├── csma_cd.js               # CSMA/CD bus simulation, signals, JAM & BEB backoff
    ├── csma_ca.js               # CSMA/CA wireless, RTS/CTS, SIFS/DIFS & NAV
    ├── bitmap.js                # Bitmap reservation register & sequential scheduler
    ├── renderer.js              # High-DPI Canvas 2D animated visualizer
    └── ui-controller.js         # User input, speed controls, scenario presets & logs
```

---

## 👥 Credits
- Developed for Computer Networks Innovative Assignment.
- Aligned with textbook: *Computer Networks* by Andrew S. Tanenbaum.
- Lecture concepts and diagrams: Dr. Vijay Ukani, Chapter 4 MAC Sublayer.