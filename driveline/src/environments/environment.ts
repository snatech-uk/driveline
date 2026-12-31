import type { FirebaseWebConfig } from './firebase-config';
/**
 * Development / local defaults (`ng serve`).
 */
export const environment = {
  production: false,
  useStaticData: false,
  /** Tenant builds read the dealer and stock from Firestore (see environment.tenant.ts). */
  firestoreTenant: false,
  /** Proxied to platform API (see proxy.conf.cjs) */
  platformApiUrl: '/api',
  /** Default tenant when host is localhost */
  defaultDealerSlug: 'demo',
  /** Server-side DVLA proxy path (SSR / dev proxy) */
  dvlaLookupUrl: '/api/dvla-vehicle',
  /** Keys are server-only in production; empty in browser builds when using platform API */
  dvlaApiKey: '',
  web3formsAccessKey: '',
  /** Alerts are only switched on for the static DriveLine site. */
  pushApiUrl: '',
  vapidPublicKey: '',
  /** Platform builds store enquiries through the platform API instead. */
  /** The dealer's newest Facebook posts, read by SNA Tech's feed ('' = none). Shown only when switched on in SNA Hub. */
  facebookFeed: '',
  /** SNA Hub's AI chat for visitors ('' = none). SNA Tech switches it on per dealer and address in SNA Hub. */
  siteChatUrl: '',
  firebase: null as FirebaseWebConfig | null,
};
