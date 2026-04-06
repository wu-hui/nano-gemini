# Nano-Gemini Project Context

You are tasked with implementing **Nano-Gemini**, a lightweight, autonomous terminal-first AI agent.

## Workspace Structure
- **Reference Repo:** `./gemini-cli` (A feature-rich, enterprise-grade AI CLI). Use this as a guide for patterns, prompts, and architecture.
- **Implementation Repo:** `./nano-gemini` (The target for development). This is where the actual coding happens.

## Project Vision
Nano-Gemini is a stripped-down, high-performance version of `gemini-cli` specifically designed for **local models** (e.g., Gemma 2 via LM Studio). It favors **autonomy** and **speed** over complex UIs or human-in-the-loop workflows.

## Key Directives for the Agent
1.  **Research First:** When implementing a feature (e.g., ReAct loop, context compression), first research how it's done in `./gemini-cli`. Look for:
    - `packages/core/src/agents/local-executor.ts` (Loop logic)
    - `packages/core/src/prompts/snippets.ts` (Instruction patterns)
    - `packages/core/src/tools/` (Tool implementations)
2.  **Surgical Implementation:** Apply the best patterns from the reference repo to the implementation repo, but simplify them to their essence.
3.  **Autonomous Operations:** In Nano-Gemini, the agent must be able to execute shell commands and file edits without asking for permission (unless specified in `plan.md`).
4.  **Local LLM Optimization:** Assume the model is Gemma 2 (via LM Studio) with a 128K context window. Use OpenAI-compatible APIs.

## Coding Conventions for Nano-Gemini
- **Language:** TypeScript
- **Module System:** ESM (Node.js)
- **Dependencies:** Minimal. Use native Node.js features wherever possible.
- **Safety:** No mandatory human confirmation, but ensure code is robust and self-correcting.

## Tracking Progress
The master plan for implementation is located at `./nano-gemini/plan.md`. Always check this file for the next task and update it as you complete items.
