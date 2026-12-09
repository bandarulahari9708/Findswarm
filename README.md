# FindSwarm AI — The Autonomous Campus Lost & Found Detective

Production-grade hackathon MVP built with a clean monorepo (`/backend` + `/frontend`) implementing a coordinated **4-Agent Autonomous Pipeline** for **BESTIU Campus**.

## Monorepo Structure

```text
findswarm-ai/
├── backend/                  # Node.js + Express (PORT=5000)
│   ├── uploads/              # Static thumbnails & uploaded photos (/uploads/...)
│   └── src/
│       ├── agents/
│       │   ├── visionAgent.js    # Agent 1: Gemini 2.5 Flash Multimodal + fallback
│       │   ├── matcherAgent.js   # Agent 2: Cross-Modal Semantic + Location + Time (>65%)
│       │   ├── verifierAgent.js  # Agent 3: Anti-Fraud 2-Clue Quiz & Semantic Grading
│       │   └── recoveryAgent.js  # Agent 4: 4-Digit PIN, Campus Locker, Email/SMS Previews
│       ├── data/
│       │   └── itemsStore.js     # Seeded 6 BESTIU campus items + live state & logs
│       ├── utils/
│       │   └── geminiClient.js   # @google/genai wrapper with in-memory Base64 encoding
│       └── server.js             # Express REST API
└── frontend/                 # Next.js App Router + TypeScript + Tailwind CSS (PORT=3000)
    └── src/
        ├── app/page.tsx          # FindSwarm AI Command Dashboard
        ├── components/           # PipelineBar, ReportForm, ItemCard, MatchVerificationPanel, AgentLogFeed
        └── types/findswarm.ts
```

## Quick Start

### 1. Start Backend (`PORT=5000`)
```bash
cd backend
npm install
# Optional: set GEMINI_API_KEY in .env (runs seamlessly in Hybrid Fallback mode without it)
npm start
```

### 2. Start Frontend (`PORT=3000`)
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.
