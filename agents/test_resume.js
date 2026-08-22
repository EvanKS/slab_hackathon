import { startCancellation, resumeCancellation, auditSubscription } from './youtube_agent.js';

console.log('--- Step 1: Entering cancel flow via startCancellation() ---');
const cancelResult = startCancellation();
console.log('startCancellation() result:', JSON.stringify(cancelResult, null, 2));

console.log('\n--- Step 2: Calling resumeCancellation("keep_subscription") ---');
const resumeResult = resumeCancellation('keep_subscription');
console.log('resumeCancellation("keep_subscription") result:', JSON.stringify(resumeResult, null, 2));

console.log('\n--- Step 3: Auditing subscription state via auditSubscription() ---');
const auditResult = auditSubscription();
console.log('auditSubscription() result:', JSON.stringify(auditResult, null, 2));
