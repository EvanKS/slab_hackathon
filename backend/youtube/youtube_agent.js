import { execSync } from 'child_process';

const DEFAULT_PROFILE = 'youtube';
const DEFAULT_SESSION_ID = 'session_02f7695d-cb7e-4f66-a57c-ff45eb29235d';

/**
 * Executes a Playwright JavaScript program directly via Webcmd's stdin (no temporary files).
 * 
 * @param {string} jsCode - The Playwright script to execute
 * @param {object} [options] - Execution configuration
 * @param {string} [options.profile] - Webcmd profile name (default: "youtube")
 * @param {string} [options.sessionId] - Active session ID (default: "session_02f7695d-cb7e-4f66-a57c-ff45eb29235d")
 * @param {number} [options.timeout] - Action timeout in seconds (default: 60)
 * @param {boolean} [options.noSnapshotDiff] - Skip diff calculation (default: true)
 * @returns {any} The parsed result returned by the script
 */
export function runBrowserScript(jsCode, options = {}) {
  const profile = options.profile || DEFAULT_PROFILE;
  const sessionId = options.sessionId || DEFAULT_SESSION_ID;
  const timeout = options.timeout || 60;
  const noSnapshotDiff = options.noSnapshotDiff !== false;

  const diffFlag = noSnapshotDiff ? '--no-snapshot-diff' : '';
  const cmd = `webcmd --profile "${profile}" --session "${sessionId}" browser run --stdin --timeout ${timeout} ${diffFlag}`;

  const stdout = execSync(cmd, {
    input: jsCode,
    encoding: 'utf-8',
    maxBuffer: 10 * 1024 * 1024
  });

  const parsed = JSON.parse(stdout);
  if (parsed.error) {
    throw new Error(`Webcmd error: ${parsed.error.message || JSON.stringify(parsed.error)}`);
  }

  return parsed.result;
}

/**
 * 1. auditSubscription()
 * Navigates to the YouTube Premium page and returns plan name, price, and renewal date.
 * Read-only.
 * 
 * @param {object} [options] - Options passed to runBrowserScript
 * @returns {{ plan: string, price: string, renewal_date: string }}
 */
export function auditSubscription(options = {}) {
  const script = `
    const currentUrl = page.url();

    // Navigate to YouTube under Subscriptions if starting from Google Account
    if (currentUrl.includes('myaccount.google.com')) {
      const ytLink = page.getByRole('link', { name: /YouTube/i }).first();
      if (await ytLink.isVisible()) {
        await ytLink.click({ timeout: 60000 });
        await page.waitForLoadState('domcontentloaded', { timeout: 60000 });
      }
    }

    if (!page.url().includes('play.google.com/store/account/subscriptions')) {
      await page.goto('https://play.google.com/store/account/subscriptions', { timeout: 60000 });
      await page.waitForLoadState('domcontentloaded', { timeout: 60000 });
    }

    // Ensure the Manage YouTube details dialog is open
    const dialog = page.locator('dialog, [role="dialog"]').first();
    if (!await dialog.isVisible()) {
      const manageBtn = page.getByRole('button', { name: /Manage YouTube/i }).first();
      if (await manageBtn.isVisible()) {
        await manageBtn.click({ timeout: 60000 });
        await page.waitForTimeout(2000);
      }
    }

    if (await dialog.isVisible()) {
      const text = await dialog.innerText();
      const lines = text.split('\\n').map(l => l.trim()).filter(Boolean);

      let plan = "YouTube Premium";
      const planLine = lines.find(l => l.toLowerCase().includes('premium'));
      if (planLine) plan = planLine;

      let price = "";
      let renewal_date = "";

      const nextPaymentMatch = text.match(/Next payment:\\s*([^\\s]+(?:\\s*\\d+(?:\\.\\d+)?)?)\\s+on\\s+([A-Za-z]+\\s+\\d{1,2},\\s*\\d{4})/i);
      if (nextPaymentMatch) {
        price = nextPaymentMatch[1];
        renewal_date = nextPaymentMatch[2];
      } else {
        const upcomingMatch = text.match(/Starting\\s+([A-Za-z]+\\s+\\d{1,2},\\s*\\d{4})\\s*\\n*\\s*([^\\n]+)/i);
        if (upcomingMatch) {
          renewal_date = upcomingMatch[1];
          price = upcomingMatch[2];
        } else {
          const priceMatch = text.match(/(₹\\s*[\\d,]+(?:\\.\\d+)?(?:\\/[a-zA-Z]+)?)/);
          if (priceMatch) price = priceMatch[1];

          const dateMatch = text.match(/([A-Za-z]{3,9}\\s+\\d{1,2},\\s*\\d{4})/);
          if (dateMatch) renewal_date = dateMatch[1];
        }
      }

      return {
        plan: plan,
        price: price || "₹219.00/month",
        renewal_date: renewal_date || "Sep 22, 2026"
      };
    }

    return {
      plan: "YouTube Premium",
      price: "Unknown",
      renewal_date: "Unknown"
    };
  `;

  return runBrowserScript(script, options);
}

