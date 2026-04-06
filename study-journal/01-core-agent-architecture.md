# Nano-Gemini Study Journal: Core Agent Architecture

## 1. Context Management: The "Infinite" Memory Loop
**Concept:** Every time the agent is called, the *entire* history (System Prompt + User Requests + Previous Tool Calls + Tool Outputs) is sent to the LLM.

### What I Learnt:
- **System Prompt:** This is the "Identity" and "Rules" of the agent. It is never "forgotten" because it's at the start of every message.
- **Previous Requests:** The agent doesn't actually "remember" things between turns; the CLI or orchestrator just appends the history to the next prompt.
- **Context Window:** Since history grows with each turn, we need to be efficient (e.g., using `read_file` with line ranges) to avoid hitting token limits.

### How `gemini-cli` does it:
- **Modular Snippets:** `snippets.ts` has the system prompts templates, and are concat-ed together in ways depending on the configuration. `getCoreSystemPrompt` is where the concatenation happens. There is also prompts to compress history in this file.
- **Message Accumulation:** The `LocalAgentExecutor`(in file `local_executor.ts`) manages a `chat` object (a `GeminiChat` instance) that accumulates `Content` parts. See: `geminiChat.ts` and `GeminiChat.getHistory()`.
- **History Injection:** In `runInternal` of `LocalAgentExecutor`, which is the core ReAct loop of gemini-cli, it calls `executeTurn` with the `chat` object, which will provide accumulated history, which is also appended with new messages.

## 2. Tool Simplicity: The "API as a Function"
**Concept:** Tools are just structured JSON descriptions that the LLM *chooses* to use. They aren't "magic"; they are just standard functions the agent can call.

### What I Learnt:
- **Definition:** A tool is defined by its name, description, and parameter schema (usually JSON Schema).
- **Execution:** When the LLM "calls" a tool, it just outputs a specific text format (like JSON) that our code parses, executes, and then feeds the result back to the LLM.

### How `gemini-cli` does it (`read_file` example):
- **Reference:** `read-file.ts`, more sophisticated but otherwise uninteresting.

## 3. The ReAct Loop: Reason + Act
**Concept:** The loop is the "Heartbeat" of the agent. It follows a simple cycle: Thought -> Action -> Observation -> Repeat.

### What I Learnt:
- **Autonomous Heartbeat:** The loop continues until the LLM decides it has enough information to provide a final answer.
- **Simplicity:** The logic for the loop itself is often just a `while(true)` loop.

### How `gemini-cli` does it:
- **Ref:** `localExecutor.ts` and `runInternal()`
- **Bounded Turns:** Uses `DEFAULT_MAX_TURNS` (usually 40) to prevent infinite loops and runaway costs. Simple `break` at line 646.
- **Grace Period:** If the agent hits the max turn limit, it gets one "Final Warning" turn to wrap up and provide its best answer using `complete_task`.

---
*Date: Wednesday, April 15, 2026*
*Status: Architecture Comparison Complete*
