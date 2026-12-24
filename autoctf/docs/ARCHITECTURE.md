# AutoCTF Architecture & Data Flows

## 1. Hybrid Challenge Generation Pipeline

```mermaid
flowchart LR
  Admin["Admin Requirements"] --> Sel["TemplateSelector"]
  Sel --> LLM["LLM Designer (Mock / Ollama / Gemini)"]
  LLM --> Val["JSON Schema + Semantic Validator"]
  Val -- "Invalid (<=3 repairs)" --> LLM
  Val -- "Fallback after 3 fails" --> FB["FallbackDesigner"]
  Val -- "Valid DESIGN JSON" --> Comp["Deterministic Compiler (Jinja2 / Blocks)"]
  FB --> Comp
  Comp --> Build["Artifacts / Flask App / Dockerfile"]
  Build --> Solver["Reference Solver (TEST flag)"]
  Solver --> Qual["5-Dimension Quality Evaluator"]
  Qual -- "Hard Gate Failed" --> Rej["Rejected"]
  Qual -- "Hard Gates Passed" --> Rev["Pending Admin Review"]
```

## 2. Two-Host Isolation Model

```mermaid
flowchart TB
  subgraph ControlPlane["Control Plane Host"]
    API["FastAPI Control API (No Docker Socket)"]
    DB["PostgreSQL / SQLite"]
    RQ["Redis + RQ Generation Worker"]
  end
  subgraph ChallengeHost["Challenge Host"]
    Runner["Restricted Runner (Service-Key Signed)"]
    Reg["Private Registry (Approved Digests Only)"]
    Proxy["Reverse Proxy"]
    Ctr["Non-Root Per-Team Containers (No DB Route)"]
  end
  API --> DB
  API --> RQ
  API -- "Signed HTTP (HMAC)" --> Runner
  Runner --> Reg
  Runner --> Ctr
  Proxy --> Ctr
```
