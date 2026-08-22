/**
 * SubSense Frontend Application
 * Interacts with local Express backend agents for subscription audit, cancellation negotiation, and retention discovery.
 */

// API Base URL (relative since frontend is served by Express server)
const API_BASE = window.location.origin.includes('http') ? window.location.origin : 'http://localhost:3000';

// Current active flow state
let activeService = null;
let currentCancellationData = null;

// DOM Elements
const modal = document.getElementById('cancelModal');
const btnCloseModal = document.getElementById('btnCloseModal');
const btnDoneModal = document.getElementById('btnDoneModal');
const modalServicePill = document.getElementById('modalServicePill');
const consoleLogs = document.getElementById('consoleLogs');

// Flow State Containers
const stateLoading = document.getElementById('state-loading');
const stateOffer = document.getElementById('state-offer');
const stateConfirm = document.getElementById('state-confirm');
const stateResult = document.getElementById('state-result');

// Flow Controls
const loadingTitle = document.getElementById('loadingTitle');
const loadingDesc = document.getElementById('loadingDesc');
const offerDetailsText = document.getElementById('offerDetailsText');
const btnAcceptOffer = document.getElementById('btnAcceptOffer');
const btnDeclineOffer = document.getElementById('btnDeclineOffer');
const confirmDialogTitle = document.getElementById('confirmDialogTitle');
const confirmMessageText = document.getElementById('confirmMessageText');
const btnKeepSubscription = document.getElementById('btnKeepSubscription');
const btnConfirmCancel = document.getElementById('btnConfirmCancel');
const resultTitle = document.getElementById('resultTitle');
const resultDesc = document.getElementById('resultDesc');
const toastContainer = document.getElementById('toastContainer');

// Stepper Elements
const stepNodes = [
  document.getElementById('step-1'),
  document.getElementById('step-2'),
  document.getElementById('step-3'),
  document.getElementById('step-4')
];
const stepConnectors = [
  document.getElementById('conn-1'),
  document.getElementById('conn-2'),
  document.getElementById('conn-3')
];

// Service Card Trigger Buttons
document.getElementById('btnAuditYoutube')?.addEventListener('click', () => auditService('youtube'));
document.getElementById('btnAuditHotstar')?.addEventListener('click', () => auditService('hotstar'));
document.getElementById('btnCancelYoutube')?.addEventListener('click', () => startCancelFlow('youtube'));
document.getElementById('btnCancelHotstar')?.addEventListener('click', () => startCancelFlow('hotstar'));
document.getElementById('btnRefreshAll')?.addEventListener('click', () => {
  auditService('youtube');
  auditService('hotstar');
});

// Modal Actions
btnCloseModal?.addEventListener('click', closeModal);
btnDoneModal?.addEventListener('click', closeModal);

btnKeepSubscription?.addEventListener('click', () => resumeDecision('keep_subscription'));
btnAcceptOffer?.addEventListener('click', () => resumeDecision('accept_offer'));
btnDeclineOffer?.addEventListener('click', () => showConfirmState(currentCancellationData));
btnConfirmCancel?.addEventListener('click', () => {
  if (confirm('Are you sure you want to permanently cancel this subscription?')) {
    resumeDecision('confirm_cancel');
  }
});

// Initialize on load
document.addEventListener('DOMContentLoaded', () => {
  appendLog('system', 'SubSense Client connected to http://localhost:3000');
  auditService('youtube', true);
  auditService('hotstar', true);
});

/**
 * 1. Audit Service Subscription
 */
