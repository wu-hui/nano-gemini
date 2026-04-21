# Task: Implement Claude-style "CoT Compaction" with API Round Grouping

## Objective
Implement a robust context compaction strategy in `nano-gemini` inspired by Claude Code. The goal is to maximize summary quality using Chain-of-Thought (CoT) and ensure tool-call integrity by grouping messages into "API Rounds."

## Core Logic
1.  **API Round Grouping:** Before compacting, group messages so that a `user` prompt, the `assistant`'s tool calls, and the `tool_results` stay together. NEVER split a history in the middle of a tool-use round.
2.  **Chain-of-Thought (CoT) Summarization:**
    - Use a prompt that requires the model to first wrap its thinking in `<analysis>` tags before providing the final `<summary>`.
    - Instructions: *"Thoroughly analyze technical details, code patterns, and errors encountered. Then provide a concise summary."*
3.  **Data Stripping:** Before sending history to the summarizer, identify large tool outputs or blobs and replace them with text markers like `[Output truncated: 5000 chars omitted]`.
4.  **Audit Trail:**
    - Save the full uncompressed session history to a file named `SESSION.md` in the project root.
    - The final summary injected into the LLM history should include the line: *"Full uncompressed history available in SESSION.md for audit."*

## Technical Requirements
- Implement the grouping logic in `src/agent/groupingUtils.ts`.
- Implement the compaction logic in `src/agent/compactionService.ts`.
- Ensure the `<analysis>` block is used for the summarization turn but is **stripped** before the final summary is stored in the conversation history (to save tokens).

## References (from claude-code)
- **Logic:** `claude-code/src/services/compact/compact.ts`
- **Grouping:** `claude-code/src/services/compact/grouping.ts` (Crucial for API rounds)
- **Prompt & CoT:** `claude-code/src/services/compact/prompt.ts`
- **History:** `claude-code/src/history.ts`

## Implementation Hint
The "API Round" grouping is the most critical part. It prevents the model from "hallucinating" results for tools that were cut off by compression.
