import type { Message } from './client.js';

export class HistoryManager {
  private messages: Message[] = [];
  private snapshot?: Message | undefined;

  constructor(systemPrompt?: string) {
    if (systemPrompt) {
      this.messages.push({ role: 'system', content: systemPrompt });
    }
  }

  addMessage(message: Message) {
    this.messages.push(message);
  }

  setSnapshot(content: string) {
    this.snapshot = { role: 'system', content: `Previous State Snapshot:\n${content}` };
  }

  getMessages(): Message[] {
    const history = [...this.messages];
    if (this.snapshot) {
      // Snapshot goes right after the system prompt
      const systemPromptIndex = history.findIndex(m => m.role === 'system');
      if (systemPromptIndex !== -1) {
        history.splice(systemPromptIndex + 1, 0, this.snapshot);
      } else {
        history.unshift(this.snapshot);
      }
    }
    return history;
  }

  /**
   * Returns the portion of history to be compressed and the portion to keep.
   * Non-destructive.
   */
  getHistoryForDistillation(fraction: number = 0.5): { toDistill: Message[], toKeep: Message[] } {
    const historyToConsider = this.messages.slice(1); // Skip system prompt
    let splitIndex = Math.floor(historyToConsider.length * fraction);
    
    // Find a safe split point (prefer before a user message)
    // We search backwards from splitIndex to find the nearest user message
    for (let i = splitIndex; i >= 0; i--) {
      if (historyToConsider[i]?.role === 'user') {
        splitIndex = i;
        break;
      }
    }

    const toCompress = historyToConsider.slice(0, splitIndex);
    const toKeep = historyToConsider.slice(splitIndex);

    const toDistill = [...toCompress];
    if (this.snapshot) {
      toDistill.unshift(this.snapshot);
    }

    return { toDistill, toKeep };
  }

  /**
   * Commits the compression by updating the messages and setting the new snapshot.
   */
  commitCompression(toKeep: Message[], snapshotContent: string) {
    const systemPrompt = this.messages[0];
    if (systemPrompt && systemPrompt.role === 'system') {
      this.messages = [systemPrompt, ...toKeep];
    } else {
      this.messages = [...toKeep];
    }
    this.setSnapshot(snapshotContent);
  }

  /**
   * Commits the handoff by replacing the compressed portion with a single assistant summary message.
   */
  commitHandoff(toKeep: Message[], summary: string) {
    const systemPrompt = this.messages[0];
    const handoffMessage: Message = { role: 'assistant', content: summary };
    
    if (systemPrompt && systemPrompt.role === 'system') {
      this.messages = [systemPrompt, handoffMessage, ...toKeep];
    } else {
      this.messages = [handoffMessage, ...toKeep];
    }
  }

  clear() {
    this.messages = this.messages.filter(m => m.role === 'system');
    this.snapshot = undefined;
  }

  getRawMessages(): Message[] {
    return this.messages;
  }
}
