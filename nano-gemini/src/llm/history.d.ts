import type { Message } from './client.js';
export declare class HistoryManager {
    private messages;
    constructor(systemPrompt?: string);
    addMessage(message: Message): void;
    getMessages(): Message[];
    clear(): void;
    getSystemPrompt(): string | undefined;
}
//# sourceMappingURL=history.d.ts.map