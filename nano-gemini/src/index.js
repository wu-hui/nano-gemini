import { Command } from 'commander';
import chalk from 'chalk';
import dotenv from 'dotenv';
import { LlmClient } from './llm/client.js';
import { HistoryManager } from './llm/history.js';
import { AgentExecutor } from './agent/executor.js';
import { lsTool, readFileTool, shellTool } from './tools/base.js';
import { SYSTEM_PROMPT } from './prompts/index.js';
dotenv.config();
const program = new Command();
program
    .name('nano-gemini')
    .description('A lightweight, autonomous terminal-first AI agent.')
    .version('1.0.0');
program
    .option('-u, --url <url>', 'LM Studio URL', process.env.LM_STUDIO_URL || 'http://localhost:1234/v1')
    .argument('[query]', 'The task or question for the agent')
    .action(async (query, options) => {
    if (!query) {
        console.log(chalk.blue('Nano-Gemini is ready. Please provide a query.'));
        return;
    }
    console.log(chalk.blue('Nano-Gemini is starting...'));
    console.log(`${chalk.green('LM Studio URL:')} ${options.url}`);
    const client = new LlmClient('lm-studio', options.url);
    const history = new HistoryManager(SYSTEM_PROMPT);
    const executor = new AgentExecutor(client, history, [lsTool, readFileTool, shellTool]);
    try {
        const result = await executor.run(query);
        console.log(chalk.bold('\nFinal Result:'));
        console.log(result);
    }
    catch (error) {
        console.error(chalk.red('Error:'), error.message);
    }
});
program.parse();
//# sourceMappingURL=index.js.map