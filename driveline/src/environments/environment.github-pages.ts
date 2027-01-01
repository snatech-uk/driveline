import type { FirebaseWebConfig } from './firebase-config';
/** GitHub Pages — static DriveLine site, data baked into the app. */
export const environment = {
  production: true,
  useStaticData: true,
  /** Tenant builds read the dealer and stock from Firestore (see environment.tenant.ts). */
  firestoreTenant: false,
  platformApiUrl: '',
  defaultDealerSlug: 'driveline',
  dvlaLookupUrl: '',
  dvlaApiKey: '',
  web3formsAccessKey: '',
  /** Alerts (price drops, new arrivals, staff enquiry alerts): worker URL and its public signing key. Both are public. */
  pushApiUrl: 'https://driveline-dvla-ves-proxy.snatechltd.workers.dev',
  vapidPublicKey: 'BNS8gCZe7anSfg7EfnErXGuP4faEEE4Ga5g6ydDyszYYndMzVo_G-EGPfxqBPZWnR2FA5sRgwlntkTI8_PXGzCQ',
  /**
   * SNA Hub's project (since the switch-over of 7 Dec 2026): DriveLine's records are in its own
   * database "driveline" there (cars, enquiries, visit counts). Web config is public by design;
   * access is controlled by SNA Hub's rules (snatech-dms/firestore.rules). The site itself is still
   * hosted in DriveLine's project driveline-car-sales; that project's database is kept as it was.
   */
  /** The dealer's newest Facebook posts, read by SNA Tech's feed ('' = none). Shown only when switched on in SNA Hub. */
  // Two addresses of one feed: some web filters block the second, so it is only asked when the first does not answer.
  facebookFeed: 'https://cakeinn-feed.snatechltd.workers.dev/driveline/posts.json https://cakeinn-feed.snatech.co.uk/driveline/posts.json',
  /** SNA Hub's AI chat for visitors ('' = none). SNA Tech switches it on per dealer and address in SNA Hub. */
  siteChatUrl: 'https://europe-west2-snatech-hub.cloudfunctions.net/siteChat',
  firebase: {
    apiKey: 'AIzaSyBju3XcfYX73-Z_fe2x7zu-nLVvEFMsZj0',
    authDomain: 'snatech-hub-72cac.firebaseapp.com',
    projectId: 'snatech-hub',
    storageBucket: 'snatech-hub.firebasestorage.app',
    messagingSenderId: '914494854969',
    appId: '1:914494854969:web:271aee40db7a431513fae8',
    // Where SNA Hub keeps DriveLine's records. The build's car list (scripts/stock-from-hub.mjs)
    // and the open pages (hub-stock.ts) read the same place.
    databaseId: 'driveline',
  } as FirebaseWebConfig | null,
};
