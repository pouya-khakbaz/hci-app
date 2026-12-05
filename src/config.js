// Where this copy of StreetSmart is running (decision D23).
//
// HOSTED is true in the copy published on GitHub Pages (built with
// VITE_HOSTED=1, see .github/workflows/pages.yml). That copy has no
// research computer behind it, so:
//   - observations stay on the phone (nothing is sent anywhere),
//   - there is no live view,
//   - the route planner can't save; it sends routes to phones in a link.
// On the team's computer (npm run dev / npm run phone) HOSTED is false and
// everything works as before.

export const HOSTED = import.meta.env.VITE_HOSTED === '1';

// The published app on GitHub Pages: route links made on the computer's
// planner point here, so a phone can use them anywhere.
export const PUBLIC_APP_URL = 'https://pouya-khakbaz.github.io/hci-app/';

// The route saved in the repository (data/route.json), built into the app,
// or null if there is none. Used when no other route is available.
const builtIn = import.meta.glob('../data/route.json', { eager: true, import: 'default' });
export const BUILT_IN_ROUTE = Object.values(builtIn)[0]?.points?.length ? Object.values(builtIn)[0] : null;
