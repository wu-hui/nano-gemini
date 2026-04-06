import type { Message } from './client.js';

export class HistoryManager {
  private messages: Message[] = [];

  constructor(systemPrompt?: string) {
    if (systemPrompt) {
      this.messages.push({ role: 'system', content: systemPrompt });
    }
  }

  addMessage(message: Message) {
    this.messages.push(message);
  }

  getMessages(): Message[] {
    return [...this.messages];
  }

  clear() {
    this.messages = this.messages.filter(m => m.role === 'system');
  }

  getSystemPrompt(): string | undefined {
    return this.messages.find(m => m.role === 'system')?.content;
  }
}
