# SubSense — AI Autonomous Subscription Guardian & Retention Shield

**SubSense** is an intelligent, agentic subscription management platform. It uses autonomous browser agents (powered by Playwright and Webcmd) to audit recurring subscriptions, navigate complex cancellation flows, and discover hidden retention offers and discounts.

---

## Key Features

- **Autonomous Subscription Audit**: Live extraction of subscription plans, pricing, and next renewal dates from authenticated sessions.
- **Automated Cancellation Flow**: Navigates reason surveys, dismisses unnecessary retention friction, and pauses before destructive confirmation.
- **Retention Offer Detection**: Automatically identifies discounts, pause options, and downgrade offers before cancellation.
- **Safe Exit & Execution**: Supports single-action decisions (`keep_subscription`, `accept_offer`, `confirm_cancel`).
- **Modern Glassmorphic Web UI**: Real-time dashboard with service cards, step tracker, and live agent activity console.
- **Unified Express Backend**: REST endpoints for YouTube Premium, JioHotstar, and extensibility for new streaming and SaaS services.

---

## Project Structure

```
SubSense/
├── backend/
│   ├── youtube/
│   │   ├── youtube_agent.js       # YouTube subscription automation agent
│   │   ├── test.js                # Audit test runner
│   │   ├── test_cancel.js         # Cancel flow test runner
│   │   └── test_resume.js         # End-to-end resume test runner
│   │
│   └── hotstar/
│       ├── hotstar_agent.js       # JioHotstar subscription automation agent
│       ├── jiohotstar_agent.js    # Hotstar alias
│       └── test_hotstar.js        # Hotstar test runner
│
├── frontend/
│   ├── index.html                 # Modern glassmorphism UI
│   ├── style.css                  # Custom theme & animations
│   └── app.js                     # Client API integration & state manager
│
├── server.js                      # Express HTTP server & static UI host
├── package.json                   # Project dependencies & scripts
└── .gitignore                     # Git ignore rules
```

---

## Getting Started

### 1. Install Dependencies
```bash
cd SubSense
npm install
```

### 2. Run the Server
```bash
npm start
```
The server will start at: **`http://localhost:3000`**

---

## API Endpoints

### YouTube Premium
- `GET  /audit` — Audit YouTube subscription details
- `POST /start-cancel` — Initiate YouTube cancellation flow and check retention offers
- `POST /resume` — Execute decision (`{"decision": "keep_subscription" | "accept_offer" | "confirm_cancel"}`)

### JioHotstar
- `GET  /hotstar/audit` — Audit JioHotstar subscription details
- `POST /hotstar/start-cancel` — Initiate JioHotstar cancellation flow
- `POST /hotstar/resume` — Execute decision (`{"decision": "keep_subscription" | "accept_offer" | "confirm_cancel"}`)

---

## License
MIT License
