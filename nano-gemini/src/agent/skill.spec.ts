import { expect } from 'chai';
import { SkillManager } from './skillManager.js';
import { AgentExecutor } from './executor.js';
import { HistoryManager } from '../llm/history.js';
import { LlmClient } from '../llm/client.js';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import os from 'node:os';

describe('Skill System', () => {
  let tempDir: string;
  let skillManager: SkillManager;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nano-gemini-skills-test-'));
    skillManager = new SkillManager(tempDir);
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('should discover and load skills', async () => {
    const skillContent = `---
name: test-skill
description: A test skill.
---
Test body content.`;
    
    await fs.mkdir(path.join(tempDir, 'test-skill'), { recursive: true });
    await fs.writeFile(path.join(tempDir, 'test-skill', 'SKILL.md'), skillContent);

    await skillManager.discover();
    const skill = skillManager.getSkill('test-skill');

    expect(skill).to.not.be.undefined;
    expect(skill?.name).to.equal('test-skill');
    expect(skill?.description).to.equal('A test skill.');
    expect(skill?.body).to.equal('Test body content.');
  });

  it('should register use_skill tool when skillManager is provided', () => {
    const client = {} as LlmClient;
    const history = new HistoryManager();
    const executor = new AgentExecutor(client, history, [], { skillManager });

    // @ts-ignore - accessing private tools for testing
    const tools = executor['tools'];
    expect(tools.has('use_skill')).to.be.true;
  });

  it('should fork a sub-agent when use_skill is executed', async () => {
    // Mock LlmClient
    const mockClient: LlmClient = {
      chat: async (messages: any[]) => {
        // Find the last assistant message and return it
        return {
          role: 'assistant',
          content: 'Skill execution result.',
        };
      }
    } as any;

    const skillContent = `---
name: test-skill
description: A test skill.
---
Test body content.`;
    
    await fs.mkdir(path.join(tempDir, 'test-skill'), { recursive: true });
    await fs.writeFile(path.join(tempDir, 'test-skill', 'SKILL.md'), skillContent);
    await skillManager.discover();

    const history = new HistoryManager();
    const executor = new AgentExecutor(mockClient, history, [], { skillManager });

    // @ts-ignore
    const useSkillTool = executor['tools'].get('use_skill');
    expect(useSkillTool).to.not.be.undefined;
    const result = await useSkillTool!.execute({ skill_name: 'test-skill', task_input: 'do something' });

    expect(result).to.equal('Skill execution result.');
  });
});
