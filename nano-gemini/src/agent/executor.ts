import type { LlmClient, Message, AssistantMessage, ToolCall } from '../llm/client.js';
import { HistoryManager } from '../llm/history.js';
import { TokenManager } from '../utils/tokenizer.js';
import { distillOutput } from '../utils/distiller.js';
import { DISTILLATION_PROMPT } from '../prompts/index.js';
import OpenAI from 'openai';
import chalk from 'chalk';

export interface Tool {
  name: string;
  description: string;
  parameters: any; // JSON Schema
  execute(args: any): Promise<any>;
}

export type ContextManagementStrategy = 'gemini' | 'simple';

export interface ExecutorOptions {
  maxTurns?: number;
  strategy?: ContextManagementStrategy;
  maxTokens?: number;
}

export class AgentExecutor {
  private client: LlmClient;
  private history: HistoryManager;
  private tools: Map<string, Tool> = new Map();
  private maxTurns: number = 10;
  private strategy: ContextManagementStrategy = 'gemini';
  private maxTokens: number = 100000; // 100k trigger (within 128k window)
  private tokenManager: TokenManager;

  constructor(client: LlmClient, history: HistoryManager, tools: Tool[], options?: ExecutorOptions) {
    this.client = client;
    this.history = history;
    this.tokenManager = new TokenManager();
    this.maxTurns = options?.maxTurns ?? 10;
    this.strategy = options?.strategy ?? 'gemini';
    this.maxTokens = options?.maxTokens ?? 100000;

    for (const tool of tools) {
      this.tools.set(tool.name, tool);
    }
  }

  async run(query: string) {
    this.history.addMessage({ role: 'user', content: query });

    let turnCount = 0;
    while (turnCount < this.maxTurns) {
      turnCount++;
      const messages = this.prepareMessages();
      
      const openAiTools: any[] = Array.from(this.tools.values()).map(t => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        }
      }));

      // 2.1 Monitor window usage
      const currentTokens = this.tokenManager.countMessageTokens(messages);
      console.log(chalk.gray(`[Context: ${currentTokens} tokens]`));

      // Check for compression trigger
      if (this.strategy === 'gemini' && currentTokens > this.maxTokens) {
        await this.compressHistory();
        // Continue to next turn with compressed history
        continue;
      }

      const response: AssistantMessage = await this.client.chat(messages, openAiTools.length > 0 ? openAiTools : undefined);

      // Log thought if any
      if (response.thought) {
        console.log(`${chalk.yellow('Thought:')} ${response.thought}`);
      }

      this.history.addMessage(response);

      if (!response.tool_calls || response.tool_calls.length === 0) {
        return response.content;
      }

      for (const toolCall of response.tool_calls) {
        const tool = this.tools.get(toolCall.function.name);
        if (tool) {
          console.log(`${chalk.green('Action:')} ${tool.name}(${toolCall.function.arguments})`);
          try {
            const args = JSON.parse(toolCall.function.arguments);
            const result = await tool.execute(args);
            
            this.history.addMessage({
              role: 'tool',
              content: typeof result === 'string' ? result : JSON.stringify(result, null, 2),
              tool_call_id: toolCall.id,
              name: tool.name,
            });
          } catch (error: any) {
            this.history.addMessage({
              role: 'tool',
              content: `Error: ${error.message}`,
              tool_call_id: toolCall.id,
              name: tool.name,
            });
          }
        } else {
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

  /**
   * Prepares messages for the LLM based on the selected strategy.
   */
  private prepareMessages(): Message[] {
    const rawMessages = this.history.getMessages();

    if (this.strategy === 'simple') {
      return rawMessages.map(m => ({
        ...m,
        content: m.role === 'tool' ? distillOutput(m.content) : m.content
      }));
    }

    // 'gemini' strategy:
    // "truncate tool output (middle out) as long as it is not the tools from the last turn"
    const prepared = rawMessages.map((m, index) => {
      if (m.role === 'tool') {
        const isLastTurnTool = index >= rawMessages.length - 2; // Rough estimate: Tool call + Tool output are last
        if (!isLastTurnTool) {
          return { ...m, content: distillOutput(m.content) };
        }
      }
      return m;
    });

    return prepared;
  }

  /**
   * Compresses the old part of the history using semantic distillation.
   */
  private async compressHistory() {
    console.log(chalk.cyan('[Context Management] Triggering semantic compression...'));
    
    // Split history: Keep 30% most recent raw, compress the rest (0.7 fraction for compression)
    const { toDistill, toKeep } = this.history.getHistoryForDistillation(0.7);
    
    // Prepare distillation query
    const distillationMessages: Message[] = [
      { role: 'system', content: DISTILLATION_PROMPT },
      { role: 'user', content: `History to distill:\n${JSON.stringify(toDistill, null, 2)}` }
    ];

    try {
      const response = await this.client.chat(distillationMessages);
      if (response.content) {
        console.log(chalk.cyan('[Context Management] History compressed into state snapshot.'));
        this.history.commitCompression(toKeep, response.content);
      }
    } catch (error: any) {
      console.error(chalk.red('[Context Management] Compression failed:'), error.message);
      // On failure, we don't commit. The next turn will try again if tokens are still high.
    }
  }
}
