// Where the API lives.
// - Normally the pages are served by the Node server itself (http://localhost:5000
//   or Vercel), so the API is on the same address: "".
// - If you open the pages with VS Code Live Server (port 5500), the API is still
//   on the Node server at port 5000, so we point there.
window.API_BASE = (function () {
    var port = window.location.port;

    if (port === "5500" || port === "5501") {
        return window.location.protocol + "//" + window.location.hostname + ":5000";
    }

    return "";
})();
