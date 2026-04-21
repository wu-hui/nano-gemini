import { expect } from 'chai';
import { AgentExecutor } from './executor.js';
import { HistoryManager } from '../llm/history.js';
import { LlmClient } from '../llm/client.js';
import type { Message, AssistantMessage } from '../llm/client.js';
import fs from 'fs/promises';

class MockLlmClient extends LlmClient {
  public chatCalls: { messages: Message[], tools: any }[] = [];
  public responses: AssistantMessage[] = [];

  constructor() {
    super('mock-api-key', 'http://mock-url/v1', 'mock-model');
  }

  async chat(messages: Message[], tools?: any): Promise<AssistantMessage> {
    this.chatCalls.push({ messages: [...messages], tools });
    const response = this.responses.shift();
    return response || { role: 'assistant', content: 'Default Response' };
  }
}

describe('AgentExecutor History Compression', () => {
  let mockClient: MockLlmClient;
  let history: HistoryManager;
beforeEach(async () => {
  mockClient = new MockLlmClient();
  history = new HistoryManager('System');
  // Clean up files if they exist
  for (const f of ['SESSION.md', 'history.json']) {
    try {
      await fs.unlink(f);
    } catch {}
  }
});

after(async () => {
  for (const f of ['SESSION.md', 'history.json']) {
    try {
      await fs.unlink(f);
    } catch {}
  }
});


  it('should not trigger compression when tokens are below maxTokens', async () => {
    const executor = new AgentExecutor(mockClient as any, history, [], {
      maxTokens: 1000,
      strategy: 'gemini'
    });

    mockClient.responses = [{ role: 'assistant', content: 'Short response' }];
    await executor.run('Short query');
    
    const distillationCall = mockClient.chatCalls.find(c => 
      c.messages.some(m => m.content.includes('History to distill:'))
    );
    expect(distillationCall).to.be.undefined;
  });

  it('should trigger compression when tokens exceed maxTokens', async () => {
    const executor = new AgentExecutor(mockClient as any, history, [], {
      maxTokens: 100,
      strategy: 'gemini',
      maxTurns: 20
    });

    const longQuery = Array.from({ length: 500 }, () => Math.random().toString(36)[2]).join('');
    
    mockClient.responses = [
      { role: 'assistant', content: '<state_snapshot>Compressed</state_snapshot>' }, // Distillation
      { role: 'assistant', content: 'Final' } // Turn
    ];

    await executor.run(longQuery);

    const distillationCall = mockClient.chatCalls.find(c => 
      c.messages.some(m => m.content.includes('History to distill:'))
    );
    expect(distillationCall).to.exist;
  });

  it('should include previous snapshot and old messages in distillation request', async () => {
    const executor = new AgentExecutor(mockClient as any, history, [], {
      maxTokens: 10,
      strategy: 'gemini',
      maxTurns: 20
    });

    history.setSnapshot('Previous Snapshot');
    history.addMessage({ role: 'user', content: 'Old Message' });
    
    mockClient.responses = [
      { role: 'assistant', content: '<state_snapshot>New Snapshot</state_snapshot>' },
      { role: 'assistant', content: 'Response' }
    ];

    await executor.run('New Query');

    const distCall = mockClient.chatCalls.find(c => 
      c.messages.some(m => m.content.includes('History to distill:'))
    );
    
    expect(distCall).to.exist;
    const userMsg = distCall!.messages.find(m => m.role === 'user');
    expect(userMsg?.content).to.contain('Previous State Snapshot:');
    expect(userMsg?.content).to.contain('Previous Snapshot');
    expect(userMsg?.content).to.contain('Old Message');
  });

  it('should persist snapshot and recent messages in the following turn', async () => {
    const executor = new AgentExecutor(mockClient as any, history, [], {
      maxTokens: 500,
      strategy: 'gemini',
      maxTurns: 20
    });

    // Roughly 1000 tokens
    history.addMessage({ role: 'user', content: 'X'.repeat(2000) });
    history.addMessage({ role: 'assistant', content: 'Y'.repeat(2000) });

    mockClient.responses = [
      { role: 'assistant', content: '<state_snapshot>PERSISTED STATE</state_snapshot>' }, // Distillation
      { role: 'assistant', content: 'Final response' } // Turn
    ];

    await executor.run('Query to preserve');

    const turnCall = mockClient.chatCalls[mockClient.chatCalls.length - 1];
    expect(turnCall).to.exist;
    const messages = turnCall!.messages;

    expect(messages[0]?.role).to.equal('system');
    expect(messages[0]?.content).to.equal('System');

    expect(messages[1]?.role).to.equal('system');
    expect(messages[1]?.content).to.contain('PERSISTED STATE');

    expect(messages[2]?.role).to.equal('user');
    expect(messages[2]?.content).to.contain('Query to preserve');
  });

  describe("'claude' strategy", () => {
    it('should group messages into rounds and preserve tool results', async () => {
      const executor = new AgentExecutor(mockClient as any, history, [], {
        maxTokens: 100,
        strategy: 'claude',
        maxTurns: 20
      });

      // Round 1: [User, Assistant(ToolCall), ToolResult]
      history.addMessage({ role: 'user', content: 'User 1 ' + 'A'.repeat(1000) });
      history.addMessage({ role: 'assistant', content: 'Thinking...', tool_calls: [{ id: '1', type: 'function', function: { name: 'ls', arguments: '{}' } }] } as any);
      history.addMessage({ role: 'tool', content: 'file1.txt', tool_call_id: '1', name: 'ls' });

      mockClient.responses = [
        { role: 'assistant', content: '<summary>Summary of Round 1</summary>' }, // Compaction
        { role: 'assistant', content: 'Final Response' } // Turn
      ];

      await executor.run('User 2');

      const turnCall = mockClient.chatCalls[mockClient.chatCalls.length - 1];
      expect(turnCall).to.exist;
      const messages = turnCall!.messages;
      
      expect(messages[0]?.role).to.equal('system'); // System prompt
      expect(messages[1]?.role).to.equal('system'); // Snapshot
      expect(messages[1]?.content).to.contain('Summary of Round 1');

      expect(messages[2]?.role).to.equal('user');
      expect(messages[2]?.content).to.contain('User 2');
    });

    it('should strip large tool outputs before compaction', async () => {
        const executor = new AgentExecutor(mockClient as any, history, [], {
          maxTokens: 10,
          strategy: 'claude',
          maxTurns: 20
        });
  
        history.addMessage({ role: 'user', content: 'Request large data' });
        history.addMessage({ role: 'tool', content: 'X'.repeat(5000), tool_call_id: 'large', name: 'big_tool' });
  
        mockClient.responses = [
          { role: 'assistant', content: '<summary>Summary of large data</summary>' },
          { role: 'assistant', content: 'Done' }
        ];
  
        await executor.run('Next');
  
        const compactionCall = mockClient.chatCalls.find(c => 
            c.messages.some(m => m.content.includes('History to summarize:'))
        );
        expect(compactionCall).to.exist;
        const userMsg = compactionCall!.messages.find(m => m.role === 'user');
        expect(userMsg?.content).to.contain('[Output truncated: 5000 chars omitted]');
      });
  });

  describe("'codex' strategy", () => {
    it('should replace history with a handoff memento and persist to history.json', async () => {
      const executor = new AgentExecutor(mockClient as any, history, [], {
        maxTokens: 100, // Reduced but enough to trigger once
        strategy: 'codex',
        maxTurns: 20
      });

      history.addMessage({ role: 'user', content: 'Old work ' + 'A'.repeat(1000) });
      history.addMessage({ role: 'assistant', content: 'Did some work' });

      mockClient.responses = [
        { role: 'assistant', content: '- **Current Progress:** Done A\n- **Context & Constraints:** Use B\n- **Next Steps:** Do C' }, // Handoff
        { role: 'assistant', content: 'Continuing' } // Turn
      ];

      await executor.run('New query');

      const turnCall = mockClient.chatCalls[mockClient.chatCalls.length - 1];
      expect(turnCall).to.exist;
      const messages = turnCall!.messages;

      // Expected sequence:
      // 1. System Prompt
      // 2. Handoff Summary (assistant)
      // 3. New Query (user)
      expect(messages).to.have.lengthOf(3);
      expect(messages[0]?.role).to.equal('system');
      
      expect(messages[1]?.role).to.equal('assistant');
      expect(messages[1]?.content).to.contain('[CONTEXT CHECKPOINT: HANDOFF SUMMARY]');
      expect(messages[1]?.content).to.contain('Current Progress');

      expect(messages[2]?.role).to.equal('user');
      expect(messages[2]?.content).to.equal('New query');

      // Verify persistence
      const historyFile = await fs.readFile('history.json', 'utf-8');
      const logs = JSON.parse(historyFile);
      expect(logs).to.have.lengthOf(1);
      expect(logs[0].history).to.have.lengthOf(4); // [System, Old work, Did work, New query]
    });
  });
});
