import { auditSubscription } from './youtube_agent.js';

console.log('Running auditSubscription()...\n');

try {
  const result = auditSubscription();
  console.log('Result:', JSON.stringify(result, null, 2));
} catch (error) {
  console.error('Error during audit:', error);
}
