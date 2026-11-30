import { c as invoke } from "./core-BmCth7or.js";
import { i as listen } from "./event-B6i5xKse.js";
// ../../node_modules/.pnpm/@tauri-apps+plugin-deep-link@2.6.3/node_modules/@tauri-apps/plugin-deep-link/dist-js/index.js
/**
* Set your Tauri application as the default handler for a URL, or check which URL(s) it was opened with.
*
* @module
*/
/**
* Get the current URLs that triggered the deep link. Use this on app load to check whether your app was started via a deep link.
*
* @example
* ```typescript
* import { getCurrent } from '@tauri-apps/plugin-deep-link';
* const urls = await getCurrent();
* ```
*
* #### Platform-specific
*
* - **Windows / Linux:** This function reads the command line arguments and checks if there's only one value, which must be an URL with scheme matching one of the configured values.
*   Note that you must manually check the arguments when registering deep link schemes dynamically with {@link register}.
*   Additionally, the deep link might have been provided as a CLI argument so you should check if its format matches what you expect.
*
* @returns A promise resolving to the list of URLs that triggered the deep link, or `null` if the app was not started via a deep link.
* @since 2.0.0
*/
async function getCurrent() {
	return await invoke("plugin:deep-link|get_current");
}
/**
* Helper function for the `deep-link://new-url` event to run a function each time the protocol is triggered while the app is running. Use {@link getCurrent} on app load to check whether your app was started via a deep link.
*
* @param handler The function to call with the list of URLs the app was requested to open, every time this happens while the app is running.
*
* @example
* ```typescript
* import { onOpenUrl } from '@tauri-apps/plugin-deep-link';
* await onOpenUrl((urls) => { console.log(urls) });
* ```
*
* #### Platform-specific
*
* - **Windows / Linux:** Unsupported without the single-instance plugin. The OS will spawn a new app instance passing the URL as a CLI argument.
*
* @returns A promise resolving to a function that unregisters the event listener.
* @since 2.0.0
*/
async function onOpenUrl(handler) {
	return await listen("deep-link://new-url", (event) => {
		handler(event.payload);
	});
}
export { getCurrent, onOpenUrl };
