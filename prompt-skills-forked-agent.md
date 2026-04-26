# Task: Implement "Forked Agent" Skill System

## Objective
Implement a sophisticated, isolated skill system in `nano-gemini` inspired by the "Forked Agent" pattern used in **Claude Code**. The goal is to execute specialized workflows (Skills) in a separate, temporary context to keep the main conversation history clean and token-efficient.

---

## 1. Reference: Claude Code Implementation Patterns
Since you do not have access to the reference source code, use these extracted patterns to guide your implementation of the "Forked" architecture.

### Pattern A: Creating an Isolated Context
When forking an agent, Claude Code creates a `SubagentContext` that clones the parent's state but isolates mutations.
```typescript
/**
 * Conceptual Subagent Context Creator
 */
function createSubagentContext(parentContext: ToolUseContext) {
  return {
    // 1. ISOLATE MUTATIONS: setAppState becomes a no-op so the subagent 
    // cannot accidentally modify the parent's global state.
    setAppState: () => {}, 
    
    // 2. CLONE READ-ONLY STATE: Copy the parent's file cache and 
    // current context so the subagent "knows" what the parent knows.
    readFileState: clone(parentContext.readFileState),
    
    // 3. IDENTIFIER: Every subagent gets its own unique ID.
    agentId: createNewAgentId(),
  };
}
```

### Pattern B: Context Handoff & Reporting Protocol
To ensure the sub-agent is effective and the parent stays informed, Claude Code uses a strict "Reporting Mandate."
```typescript
async function executeForkedSkill(skill, taskInput, parentContext) {
  // 1. MANDATE: Every sub-agent is told how to report back.
  const reportingMandate = `
When you complete the task, respond with a concise report covering what was done and any key findings. 
Your report will be relayed back to the main agent, so include only the essentials.`;

  // 2. ENVIRONMENT SNAPSHOT: Pass critical context like file lists and current date.
  const envSnapshot = `
Current Working Directory: ${process.cwd()}
Project Files: ${await getFileList()}
Date: ${new Date().toISOString()}`;

  // 3. FULL SYSTEM PROMPT: Skill + Mandate + Snapshot
  const subagentSystemPrompt = `${skill.body}\n\n${reportingMandate}\n\n${envSnapshot}\n\nTask: ${taskInput}`;
  
  // 4. Run the loop and wait for completion
  const subagentHistory = await runAgentLoop({ systemPrompt: subagentSystemPrompt });

  // 5. EXTRACT FINAL SUMMARY: Take only the text of the LAST assistant message.
  const finalSummary = subagentHistory.filter(m => m.role === 'assistant').at(-1).content;
  return `Skill "${skill.name}" execution finished. Summary: ${finalSummary}`;
}
```

---

## 2. Implementation Requirements for nano-gemini

### I. The `SkillManager` (`src/agent/skillManager.ts`)
- Load skills from the `skills/` directory.
- Parse YAML frontmatter for discovery and Markdown body for instructions.

### II. The `use_skill` Tool (`src/agent/executor.ts`)
- Implement a tool `use_skill(skill_name, task_input)`.
- **The Fork:** Instantiate a temporary `AgentExecutor` with a fresh `HistoryManager`.
- **Context Warm-up:** In the sub-agent's first message or system prompt, inject a **Environment Snapshot** (CWD, File List, Date).
- **The Mandate:** Append a instruction to the sub-agent's system prompt requiring it to provide a "concise summary of findings" upon completion.
- **Commit:** After the sub-agent finishes its task (stops calling tools), extract its **final text response** and return it as the `tool_result` to the main agent.

### III. Technical Requirements
- **Isolation:** The main `history.json` must NOT contain any internal turns of the forked agent.
- **State Persistence:** The forked agent must be able to use `write_file` to affect the project, but its *internal conversation* is ephemeral and discarded.
- **Shared Cache:** If possible, ensure the forked agent shares the `TokenManager` or any file-read caches from the parent to be efficient.

## 3. Gemini CLI Reference (Available in your workspace)
- **Tool Registry:** `gemini-cli/packages/core/src/tools/tool-registry.ts`.
- **Skill Discovery:** `gemini-cli/packages/core/src/skills/skillManager.ts`.

## Implementation Hint
The most common mistake is letting the sub-agent "forget" what the overall project is about. Always ensure the `envSnapshot` includes a list of files or the current branch name so the sub-agent doesn't have to spend its first 3 turns running `ls` and `git status`.
