import { expect } from 'chai';
import { ContextManager } from './contextManager.js';
import { AgentExecutor } from './executor.js';
import { HistoryManager } from '../llm/history.js';
import { LlmClient } from '../llm/client.js';
import { readFileTool } from '../tools/base.js';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import os from 'node:os';

describe('Context System (JIT)', () => {
  let tempDir: string;
  let contextManager: ContextManager;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nano-gemini-context-test-'));
    contextManager = new ContextManager();
    // Force project root to tempDir
    await fs.writeFile(path.join(tempDir, 'package.json'), '{}');
    await contextManager.findProjectRoot(tempDir);
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('should load root GEMINI.md on startup', async () => {
    const rootContent = 'Root instructions';
    await fs.writeFile(path.join(tempDir, 'GEMINI.md'), rootContent);

    const rootContext = await contextManager.loadRootContext();
    expect(rootContext?.content).to.equal(rootContent);
  });

  it('should load subdirectory GEMINI.md JIT when tool is called', async () => {
    const subDir = path.join(tempDir, 'src');
    const subContent = 'Subdirectory instructions';
    await fs.mkdir(subDir);
    await fs.writeFile(path.join(subDir, 'GEMINI.md'), subContent);
    await fs.writeFile(path.join(subDir, 'app.ts'), 'console.log("hello")');

    const mockClient: LlmClient = {
      chat: async (messages: any[]) => {
        // If the last message is a tool result, return a final answer
        if (messages[messages.length - 1].role === 'tool') {
          return { role: 'assistant', content: 'Finished' };
        }
        // Otherwise, call the tool
        return {
          role: 'assistant',
          content: 'I need to read the file.',
          tool_calls: [{
            id: 'call_1',
            type: 'function',
            function: {
              name: 'read_file',
              arguments: JSON.stringify({ path: path.join(subDir, 'app.ts') })
            }
          }]
        };
      }
    } as any;

    const history = new HistoryManager();
    const executor = new AgentExecutor(mockClient, history, [readFileTool], { contextManager });

    await executor.run('Read src/app.ts');

    // Check if context was injected into history
    const messages = history.getRawMessages();
    const systemMessage = messages.find(m => m.role === 'system' && m.content?.includes(subContent));
    
    expect(systemMessage).to.not.be.undefined;
    expect(systemMessage?.content).to.contain('src/GEMINI.md');
  });

  it('should not load the same GEMINI.md twice', async () => {
    const subDir = path.join(tempDir, 'src');
    await fs.mkdir(subDir);
    await fs.writeFile(path.join(subDir, 'GEMINI.md'), 'Content');
    
    await contextManager.loadJitContext(path.join(subDir, 'app.ts'));
    const secondLoad = await contextManager.loadJitContext(path.join(subDir, 'app.ts'));
    
    expect(secondLoad).to.have.lengthOf(0);
  });
});
