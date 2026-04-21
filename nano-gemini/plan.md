# Nano-Gemini Implementation Plan

A streamlined, terminal-first AI agent inspired by the `gemini-cli` architecture, optimized for local execution with Gemma 2 (via LM Studio) and a 128K context window.

## Core Architecture Principles
1.  **ReAct Loop:** Thinking -> Action -> Observation cycle.
2.  **Surgical Edits:** Favor targeted file modifications over full overwrites.
3.  **Autonomous Execution:** Prioritize speed and autonomy in tool usage.
4.  **Extensibility:** Skill-based architecture and MCP integration.

---

## Phase 1: Foundation & Local LLM Integration
**Goal:** Establish the basic ReAct loop communicating with LM Studio.

- [x] **1.1 Project Scaffolding**
    - Initialize Node.js/TypeScript project.
    - Setup basic CLI entry point (using `commander` or `yargs`).
    - Configure environment for `LM_STUDIO_URL` (default: `http://localhost:1234/v1`).
- [x] **1.2 OpenAI-Compatible Client**
    - Implement a client to interface with LM Studio's Chat Completions API.
    - Ensure strict adherence to Gemma 2 prompt templates (`<start_of_turn>`, etc.).
- [x] **1.3 The ReAct Engine**
    - Implement the core execution loop.
    - Handle `tool_calls` in the model response.
    - Implement a basic `history` manager to track the conversation trajectory.
- [x] **1.4 Base Tools (The "Big Three")**
    - `ls`: List files and directories.
    - `read_file`: Read file content (with line number support).
    - `shell`: Execute shell commands autonomously.

---

## Phase 2: Context Management (The Gemini Way)
**Goal:** Efficiently manage the 128K window to maintain model performance.

- [x] **2.1 Token Counting**
    - Integrate a tokenizer (e.g., `js-tiktoken` or similar) to monitor window usage.
- [x] **2.2 Output Distillation**
    - Implement "middle-out" truncation for massive tool outputs (e.g., long `npm install` or `cat` logs).
    - Add "Distillation" headers to truncated content (e.g., `[... 500 lines omitted ...]`).
- [x] **2.3 Context Injection**
    - Implement `get_environment_context` to automatically inject CWD, OS, and Date into the initial prompt.

---

## Phase 6: Claude-style CoT Compaction
**Goal:** Maximize summary quality using Chain-of-Thought and ensure tool-call integrity.

- [ ] **6.1 API Round Grouping**
    - Implement grouping logic in `src/agent/groupingUtils.ts`.
    - Ensure `user` -> `assistant` (tool calls) -> `tool` results stay together.
- [ ] **6.2 CoT Summarization Service**
    - Implement `src/agent/compactionService.ts`.
    - Use `<analysis>` and `<summary>` tags for high-quality distillation.
- [ ] **6.3 Data Stripping & Audit Trail**
    - Implement stripping of large blobs before summarization.
    - Save full session history to `SESSION.md`.
- [x] **6.4 'claude' Strategy Integration**
    - Add `'claude'` strategy to `AgentExecutor`.
    - Verify with comprehensive tests in `src/agent/executor.spec.ts`.

---

## Phase 7: Codex-style Handoff Memento
**Goal:** Replace old history with a structured "handoff" summary for seamless task resumption.

- [ ] **7.1 Handoff Summarization Service**
    - Implement `src/agent/handoffService.ts`.
    - Use the "senior developer handoff" persona and structured output format.
- [ ] **7.2 History Replacement Logic**
    - Update `HistoryManager` to support replacing a range of messages with a handoff summary.
- [ ] **7.3 Full History Persistence**
    - Implement logging of full history to `history.json` before compression.
- [ ] **7.4 'codex' Strategy Integration**
    - Add `'codex'` strategy to `AgentExecutor`.
    - Add Mocha tests in `src/agent/executor.spec.ts`.

---

## Phase 3: Agent Skills
**Goal:** Modularize capabilities using the `gemini-cli` skill pattern.

- [ ] **3.1 Skill Loader**
    - Create a directory for `.md` skill definitions.
    - Implement a `SkillManager` to locate and read these files.
- [ ] **3.2 `activate_skill` Tool**
    - Implement the tool that allows the agent to request a specific skill.
    - Logic: When activated, prepend the skill's instructions to the System Prompt for the remainder of the session.
- [ ] **3.3 Built-in Skill: `skill-creator`**
    - Add a default skill that teaches the agent how to create *new* skills for the user.

---

## Phase 4: Model Context Protocol (MCP)
**Goal:** Bridge to the broader ecosystem of MCP servers.

- [ ] **4.1 MCP Client Implementation**
    - Implement the JSON-RPC over Stdio transport for MCP.
    - Support `list_tools` and `call_tool` primitives.
- [ ] **4.2 Tool Registry Integration**
    - Dynamically merge MCP tools into the agent's available toolset.
    - Prefix MCP tools (e.g., `mcp__google_drive__list_files`) to avoid naming collisions.
- [ ] **4.3 Auth/Transport Handling**
    - Basic support for persistent MCP server configurations (via a `config.toml` or `config.json`).

---

## Phase 5: Polishing & UX
- [ ] **5.1 Rich Terminal Output**
    - Use `chalk` or `picocolors` for status logging (e.g., `Topic`, `Tool Call`).
    - Implement a simple spinner for "Thinking" states.
- [ ] **5.2 Error Recovery**
    - Add logic for the agent to "self-correct" if a tool returns an error.
- [ ] **5.3 Final Validation**
    - Verify against Gemma 2 performance in LM Studio.
    - Test end-to-end: "Research a file -> Create a plan -> Execute shell command -> Verify".