async function auditService(service, isInitial = false) {
  const isYoutube = service === 'youtube';
  const endpoint = isYoutube ? `${API_BASE}/audit` : `${API_BASE}/hotstar/audit`;
  const auditBtn = document.getElementById(isYoutube ? 'btnAuditYoutube' : 'btnAuditHotstar');
  const spinIcon = auditBtn?.querySelector('.spin-icon');

  if (spinIcon) spinIcon.classList.add('spinning');
  if (!isInitial) showToast(`Auditing ${isYoutube ? 'YouTube' : 'JioHotstar'} subscription...`, 'info');

  try {
    const res = await fetch(endpoint);
    const data = await res.json();

    if (data.status === 'auth_required') {
      if (isYoutube) {
        document.getElementById('yt-status-badge').textContent = 'Auth Needed';
        document.getElementById('yt-status-badge').className = 'badge badge-warning';
      } else {
        document.getElementById('hotstar-status-badge').textContent = 'Auth Required';
        document.getElementById('hotstar-status-badge').className = 'badge badge-warning';
        document.getElementById('hotstar-session-text').textContent = 'Log In via Browser';
      }
      showToast(`${isYoutube ? 'YouTube' : 'JioHotstar'} requires profile authentication.`, 'warning');
      return;
    }

    if (isYoutube) {
      if (data.plan) document.getElementById('yt-plan-name').textContent = data.plan;
      if (data.price) document.getElementById('yt-price').textContent = data.price;
      if (data.renewal_date) document.getElementById('yt-renewal-date').textContent = data.renewal_date;
      document.getElementById('yt-status-badge').textContent = 'Active';
      document.getElementById('yt-status-badge').className = 'badge badge-active';
      document.getElementById('monthlySpend').textContent = data.price || '₹219.00';
    } else {
      if (data.plan) document.getElementById('hotstar-plan-name').textContent = data.plan;
      if (data.price) document.getElementById('hotstar-price').textContent = data.price;
      if (data.renewal_date) document.getElementById('hotstar-renewal-date').textContent = data.renewal_date;
    }

    if (!isInitial) showToast(`Updated ${isYoutube ? 'YouTube' : 'JioHotstar'} plan details!`, 'success');
  } catch (err) {
    console.error('Audit Error:', err);
    if (!isInitial) showToast(`Audit failed: ${err.message}`, 'error');
  } finally {
    if (spinIcon) spinIcon.classList.remove('spinning');
  }
}

/**
 * 2. Start Cancellation Flow
 */
async function startCancelFlow(service) {
  activeService = service;
  currentCancellationData = null;
  const isYoutube = service === 'youtube';

  modalServicePill.textContent = isYoutube ? 'YouTube' : 'JioHotstar';
  modalServicePill.style.background = isYoutube ? 'rgba(255, 0, 51, 0.15)' : 'rgba(31, 128, 224, 0.15)';
  modalServicePill.style.color = isYoutube ? '#ff4d6d' : '#38bdf8';

  openModal();
  setStep(1);
  showLoadingState('Launching Autonomous Browser Agent...', 'Connecting to active profile session and navigating to subscription settings.');
  appendLog('agent', `[${service.toUpperCase()}] Starting automated cancellation inspection...`);

  const endpoint = isYoutube ? `${API_BASE}/start-cancel` : `${API_BASE}/hotstar/start-cancel`;

  try {
    appendLog('agent', `[${service.toUpperCase()}] Navigating to cancellation reasons survey...`);
    setStep(2);

    const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
    const data = await res.json();
    currentCancellationData = data;

    if (data.status === 'auth_required') {
      showResultState('Authentication Required', data.message || 'Please log into the service profile first.', false);
      appendLog('danger', `[${service.toUpperCase()}] ${data.message}`);
      return;
    }

    if (data.status === 'error') {
      showResultState('Flow Interrupted', data.message || 'Error occurred during browser automation.', false);
      appendLog('danger', `[${service.toUpperCase()}] Error: ${data.message}`);
      return;
    }

    // Step 3: Checking Retention Offers
    setStep(3);
    appendLog('agent', `[${service.toUpperCase()}] Inspecting response DOM for retention offers...`);

    if (data.status === 'offer_found') {
      appendLog('offer', `[${service.toUpperCase()}] RETENTION OFFER DISCOVERED!`);
      showOfferState(data.offer_details);
      setStep(4);
    } else if (data.status === 'confirm_needed') {
      appendLog('agent', `[${service.toUpperCase()}] No retention offers provided. Reached confirmation barrier.`);
      showConfirmState(data);
      setStep(4);
    } else {
      showConfirmState(data);
      setStep(4);
    }
  } catch (err) {
    console.error('Start cancel error:', err);
    showResultState('Connection Error', err.message, false);
    appendLog('danger', `[${service.toUpperCase()}] Failed: ${err.message}`);
  }
}

/**
 * 3. Resume Decision
 */
