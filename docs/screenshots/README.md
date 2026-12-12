# Screenshots

`preview-*.png` were captured from the actual React component source using an offline browser harness with a real persistent SQLite database and the shared HTTP route contract. They are **preview evidence**, not a claim that the pinned React 18/Vite/Express dependency stack was run. See `../offline-browser-report.txt` for exact limitations.

After `npm install`, `npm run setup`, `npm run seed`, and `npm run dev`, open a separate terminal and run:

```sh
npx playwright install chromium
npm run screenshots
```

This runs the local production-stack browser smoke flow and creates `01-login.png` through `07-mobile-dashboard.png` plus `../browser-test-report.txt`. Review the images and report and commit them. Run against a fresh demonstration database, not a database containing real users. The smoke test creates a test account and a temporary event, books and cancels tickets, and removes the event from listings. The test account and cancelled booking remain in the test database; that database is gitignored.
