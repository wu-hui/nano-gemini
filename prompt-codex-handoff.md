# Task: Implement Codex-style "Handoff Memento" Compression

## Objective
Implement a context management strategy in `nano-gemini` inspired by Codex's "Memento" system. The goal is to replace old history with a structured "handoff" summary designed for a "future self" to resume work seamlessly.

## Core Logic
1.  **Trigger:** Check if the `HistoryManager` exceeds a specific token threshold.
2.  **Summarization Persona:** Call the LLM with a prompt instructing it: *"You are preparing a handoff for another senior developer who will take over this task. Summarize the progress, key architectural decisions, and the exact next steps."*
3.  **Structured Output:** The summary MUST follow this format:
    - **Current Progress:** (What has been done)
    - **Context & Constraints:** (Key technical decisions or user preferences)
    - **Next Steps:** (Verbatim tasks remaining)
4.  **Replacement:** Replace the compressed portion of history with a single `assistant` message containing this summary, prefixed with: `[CONTEXT CHECKPOINT: HANDOFF SUMMARY]`.

## Technical Requirements
- Create/Update a service (e.g., `src/agent/handoffService.ts`) to handle the summarization.
- Ensure the `HistoryManager` can handle the replacement of a range of messages with a single summary message.
- **Persistence:** Ensure that before compression, the full history is appended to a local `history.log` or `.json` file so no data is truly lost.

## References (from codex-rs)
- **Logic:** `codex/codex-rs/core/src/compact.rs` (See `run_inline_auto_compact_task`)
- **Prompt:** `codex/codex-rs/core/templates/compact/prompt.md`
- **Persistence:** `codex/codex-rs/thread-store/src/local/mod.rs` (Look for `ThreadRecorder`)

## Implementation Hint
Focus on the "handoff" quality. The summary should be concise but highly technical.
