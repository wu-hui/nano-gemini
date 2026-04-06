import { HistoryManager } from '../llm/history.js';
import OpenAI from 'openai';
export class AgentExecutor {
    client;
    history;
    tools = new Map();
    maxTurns = 10;
    constructor(client, history, tools) {
        this.client = client;
        this.history = history;
        for (const tool of tools) {
            this.tools.set(tool.name, tool);
        }
    }
    async run(query) {
        this.history.addMessage({ role: 'user', content: query });
        let turnCount = 0;
        while (turnCount < this.maxTurns) {
            turnCount++;
            const messages = this.history.getMessages();
            const openAiTools = Array.from(this.tools.values()).map(t => ({
                type: 'function',
                function: {
                    name: t.name,
                    description: t.description,
                    parameters: t.parameters,
                }
            }));
            const response = await this.client.chat(messages, openAiTools.length > 0 ? openAiTools : undefined);
            // Log thought if any
            if (response.thought) {
                console.log(`[Thought]: ${response.thought}`);
            }
            this.history.addMessage(response);
            if (!response.tool_calls || response.tool_calls.length === 0) {
                return response.content;
            }
            for (const toolCall of response.tool_calls) {
                const tool = this.tools.get(toolCall.function.name);
                if (tool) {
                    console.log(`[Action]: ${tool.name}(${toolCall.function.arguments})`);
                    try {
                        const args = JSON.parse(toolCall.function.arguments);
                        const result = await tool.execute(args);
                        this.history.addMessage({
                            role: 'tool',
                            content: typeof result === 'string' ? result : JSON.stringify(result),
                            tool_call_id: toolCall.id,
                        });
                    }
                    catch (error) {
                        this.history.addMessage({
                            role: 'tool',
                            content: `Error: ${error.message}`,
                            tool_call_id: toolCall.id,
                        });
                    }
                }
                else {
                    this.history.addMessage({
                        role: 'tool',
                        content: `Error: Tool ${toolCall.function.name} not found.`,
                        tool_call_id: toolCall.id,
                    });
                }
            }
        }
        return "Max turns reached.";
    }
}
//# sourceMappingURL=executor.js.map