import { startCancellation } from './youtube_agent.js';

console.log('Running startCancellation()...\n');

try {
  const result = startCancellation();
  console.log('Result:', JSON.stringify(result, null, 2));
} catch (error) {
  console.error('Error during startCancellation:', error);
}
