import { Command } from 'commander';
import chalk from 'chalk';
import dotenv from 'dotenv';
import path from 'path';
import { LlmClient } from './llm/client.js';
import { HistoryManager } from './llm/history.js';
import { AgentExecutor, type ContextManagementStrategy } from './agent/executor.js';
import { SkillManager } from './agent/skillManager.js';
import { ContextManager } from './agent/contextManager.js';
import { lsTool, readFileTool, shellTool } from './tools/base.js';
import { getSystemPrompt } from './prompts/index.js';

dotenv.config();

const program = new Command();

program
  .name('nano-gemini')
  .description('A lightweight, autonomous terminal-first AI agent.')
  .version('1.0.0');

program
  .option('-u, --url <url>', 'LM Studio URL', process.env.LM_STUDIO_URL || 'http://localhost:1234/v1')
  .option('-c, --context-management <strategy>', 'Context management strategy (gemini, simple, claude, codex)', 'gemini')
  .argument('[query]', 'The task or question for the agent')
  .action(async (query, options) => {
    if (!query) {
      console.log(chalk.blue('Nano-Gemini is ready. Please provide a query.'));
      return;
    }

    console.log(chalk.blue('Nano-Gemini is starting...'));
    console.log(`${chalk.green('LM Studio URL:')} ${options.url}`);
    console.log(`${chalk.green('Context Strategy:')} ${options.contextManagement}`);

    const client = new LlmClient('lm-studio', options.url);
    
    // Discover project context (GEMINI.md files)
    const contextManager = new ContextManager();
    await contextManager.findProjectRoot();
    const rootContext = await contextManager.loadRootContext();
    const contextInstructions = rootContext ? contextManager.formatInstructions([rootContext]) : '';

    const history = new HistoryManager(getSystemPrompt(contextInstructions));
    
    const skillManager = new SkillManager(path.join(process.cwd(), 'skills'));
    await skillManager.discover();

    const executor = new AgentExecutor(client, history, [lsTool, readFileTool, shellTool], {
      strategy: options.contextManagement as ContextManagementStrategy,
      skillManager,
      contextManager
    });

    try {
      const result = await executor.run(query);
      console.log(chalk.bold('\nFinal Result:'));
      console.log(result);
    } catch (error: any) {
      console.error(chalk.red('Error:'), error.message);
    }
  });

program.parse();
