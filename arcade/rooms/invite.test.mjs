import test from "node:test";
import assert from "node:assert/strict";
import { inviteURL, consumeInvite, shareInvite } from "./invite.mjs";

test("game-specific invitations drop host parameters and consume the code once", () => {
  for (const slug of ["chess", "meddle"]) {
    const base = "https://example.org/Daemoncade/games/" + slug + "/";
    const host = new URL(base + "?room=host&name=test#extra");
    const url = new URL(inviteURL(host, "ABCDEFG2"));
    assert.equal(url.href, base + "?room=join#invite=ABCDEFG2");
    const history = {
      state: 1,
      replaceState(state, _, path) {
        assert.equal(state, 1);
        url.href = new URL(path, url).href;
      },
    };
    assert.equal(consumeInvite(url, history), "ABCDEFG2");
    assert.equal(url.href, base + "?room=join");
    assert.equal(consumeInvite(url, history), null);
  }
});

test("reject incorrect length, ambiguous characters and appended parameters", () => {
  for (const code of [
    "",
    "12345678",
    "ABCDEFG",
    "ABCDEFGI",
    "ABCDEFG2?extra",
    "ABCDEFG2&name=Jo",
    "%41BCDEFG2",
  ]) {
    const page = new URL("https://example.org/?room=join#invite=" + code);
    assert.throws(() => inviteURL(page, code));
    assert.equal(consumeInvite(page, { replaceState() {} }), null);
  }
  const host = new URL("https://example.org/?room=host#invite=ABCDEFG2");
  assert.equal(consumeInvite(host, {}), null);
});

test("native share and clipboard fallback respect cancellation and explicit copy", async () => {
  const link = "https://example.org/?room=join#invite=ABCDEFG2";
  const copied = [];
  const browser = { clipboard: { writeText: (text) => copied.push(text) } };
  assert.equal(await shareInvite(link, browser), "copied");
  browser.share = ({ url }) => assert.equal(url, link);
  assert.equal(await shareInvite(link, browser), "shared");
  browser.share = () => {
    throw new DOMException("Cancelled", "AbortError");
  };
  assert.equal(await shareInvite(link, browser), "cancelled");
  assert.deepEqual(copied, [link]);
  assert.equal(await shareInvite(link, browser, true), "copied");
  browser.share = () => {
    throw new Error("Unsupported");
  };
  assert.equal(await shareInvite(link, browser), "copied");
  assert.equal(await shareInvite(link, {}), "manual");
});