async function resumeDecision(decision) {
  const isYoutube = activeService === 'youtube';
  const endpoint = isYoutube ? `${API_BASE}/resume` : `${API_BASE}/hotstar/resume`;

  showLoadingState('Executing Decision...', `Applying "${decision}" via live browser agent.`);
  appendLog('agent', `[${activeService.toUpperCase()}] Dispatching decision: ${decision}`);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision })
    });
    const result = await res.json();

    if (result.status === 'kept_subscription') {
      appendLog('success', `[${activeService.toUpperCase()}] Exit confirmed: Subscription remains active.`);
      showResultState('Subscription Kept Active', 'The cancellation flow was safely dismissed without modifying your active billing.', true);
      showToast('Subscription kept active successfully!', 'success');
      auditService(activeService, true);
    } else if (result.status === 'offer_accepted') {
      appendLog('success', `[${activeService.toUpperCase()}] Retention offer claimed successfully!`);
      showResultState('Retention Offer Claimed', result.message || 'Special offer applied to your account.', true);
      showToast('Retention offer claimed!', 'success');
      auditService(activeService, true);
    } else if (result.status === 'cancelled') {
      appendLog('danger', `[${activeService.toUpperCase()}] Final cancellation completed.`);
      showResultState('Subscription Cancelled', 'Your membership has been cancelled at the end of your billing cycle.', false);
      showToast('Subscription cancelled.', 'info');
      auditService(activeService, true);
    } else {
      appendLog('danger', `[${activeService.toUpperCase()}] Response: ${result.message || JSON.stringify(result)}`);
      showResultState('Action Result', result.message || 'Action executed.', false);
    }
  } catch (err) {
    console.error('Resume error:', err);
    showResultState('Execution Error', err.message, false);
    appendLog('danger', `[${activeService.toUpperCase()}] Error: ${err.message}`);
  }
}

/**
 * UI State Switchers
 */
function showLoadingState(title, desc) {
  stateLoading.classList.remove('hidden');
  stateOffer.classList.add('hidden');
  stateConfirm.classList.add('hidden');
  stateResult.classList.add('hidden');
  loadingTitle.textContent = title;
  loadingDesc.textContent = desc;
}

function showOfferState(details) {
  stateLoading.classList.add('hidden');
  stateOffer.classList.remove('hidden');
  stateConfirm.classList.add('hidden');
  stateResult.classList.add('hidden');
  offerDetailsText.textContent = typeof details === 'string' ? details : JSON.stringify(details);
}

function showConfirmState(data) {
  stateLoading.classList.add('hidden');
  stateOffer.classList.add('hidden');
  stateConfirm.classList.remove('hidden');
  stateResult.classList.add('hidden');

  if (data?.details?.dialog_title) {
    confirmDialogTitle.textContent = data.details.dialog_title;
  }
  if (data?.details?.message) {
    confirmMessageText.textContent = data.details.message;
  }
}

function showResultState(title, desc, isSuccess = true) {
  stateLoading.classList.add('hidden');
  stateOffer.classList.add('hidden');
  stateConfirm.classList.add('hidden');
  stateResult.classList.remove('hidden');

  resultTitle.textContent = title;
  resultDesc.textContent = desc;

  const resultIcon = document.getElementById('resultIcon');
  if (isSuccess) {
    resultIcon.style.background = 'var(--success-gradient)';
    resultIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6L9 17l-5-5"/></svg>';
  } else {
    resultIcon.style.background = 'var(--danger-gradient)';
    resultIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  }
}

function setStep(currentStep) {
  stepNodes.forEach((node, idx) => {
    if (idx + 1 < currentStep) {
      node.className = 'step-node completed';
    } else if (idx + 1 === currentStep) {
      node.className = 'step-node active';
    } else {
      node.className = 'step-node';
    }
  });

  stepConnectors.forEach((conn, idx) => {
    if (idx + 1 < currentStep) {
      conn.className = 'step-connector active';
    } else {
      conn.className = 'step-connector';
    }
  });
}

function openModal() {
  modal.classList.add('open');
}

function closeModal() {
  modal.classList.remove('open');
}

function appendLog(type, message) {
  const entry = document.createElement('div');
  entry.className = `log-entry log-${type}`;
  const timestamp = new Date().toLocaleTimeString();
  entry.textContent = `[${timestamp}] ${message}`;
  consoleLogs.appendChild(entry);
  consoleLogs.scrollTop = consoleLogs.scrollHeight;
}

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}
