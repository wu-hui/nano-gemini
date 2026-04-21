import fs from 'fs/promises';
import type { LlmClient, Message } from '../llm/client.js';

export const HANDOFF_PROMPT = `
You are preparing a handoff for another senior developer who will take over this task. 
Summarize the progress, key architectural decisions, and the exact next steps.

Your summary MUST follow this exact format:
- **Current Progress:** (What has been done)
- **Context & Constraints:** (Key technical decisions or user preferences)
- **Next Steps:** (Verbatim tasks remaining)

Be concise but highly technical.
`.trim();

export interface HandoffResult {
  summary: string;
  toKeep: Message[];
}

export class HandoffService {
  constructor(private client: LlmClient) {}

  /**
   * Generates a handoff memento and persists full history.
   */
  async generateHandoff(messages: Message[], fraction: number = 0.7): Promise<HandoffResult> {
    // 1. Persistence: Save full history before compression
    await this.persistHistory(messages);

    // 2. Split history
    // Skip system prompt at index 0
    const historyToConsider = messages.slice(1);
    const splitIndex = Math.floor(historyToConsider.length * fraction);
    
    const toSummarize = historyToConsider.slice(0, splitIndex);
    const toKeep = historyToConsider.slice(splitIndex);

    // 3. Summarize
    const summarizationMessages: Message[] = [
      { role: 'system', content: HANDOFF_PROMPT },
      { role: 'user', content: `History to summarize for handoff:\n${JSON.stringify(toSummarize, null, 2)}` }
    ];

    const response = await this.client.chat(summarizationMessages);
    let summary = response.content;

    if (!summary.startsWith('[CONTEXT CHECKPOINT: HANDOFF SUMMARY]')) {
        summary = `[CONTEXT CHECKPOINT: HANDOFF SUMMARY]\n\n${summary}`;
    }

    return {
      summary,
      toKeep
    };
  }

  private async persistHistory(messages: Message[]) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      history: messages
    };
    // Append to history.json (reading existing or starting new array)
    let currentLogs: any[] = [];
    try {
      const data = await fs.readFile('history.json', 'utf-8');
      currentLogs = JSON.parse(data);
    } catch (e) {
      // File doesn't exist or is empty
    }
    currentLogs.push(logEntry);
    await fs.writeFile('history.json', JSON.stringify(currentLogs, null, 2), 'utf-8');
  }
}
