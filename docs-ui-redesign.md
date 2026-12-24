# Atlas UI/UX release
Original navy/gold interface, responsive desktop/tablet/mobile, unified Atlas detail, 4 primary destinations, optional presentation and dark theme, search of the public geography/candidate index, and precise 13-digit TPS lookup against the existing published-data RLS policy. No database migration or data mutation.
- The public geometry reference is 2025; historical election data remains 2024.
- Offline: the PWA caches the app shell, last verified historical snapshot and visited static geometry. Exact TPS results and live synchronization require network; live API responses are not cached by the service worker.
- All public data numbers remain unchanged. The snapshot contains five published regions; Poso remains withheld pending validation.
- The overview separates published historical candidate-personal totals from province-level official aggregate data.
- No external fonts, analytics SDK, or framework runtime. Search index loads only on demand unless cached by PWA. Regional geometries are loaded on demand and kept in memory.
- Browser tests (Playwright with Chromium): `CHROMIUM_PATH=/path/to/chromium node --test tests/*test.js`. Tests mock API results or outages; they do not mutate Supabase. The 177-district traversal verifies all 2,017 village boundaries.
- Install via supported browser's PWA installation menu or iOS Safari Add to Home Screen. Pinch gestures are tested using pointer events in Chromium; real iOS hardware testing remains recommended.
