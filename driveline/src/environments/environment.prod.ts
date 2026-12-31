import type { FirebaseWebConfig } from './firebase-config';
export const environment = {
  production: true,
  useStaticData: false,
  /** Tenant builds read the dealer and stock from Firestore (see environment.tenant.ts). */
  firestoreTenant: false,
  platformApiUrl: '/api',
  defaultDealerSlug: 'driveline',
  dvlaLookupUrl: '/api/dvla-vehicle',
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
