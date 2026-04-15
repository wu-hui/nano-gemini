import { getEncoding, Tiktoken } from "js-tiktoken";
import type { Message } from "../llm/client.js";

export class TokenManager {
  private encoding: Tiktoken;

  constructor(encodingName: "cl100k_base" | "o200k_base" = "cl100k_base") {
    this.encoding = getEncoding(encodingName);
  }

  /**
   * Counts the number of tokens in a simple string.
   */
  countTokens(text: string): number {
    return this.encoding.encode(text).length;
  }

  /**
   * Counts the number of tokens in an array of messages.
   * Note: This is a simplified estimation.
   */
  countMessageTokens(messages: Message[]): number {
    let numTokens = 0;
    for (const message of messages) {
      numTokens += 4; // every message follows <im_start>{role/name}\n{content}<im_end>\n
      numTokens += this.countTokens(message.role);
      numTokens += this.countTokens(message.content);
      if (message.name) {
        numTokens += this.countTokens(message.name);
        numTokens += -1; // role is always required and always 1 token
      }
    }
    numTokens += 2; // every reply is primed with <im_start>assistant
    return numTokens;
  }
}
