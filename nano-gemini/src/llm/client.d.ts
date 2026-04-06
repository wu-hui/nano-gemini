import OpenAI from 'openai';
export interface Message {
    role: 'system' | 'user' | 'assistant' | 'tool';
    content: string;
    name?: string;
    tool_call_id?: string;
}
export interface ToolCall {
    id: string;
    type: 'function';
    function: {
        name: string;
        arguments: string;
    };
}
export interface AssistantMessage extends Message {
    role: 'assistant';
    tool_calls?: ToolCall[];
    thought?: string;
}
export declare class LlmClient {
    private openai;
    private model;
    constructor(apiKey?: string, baseURL?: string, model?: string);
    chat(messages: Message[], tools?: OpenAI.Chat.ChatCompletionTool[]): Promise<AssistantMessage>;
    private parseThought;
}
//# sourceMappingURL=client.d.ts.map