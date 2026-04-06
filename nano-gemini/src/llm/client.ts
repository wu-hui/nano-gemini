import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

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

export class LlmClient {
  private openai: OpenAI;
  private model: string;

  constructor(apiKey: string = 'lm-studio', baseURL: string = process.env.LM_STUDIO_URL || 'http://localhost:1234/v1', model: string = 'gemma-2-27b') {
    this.openai = new OpenAI({
      apiKey,
      baseURL,
    });
    this.model = model;
  }

  async chat(messages: Message[], tools?: OpenAI.Chat.ChatCompletionTool[]): Promise<AssistantMessage> {
    const body: OpenAI.Chat.ChatCompletionCreateParamsNonStreaming = {
      model: this.model,
      messages: messages as any,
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

    const assistantMessage: AssistantMessage = {
      role: 'assistant',
      content: text,
    };

    if (thought !== undefined) {
      assistantMessage.thought = thought;
    }

    if (choice.message.tool_calls) {
      assistantMessage.tool_calls = choice.message.tool_calls as ToolCall[];
    }

    return assistantMessage;
  }

  private parseThought(content: string): { thought?: string, text: string } {
    const thoughtMatch = content.match(/<thought>([\s\S]*?)<\/thought>/);
    if (thoughtMatch) {
      const thought = thoughtMatch[1]?.trim();
      const text = content.replace(thoughtMatch[0], '').trim();
      return thought !== undefined ? { thought, text } : { text };
    }
    return { text: content };
  }
}
