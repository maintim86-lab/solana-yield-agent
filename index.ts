/**
 * Strategy plugins can be added here.
 * Example: concentrated liquidity range management, leveraged looping, etc.
 */

export interface Strategy {
  id: string;
  name: string;
  description: string;
  evaluate(context: any): Promise<{ action: string; params: any }>;
}

// Placeholder for future strategy modules
export const strategies: Strategy[] = [];
