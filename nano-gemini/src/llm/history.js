export class HistoryManager {
    messages = [];
    constructor(systemPrompt) {
        if (systemPrompt) {
            this.messages.push({ role: 'system', content: systemPrompt });
        }
    }
    addMessage(message) {
        this.messages.push(message);
    }
    getMessages() {
        return [...this.messages];
    }
    clear() {
        this.messages = this.messages.filter(m => m.role === 'system');
    }
    getSystemPrompt() {
        return this.messages.find(m => m.role === 'system')?.content;
    }
}
//# sourceMappingURL=history.js.map