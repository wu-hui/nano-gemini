import { expect } from 'chai';
import { AgentExecutor } from './executor.js';
import { HistoryManager } from '../llm/history.js';
import { LlmClient } from '../llm/client.js';
import type { Message, AssistantMessage } from '../llm/client.js';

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

  beforeEach(() => {
    mockClient = new MockLlmClient();
    history = new HistoryManager('System');
  });

  it('should not trigger compression when tokens are below maxTokens', async () => {
    const executor = new AgentExecutor(mockClient as any, history, [], {
      maxTokens: 500,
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
      strategy: 'gemini'
    });

    // Random non-compressible string to ensure high token count
    const longQuery = Array.from({ length: 500 }, () => Math.random().toString(36)[2]).join('');
    
    mockClient.responses = [
      { role: 'assistant', content: '<state_snapshot>Compressed</state_snapshot>' }, // Distillation
      { role: 'assistant', content: 'Final' } // Turn
    ];

    await executor.run(longQuery);

    const distillationCall = mockClient.chatCalls.find(c => 
      c.messages.some(m => m.content.includes('History to distill:'))
    );
    expect(distillationCall).to.not.be.undefined;
  });

  it('should include previous snapshot and old messages in distillation request', async () => {
    const executor = new AgentExecutor(mockClient as any, history, [], {
      maxTokens: 10, // Force trigger
      strategy: 'gemini'
    });

    history.setSnapshot('Ancient Snapshot');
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
    expect(userMsg?.content).to.contain('Ancient Snapshot');
    expect(userMsg?.content).to.contain('Old Message');
  });

  it('should persist snapshot and recent messages in the following turn', async () => {
    const executor = new AgentExecutor(mockClient as any, history, [], {
      maxTokens: 150,
      strategy: 'gemini'
    });

    history.addMessage({ role: 'user', content: 'Old message to distill ' + 'A'.repeat(500) });
    history.addMessage({ role: 'assistant', content: 'Assistant response to distill ' + 'B'.repeat(500) });

    mockClient.responses = [
      { role: 'assistant', content: '<state_snapshot>PERSISTED STATE</state_snapshot>' }, // Distillation
      { role: 'assistant', content: 'Final response' } // Turn
    ];

    await executor.run('Query to preserve');

    const turnCall = mockClient.chatCalls[mockClient.chatCalls.length - 1];
    expect(turnCall).to.exist;
    const messages = turnCall!.messages;

    // Expected sequence:
    // 1. System Prompt
    // 2. State Snapshot (system)
    // 3. Recent User Query
    expect(messages).to.have.lengthOf(3);
    
    expect(messages[0]?.role).to.equal('system');
    expect(messages[0]?.content).to.equal('System');

    expect(messages[1]?.role).to.equal('system');
    expect(messages[1]?.content).to.contain('Previous State Snapshot:');
    expect(messages[1]?.content).to.contain('PERSISTED STATE');

    expect(messages[2]?.role).to.equal('user');
    expect(messages[2]?.content).to.contain('Query to preserve');
  });
});
