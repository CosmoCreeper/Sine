/**
 * @license This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If
 *   a copy of the MPL was not distributed with this file, You can obtain one at
 *   http://mozilla.org/MPL/2.0/.
 * @file Checks Zen Mods navigation in new and reused preferences tabs.
 */

it("Zen Mods opens Sine in fresh and reused preferences tabs", async () => {
  const { AppConstants } = ChromeUtils.importESModule(
    "resource://gre/modules/AppConstants.sys.mjs"
  );
  if (AppConstants.MOZ_APP_NAME !== "zen") return;

  const { setInterval, clearInterval } = ChromeUtils.importESModule(
    "resource://gre/modules/Timer.sys.mjs"
  );
  const waitFor = (condition, message) =>
    new Promise((resolve, reject) => {
      let attempts = 0;
      const timer = setInterval(() => {
        if (condition()) {
          clearInterval(timer);
          resolve();
        } else if (++attempts === 200) {
          clearInterval(timer);
          reject(new Error(message));
        }
      }, 50);
    });

  const wm = Services.wm;
  const currentWindow = () => wm.getMostRecentWindow("navigator:browser");
  await waitFor(() => currentWindow()?.gBrowserInit?.delayedStartupFinished, "Zen did not start");
  await currentWindow().SessionStore.promiseAllWindowsRestored;
  await waitFor(() => currentWindow()?.SineAPI?.manager, "Sine did not initialize");
  const win = currentWindow();
  await win.openPreferences("paneZenMarketplace");
  const browser = win.gBrowser.selectedBrowser;
  const view = () => browser.contentDocument?.querySelector("#categories")?.currentView;
  const showingMods = () =>
    win.gBrowser.selectedBrowser === browser &&
    view() === "paneSineMods" &&
    browser.contentDocument.querySelector("#sineModsList")?.getClientRects().length;

  try {
    await waitFor(showingMods, "Mods did not open Sine on first load");
    await win.openPreferences("panePrivacy");
    await waitFor(() => view() === "panePrivacy", "Privacy did not open");
    await win.openPreferences("paneZenMarketplace");
    await waitFor(showingMods, "Mods did not return to Sine in the same tab");

    await win.openPreferences("panePrivacy");
    await waitFor(() => view() === "panePrivacy", "Privacy did not reopen");
    browser.contentWindow.location.hash = "zenMarketplace";
    await waitFor(showingMods, "The marketplace hash did not return to Sine");
  } catch (error) {
    throw new Error(`${error.message} (URL: ${browser.currentURI.spec}, view: ${view()})`, {
      cause: error,
    });
  } finally {
    const tab = win.gBrowser.getTabForBrowser(browser);
    if (tab && browser.currentURI.spec.startsWith("about:preferences")) win.gBrowser.removeTab(tab);
  }
});
