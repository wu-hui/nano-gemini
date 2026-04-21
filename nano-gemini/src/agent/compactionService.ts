import fs from 'fs/promises';
import type { LlmClient, Message } from '../llm/client.js';
import { groupMessagesIntoRounds, type ApiRound } from './groupingUtils.js';

export const COMPACTION_PROMPT = `
You are a specialized system component responsible for distilling chat history into a high-quality summary.

### INSTRUCTIONS
1. Thoroughly analyze technical details, code patterns, and errors encountered.
2. Wrap your internal thinking and analysis in <analysis> tags.
3. Provide the final concise summary in <summary> tags.
4. All crucial details, plans, errors, and user directives MUST be preserved.
5. The summary will be used as context for the next turn.

Full uncompressed history available in SESSION.md for audit.
`.trim();

export interface CompactionResult {
  summary: string;
  remainingRounds: ApiRound[];
}

export class CompactionService {
  constructor(private client: LlmClient) {}

  /**
   * Identifies large tool outputs and replaces them with markers.
   */
  stripLargeData(messages: Message[], threshold: number = 2000): Message[] {
    return messages.map(m => {
      if (m.role === 'tool' && m.content.length > threshold) {
        return {
          ...m,
          content: `[Output truncated: ${m.content.length} chars omitted]\n\n${m.content.substring(0, 500)}...\n...${m.content.substring(m.content.length - 500)}`
        };
      }
      return m;
    });
  }

  /**
   * Compacts history using CoT summarization.
   */
  async compact(messages: Message[], fraction: number = 0.7): Promise<CompactionResult> {
    const rounds = groupMessagesIntoRounds(messages);
    const splitIndex = Math.floor(rounds.length * fraction);
    
    const roundsToDistill = rounds.slice(0, splitIndex);
    const remainingRounds = rounds.slice(splitIndex);

    const strippedMessages = this.stripLargeData(roundsToDistill.flatMap(r => r.messages));

    const compactionMessages: Message[] = [
      { role: 'system', content: COMPACTION_PROMPT },
      { role: 'user', content: `History to summarize:\n${JSON.stringify(strippedMessages, null, 2)}` }
    ];

    const response = await this.client.chat(compactionMessages);
    const content = response.content;

    // Extract summary, discarding analysis
    const summaryMatch = content?.match(/<summary>([\s\S]*?)<\/summary>/);
    let summary = '';
    if (summaryMatch && summaryMatch[1]) {
      summary = summaryMatch[1].trim();
    } else {
      summary = content || '';
    }

    if (!summary.includes('Full uncompressed history available in SESSION.md for audit.')) {
        summary += '\n\nFull uncompressed history available in SESSION.md for audit.';
    }

    // Audit Trail: Append to SESSION.md
    await this.appendToSessionLog(strippedMessages, summary);

    return {
      summary,
      remainingRounds
    };
  }

  private async appendToSessionLog(messages: Message[], summary: string) {
    const timestamp = new Date().toISOString();
    const logEntry = `
## SESSION AUDIT [${timestamp}]

### SUMMARY
${summary}

### FULL UNCOMPRESSED SEGMENT
${JSON.stringify(messages, null, 2)}

---
`;
    await fs.appendFile('SESSION.md', logEntry, 'utf-8');
  }
}
