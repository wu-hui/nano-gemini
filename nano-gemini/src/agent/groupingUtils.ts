import type { Message } from '../llm/client.js';

export interface ApiRound {
  messages: Message[];
}

/**
 * Groups messages into API rounds.
 * A round starts with a 'user' message and includes all subsequent 
 * 'assistant' and 'tool' messages until the next 'user' message.
 * System messages at the beginning are ignored or treated as part of the first round if no user message exists.
 */
export function groupMessagesIntoRounds(messages: Message[]): ApiRound[] {
  const rounds: ApiRound[] = [];
  let currentRound: Message[] = [];

  for (const message of messages) {
    if (message.role === 'user') {
      if (currentRound.length > 0) {
        rounds.push({ messages: currentRound });
      }
      currentRound = [message];
    } else if (message.role === 'system' && currentRound.length === 0) {
        // Keep initial system messages together or as part of the first round
        currentRound.push(message);
    } else {
      currentRound.push(message);
    }
  }

  if (currentRound.length > 0) {
    rounds.push({ messages: currentRound });
  }

  return rounds;
}

/**
 * Flattens API rounds back into a single message array.
 */
export function flattenRounds(rounds: ApiRound[]): Message[] {
  return rounds.flatMap(r => r.messages);
}
