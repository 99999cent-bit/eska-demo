# ESKA: browser test sandbox

Source snapshot: 62c175d378a4f80c6b571957ac846385900c5c74, 99999cent-bit/eska-novaya work/eska-parity. This is separate from the read-only preview and the user's working database.

The frontend uses the same server business logic through a local worker running Pyodide 0.27.7, with Python and SQLite. A small adapter calls the original HTTP request handler without starting a socket. Data is saved to IndexedDB via IDBFS after every successful write, before the UI receives a success response. Simultaneous tabs are protected by a browser lock. No test business data is sent to GitHub. Only synthetic seed records are built in. The first launch requires internet access to the pinned Pyodide runtime. Server-side LibreOffice PDF generation is unavailable; the existing browser-print fallback remains. Browser data can be removed by clearing storage; download a local backup. Not production-ready, verified on emulated mobile Chromium, not physical Android.

No automatic publishing of real data. Rebuild only from a reviewed public source snapshot, retain the sandbox database mount and verify persistence/migrations. This snapshot does not automatically track future Python source changes.
