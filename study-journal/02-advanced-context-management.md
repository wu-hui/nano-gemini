# Nano-Gemini Study Journal: Advanced Context Management

## 1. Token Counting: The Context Budget
**Concept:** local approximate of token numbers used provide signals on when to trigger context compression.

### What I Learnt:
- Nothing worth calling out.

### How `gemini-cli` does it:
- **Reference:** `packages/core/src/utils/tokenCalculation.ts`
- Using local heuristics for texts, use remote model/api for medias

## 2. Output Distillation: Handling Large Data
**Concept:** Mainly applied to low entropy tools output. Idea is to remove the likely uninteresting part of the output from the context, after the first turn they appear.

### What I Learnt:
- Nothing worth calling out.

### How `gemini-cli` does it:
- **Reference:** `packages/core/src/context/toolDistillationService.ts`
- not interesting

## 3. Semantic Compression: The "State Snapshot"
**Concept:** Send a portion of all previous history to a model and ask it to compress/distill. The portion is a sliding window, like the first 70% of all existing history. The returned compressed message/snapshot replaces that 70%, duh!

### What I Learnt:
- It is cheating?..

### How `gemini-cli` does it:
- **Reference:** `packages/core/src/context/chatCompressionService.ts`
- **Distillation Prompt:** `packages/core/src/prompts/snippets.ts` (look for `DISTILLATION_PROMPT`)

---
*Date: Thursday, April 16, 2026*
*Status: WIP*
