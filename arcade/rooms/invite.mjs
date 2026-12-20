export const codePattern = /^[A-HJ-NP-Z2-9]{8}$/;

// Keep the code out of the initial page request. Never copy the host's
// query, fragment, identity or resume token into the invitation.
export function inviteURL(page, code) {
  if (typeof code !== "string" || !codePattern.test(code)) throw Error("Invalid room code");
  const url = new URL(page.origin);
  url.pathname = page.pathname;
  url.search = "?room=join";
  url.hash = "invite=" + code;
  return url.href;
}

export function consumeInvite(page, history) {
  if (page.search !== "?room=join" || !page.hash.startsWith("#invite=")) return null;
  const code = page.hash.slice("#invite=".length);
  history.replaceState(history.state, "", page.pathname + page.search);
  return codePattern.test(code) ? code : null;
}

// Call the native share sheet directly within the button's user gesture.
// Cancelling it should never unexpectedly change the clipboard.
export async function shareInvite(url, browser, copyOnly = false) {
  if (!copyOnly && typeof browser.share === "function") {
    try {
      await browser.share({ title: "Join my Daemoncade room", url });
      return "shared";
    } catch (error) {
      if (error?.name === "AbortError") return "cancelled";
    }
  }
  try {
    await browser.clipboard.writeText(url);
    return "copied";
  } catch {
    return "manual";
  }
}
