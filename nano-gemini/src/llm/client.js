import OpenAI from 'openai';
import dotenv from 'dotenv';
dotenv.config();
export class LlmClient {
    openai;
    model;
    constructor(apiKey = 'lm-studio', baseURL = process.env.LM_STUDIO_URL || 'http://localhost:1234/v1', model = 'gemma-2-27b') {
        this.openai = new OpenAI({
            apiKey,
            baseURL,
        });
        this.model = model;
    }
    async chat(messages, tools) {
        const body = {
            model: this.model,
            messages: messages,
        };
        if (tools && tools.length > 0) {
            body.tools = tools;
            body.tool_choice = 'auto';
        }
        const response = await this.openai.chat.completions.create(body);
        const choice = response.choices[0];
        if (!choice) {
            throw new Error('No choice in response');
        }
        const content = choice.message.content || '';
        const { thought, text } = this.parseThought(content);
        const assistantMessage = {
            role: 'assistant',
            content: text,
        };
        if (thought !== undefined) {
            assistantMessage.thought = thought;
        }
        if (choice.message.tool_calls) {
            assistantMessage.tool_calls = choice.message.tool_calls;
        }
        return assistantMessage;
    }
    parseThought(content) {
        const thoughtMatch = content.match(/<thought>([\s\S]*?)<\/thought>/);
        if (thoughtMatch) {
            const thought = thoughtMatch[1]?.trim();
            const text = content.replace(thoughtMatch[0], '').trim();
            return thought !== undefined ? { thought, text } : { text };
        }
        return { text: content };
    }
}
//# sourceMappingURL=client.js.map