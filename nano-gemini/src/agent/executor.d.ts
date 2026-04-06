import type { LlmClient } from '../llm/client.js';
import { HistoryManager } from '../llm/history.js';
export interface Tool {
    name: string;
    description: string;
    parameters: any;
    execute(args: any): Promise<any>;
}
export declare class AgentExecutor {
    private client;
    private history;
    private tools;
    private maxTurns;
    constructor(client: LlmClient, history: HistoryManager, tools: Tool[]);
    run(query: string): Promise<string>;
}
//# sourceMappingURL=executor.d.ts.map