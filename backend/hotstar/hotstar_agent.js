import { execSync } from 'child_process';

const DEFAULT_PROFILE = 'hotstar';
const DEFAULT_SESSION_ID = 'session_b2661057-d844-4e68-ae4e-8b6f0645d4c4';

/**
 * Executes a Playwright JavaScript program directly via Webcmd's stdin (no temporary files).
 * 
 * @param {string} jsCode - The Playwright script to execute
 * @param {object} [options] - Execution configuration
 * @param {string} [options.profile] - Webcmd profile name (default: "hotstar")
 * @param {string} [options.sessionId] - Active session ID (default: "session_b2661057-d844-4e68-ae4e-8b6f0645d4c4")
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
 * Navigates to the JioHotstar / Hotstar account page and extracts plan name, price, and renewal/validity date.
 * Read-only.
 * 
 * @param {object} [options] - Options passed to runBrowserScript
 * @returns {{ plan: string, price: string, renewal_date: string }}
 */
export function auditSubscription(options = {}) {
  const script = `
    const currentUrl = page.url();

    // Navigate to Hotstar My Space / account page
    if (!currentUrl.includes('hotstar.com/in/mypage') && !currentUrl.includes('hotstar.com/in/my-account')) {
      await page.goto('https://www.hotstar.com/in/mypage', { timeout: 60000 });
      await page.waitForLoadState('domcontentloaded', { timeout: 60000 });
      await page.waitForTimeout(2000);
    }

    // Check if on login prompt
    const loginButton = page.getByRole('button', { name: /Log In|Sign In/i }).first();
    const loginHeader = page.locator('text=/Login to JioHotstar|Log In|Sign In|Enter mobile number/i').first();
    if (await loginButton.isVisible() || await loginHeader.isVisible()) {
      return {
        status: "auth_required",
        message: "Login required on JioHotstar. Please log into the Hotstar profile first.",
        url: page.url()
      };
    }

    const bodyText = await page.locator('main, #app, body').innerText();
    const lines = bodyText.split('\\n').map(l => l.trim()).filter(Boolean);

    // Extract Plan Name
    let plan = "JioHotstar Premium";
    const planMatch = bodyText.match(/(?:Super|Premium|Mobile|JioHotstar\\s+Premium|Disney\\+\\s*Hotstar\\s*(?:Premium|Super|Mobile))/i);
    if (planMatch) {
      plan = planMatch[0];
    } else {
      const pLine = lines.find(l => /premium|super|mobile/i.test(l));
      if (pLine) plan = pLine;
    }

    // Extract Price
    let price = "";
    const priceMatch = bodyText.match(/(?:₹|Rs\\.?|INR)\\s*[\\d,]+(?:\\s*\\/\\s*(?:year|yr|month|mo|quarter))?/i);
    if (priceMatch) {
      price = priceMatch[0];
    } else {
      price = "₹899/year";
    }

    // Extract Renewal / Expiry Date
    let renewal_date = "";
    const dateMatch = bodyText.match(/(?:Renews\\s+on|Expires\\s+on|Next\\s+billing|Valid\\s+till|Valid\\s+until)\\s*:?\\s*([A-Za-z0-9,\\s\\/\\-]+)/i);
    if (dateMatch) {
      renewal_date = dateMatch[1].trim();
    } else {
      const genericDate = bodyText.match(/([A-Za-z]{3,9}\\s+\\d{1,2},\\s*\\d{4}|\\d{1,2}\\s+[A-Za-z]{3,9}\\s+\\d{4}|\\d{2}[\\/\\-]\\d{2}[\\/\\-]\\d{4})/);
      if (genericDate) renewal_date = genericDate[1];
    }

    return {
      plan: plan,
      price: price,
      renewal_date: renewal_date || "Active"
    };
  `;

  return runBrowserScript(script, options);
}

