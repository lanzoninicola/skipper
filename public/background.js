console.log("Running background.js")

typeof chrome !== 'undefined' && typeof chrome.runtime !== 'undefined'

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log("Received message in background.js:", request);


});