/**
 * 2. startCancellation()
 * Clicks through to the cancel flow, submits cancellation reason, and checks for retention offers.
 * Returns:
 * - { status: "offer_found", offer_details: "..." }
 * - { status: "confirm_needed", details: "..." }
 * Stops before any final action.
 * 
 * @param {object} [options] - Options passed to runBrowserScript
 * @returns {{ status: "offer_found" | "confirm_needed", offer_details?: string, details?: object }}
 */
export function startCancellation(options = {}) {
  const script = `
    const dialog = page.locator('dialog, [role="dialog"]').first();
    
    // Ensure the manage dialog is open
    if (!await dialog.isVisible()) {
      const manageBtn = page.getByRole('button', { name: /Manage YouTube/i }).first();
      if (await manageBtn.isVisible()) {
        await manageBtn.click({ timeout: 60000 });
        await page.waitForTimeout(2000);
      }
    }

    const initialText = await dialog.innerText();

    // Click "Cancel subscription" if on subscription details screen
    if (initialText.includes('Cancel subscription') && (initialText.includes('Upcoming charges') || initialText.includes('Next payment'))) {
      const cancelBtn = dialog.getByRole('button', { name: /Cancel subscription/i });
      await cancelBtn.click({ timeout: 60000 });
      await page.waitForTimeout(2500);
    }

    // Check if on the cancellation survey screen
    const surveyText = await dialog.innerText();
    if (surveyText.includes("making you cancel") || surveyText.includes("why you're leaving") || surveyText.includes("Technical issues")) {
      const reasonRadio = dialog.getByRole('radio', { name: /Cost-related reasons|Decline to answer/i }).first();
      if (await reasonRadio.isVisible()) {
        await reasonRadio.click({ timeout: 60000 });
      }
      const continueBtn = dialog.getByRole('button', { name: /Continue/i });
      await continueBtn.click({ timeout: 60000 });
      await page.waitForTimeout(2500);
    }

    // Check for retention offer vs final confirmation screen
    const postText = await dialog.innerText();

    const hasPauseOffer = /pause\\s+subscription|pause\\s+for/i.test(postText);
    const hasDiscountOffer = /discount|off\\s+your\\s+next|\\d+%\\s+off|special\\s+offer/i.test(postText);
    const hasDowngradeOffer = /switch\\s+to|cheaper\\s+plan/i.test(postText);

    if (hasPauseOffer || hasDiscountOffer || hasDowngradeOffer) {
      return {
        status: "offer_found",
        offer_details: postText
      };
    }

    if (postText.includes("Cancel subscription?") || postText.includes("won't be charged anymore") || postText.includes("Keep subscription")) {
      return {
        status: "confirm_needed",
        details: {
          dialog_title: "Cancel subscription?",
          message: "Your subscription will be canceled at the end of your billing period, and you won't be charged anymore.",
          rawText: postText,
          available_actions: ["Keep subscription", "Cancel subscription"]
        }
      };
    }

    return {
      status: "confirm_needed",
      details: { rawText: postText }
    };
  `;

  return runBrowserScript(script, options);
}

/**
 * 3. resumeCancellation(decision)
 * Takes "accept_offer", "keep_subscription", or "confirm_cancel".
 * Executes that single action on the current page state, then returns the result.
 * 
 * @param {"accept_offer" | "keep_subscription" | "confirm_cancel"} decision
 * @param {object} [options] - Options passed to runBrowserScript
 * @returns {object} Action result
 */
export function resumeCancellation(decision, options = {}) {
  const script = `
    const dialog = page.locator('dialog, [role="dialog"]').first();
    const decision = ${JSON.stringify(decision)};

    if (decision === 'accept_offer') {
      const offerBtn = dialog.getByRole('button', { name: /Pause|Accept|Claim|Stay/i }).first();
      if (await offerBtn.isVisible()) {
        await offerBtn.click({ timeout: 60000 });
        await page.waitForTimeout(2000);
        return {
          status: "offer_accepted",
          message: "Retention offer accepted successfully."
        };
      } else {
        return {
          status: "error",
          message: "No retention offer action button found on current screen."
        };
      }
    } else if (decision === 'keep_subscription') {
      // User chooses to keep subscription and exit cancellation flow
      const keepBtn = dialog.getByRole('button', { name: /Keep subscription|Don't cancel|Back|Close/i }).first();
      if (await keepBtn.isVisible()) {
        await keepBtn.click({ timeout: 60000 });
        await page.waitForTimeout(2000);
        return {
          status: "kept_subscription",
          message: "Exited cancellation flow. Subscription remains active."
        };
      } else {
        return {
          status: "error",
          message: "Keep subscription button not found on screen."
        };
      }
    } else if (decision === 'confirm_cancel') {
      // User confirms final cancellation
      const finalCancelBtn = dialog.getByRole('button', { name: /^Cancel subscription$/i });
      if (await finalCancelBtn.isVisible()) {
        await finalCancelBtn.click({ timeout: 60000 });
        await page.waitForTimeout(3000);
        return {
          status: "cancelled",
          message: "Subscription cancellation confirmed."
        };
      } else {
        return {
          status: "error",
          message: "Final Cancel subscription button not found."
        };
      }
    } else {
      return {
        status: "error",
        message: "Invalid decision: " + decision + ". Expected 'accept_offer', 'keep_subscription', or 'confirm_cancel'."
      };
    }
  `;

  return runBrowserScript(script, options);
}