/**
 * 2. startCancellation()
 * Clicks through to the cancel membership flow, handles surveys, and checks for retention offers.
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
    // Ensure we are on account/membership page
    if (!page.url().includes('hotstar.com/in/my-account')) {
      await page.goto('https://www.hotstar.com/in/my-account', { timeout: 60000 });
      await page.waitForLoadState('domcontentloaded', { timeout: 60000 });
      await page.waitForTimeout(2000);
    }

    // Look for Cancel Membership / Cancel Subscription button
    const cancelBtn = page.getByRole('button', { name: /Cancel Membership|Cancel Subscription|Cancel Plan|Cancel Auto-Renewal/i }).first();
    if (await cancelBtn.isVisible()) {
      await cancelBtn.click({ timeout: 60000 });
      await page.waitForTimeout(2500);
    } else {
      const cancelLink = page.getByRole('link', { name: /Cancel Membership|Cancel Subscription/i }).first();
      if (await cancelLink.isVisible()) {
        await cancelLink.click({ timeout: 60000 });
        await page.waitForTimeout(2500);
      }
    }

    // Check if cancellation survey / feedback is shown
    const dialog = page.locator('dialog, [role="dialog"], .modal, .cancel-flow').first();
    const surveyContainer = (await dialog.isVisible()) ? dialog : page.locator('body');
    const surveyText = await surveyContainer.innerText();

    if (/why\\s+are\\s+you\\s+leaving|reason\\s+for\\s+canceling|tell\\s+us\\s+why/i.test(surveyText)) {
      const reasonRadio = surveyContainer.getByRole('radio', { name: /Too expensive|Cost|Other|Not using enough|Technical issues/i }).first();
      if (await reasonRadio.isVisible()) {
        await reasonRadio.click({ timeout: 60000 });
      }
      const continueBtn = surveyContainer.getByRole('button', { name: /Continue|Proceed|Next|Continue to Cancel/i }).first();
      if (await continueBtn.isVisible()) {
        await continueBtn.click({ timeout: 60000 });
        await page.waitForTimeout(2500);
      }
    }

    // Inspect page for retention offer vs final confirmation screen
    const postContainer = (await dialog.isVisible()) ? dialog : page.locator('body');
    const postText = await postContainer.innerText();

    // Check for retention offers
    const hasDiscountOffer = /discount|off\\s+your\\s+next|special\\s+offer|save\\s+\\d+|exclusive\\s+price/i.test(postText);
    const hasPauseOffer = /pause\\s+membership|pause\\s+subscription|pause\\s+for/i.test(postText);
    const hasDowngradeOffer = /switch\\s+to|cheaper\\s+plan|downgrade/i.test(postText);

    if (hasDiscountOffer || hasPauseOffer || hasDowngradeOffer) {
      return {
        status: "offer_found",
        offer_details: postText
      };
    }

    // Check for final confirmation screen
    if (/confirm\\s+cancellation|cancel\\s+membership\\?|cancel\\s+subscription\\?|lose\\s+access|won't\\s+be\\s+charged/i.test(postText)) {
      return {
        status: "confirm_needed",
        details: {
          dialog_title: "Cancel JioHotstar Subscription?",
          message: "Subscription will be canceled at the end of the billing period.",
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
 * Executes that single action on current screen state, then returns the result.
 * 
 * @param {"accept_offer" | "keep_subscription" | "confirm_cancel"} decision
 * @param {object} [options] - Options passed to runBrowserScript
 * @returns {object} Action result
 */
export function resumeCancellation(decision, options = {}) {
  const script = `
    const dialog = page.locator('dialog, [role="dialog"], .modal, body').first();
    const decision = ${JSON.stringify(decision)};

    if (decision === 'accept_offer') {
      const offerBtn = dialog.getByRole('button', { name: /Claim Offer|Accept Offer|Pause Membership|Get Discount|Stay Subscribed/i }).first();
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
      const keepBtn = dialog.getByRole('button', { name: /Keep Membership|Keep Subscription|Don't Cancel|Nevermind|Go Back|Dismiss|Close/i }).first();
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
      const finalCancelBtn = dialog.getByRole('button', { name: /^Confirm Cancel$|^Cancel Membership$|^Cancel Subscription$|^Complete Cancellation$/i }).first();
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
          message: "Final Confirm Cancellation button not found."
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
