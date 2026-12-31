import { Routes } from '@angular/router';
import { environment } from '../environments/environment';

/**
 * Firebase builds: /hub is the dealer's admin panel. Enquiries (with sign-in) is the
 * first screen; Stock, Website, Dealers and Help sit beside it.
 */
const firebaseHub: Routes[number] = {
  path: 'hub',
  children: [
    {
      path: '',
      pathMatch: 'full',
      loadComponent: () =>
        import('./pages/hub/hub-leads/hub-leads').then((m) => m.HubLeadsComponent),
      data: { seo: { title: 'Hub | DriveLine', description: 'DriveLine staff area.' } },
    },
    {
      path: '',
      loadComponent: () =>
        import('./pages/hub/hub-frame/hub-frame').then((m) => m.HubFrameComponent),
      children: [
        {
          path: 'stock',
          loadComponent: () =>
            import('./pages/hub/hub-stock/hub-stock').then((m) => m.HubStockComponent),
        },
        {
          path: 'site',
          loadComponent: () =>
            import('./pages/hub/hub-site/hub-site').then((m) => m.HubSiteComponent),
        },
        {
          path: 'dealers',
          loadComponent: () =>
            import('./pages/hub/hub-dealers/hub-dealers').then((m) => m.HubDealersComponent),
        },
        {
          path: 'help',
          loadComponent: () =>
            import('./pages/hub/hub-help/hub-help').then((m) => m.HubHelpComponent),
        },
      ],
    },
    { path: '**', redirectTo: '' },
  ],
};

export const routes: Routes = [
  // Builds without Firebase (the old platform mode) have no Hub.
  ...(environment.firebase ? [firebaseHub] : [{ path: 'hub', children: [{ path: '**', redirectTo: '/' }] }]),
  {
    path: '',
    loadComponent: () =>
      import('./pages/home/home').then((m) => m.HomeComponent),
    data: {
      seo: {
        titleKey: 'home',
        descriptionKey: 'home',
      },
    },
  },
  {
    path: 'cars',
    loadComponent: () =>
      import('./pages/vehicles/vehicles').then((m) => m.VehiclesComponent),
    data: {
      category: 'car',
      seo: { titleKey: 'cars', descriptionKey: 'cars' },
    },
  },
  {
    // Page 2 onwards (page 1 is /cars/): real, prerendered pages, so every car is reachable by links
    path: 'cars/page/:page',
    loadComponent: () =>
      import('./pages/vehicles/vehicles').then((m) => m.VehiclesComponent),
    data: { category: 'car', seo: { managed: true } },
  },
  {
    path: 'vans',
    loadComponent: () =>
      import('./pages/vehicles/vehicles').then((m) => m.VehiclesComponent),
    data: {
      category: 'van',
      seo: { titleKey: 'vans', descriptionKey: 'vans' },
    },
  },
  {
    // Page 2 onwards (page 1 is /vans/): real, prerendered pages, so every van is reachable by links
    path: 'vans/page/:page',
    loadComponent: () =>
      import('./pages/vehicles/vehicles').then((m) => m.VehiclesComponent),
    data: { category: 'van', seo: { managed: true } },
  },
  {
    path: 'vehicle/:id',
    loadComponent: () =>
      import('./pages/vehicle-detail/vehicle-detail').then(
        (m) => m.VehicleDetailComponent,
      ),
    data: {
      seo: { titleKey: 'vehicle', descriptionKey: 'vehicle', managed: true },
    },
  },
  {
    path: 'finance',
    loadComponent: () =>
      import('./pages/finance/finance').then((m) => m.FinanceComponent),
    data: {
      seo: { titleKey: 'finance', descriptionKey: 'finance' },
    },
  },
  {
    path: 'warranty',
    loadComponent: () =>
      import('./pages/warranty/warranty').then((m) => m.WarrantyComponent),
    data: {
      seo: { titleKey: 'warranty', descriptionKey: 'warranty' },
    },
  },
  {
    path: 'sell-your-car',
    loadComponent: () =>
      import('./pages/sell-your-car/sell-your-car').then(
        (m) => m.SellYourCarComponent,
      ),
    data: {
      seo: { titleKey: 'sell', descriptionKey: 'sell' },
    },
  },
  {
    path: 'reviews',
    loadComponent: () =>
      import('./pages/reviews/reviews').then((m) => m.ReviewsComponent),
    data: {
      seo: { titleKey: 'reviews', descriptionKey: 'reviews' },
    },
  },
  {
    path: 'contact',
    loadComponent: () =>
      import('./pages/contact/contact').then((m) => m.ContactComponent),
    data: {
      seo: { titleKey: 'contact', descriptionKey: 'contact' },
    },
  },
  {
    path: 'saved',
    loadComponent: () => import('./pages/saved/saved').then((m) => m.SavedComponent),
    data: {
      seo: {
        title: 'Saved vehicles | DriveLine',
        description: 'The vehicles you have saved at DriveLine Car Sales, Peterborough.',
        robots: 'noindex,follow',
      },
    },
  },
  {
    path: 'compare',
    loadComponent: () => import('./pages/compare/compare').then((m) => m.CompareComponent),
    data: {
      seo: {
        title: 'Compare vehicles | DriveLine',
        description: 'Compare used cars and vans from DriveLine side by side: price, mileage, economy, tax and more.',
        robots: 'noindex,follow',
      },
    },
  },
  {
    path: 'faq',
    loadComponent: () => import('./pages/info/faq').then((m) => m.FaqComponent),
    data: {
      seo: {
        title: 'FAQ: buying, finance, warranty and delivery | DriveLine',
        description: 'Answers to common questions about buying a used car or van from DriveLine in Peterborough: reserving, test drives, finance, warranty, part exchange and delivery.',
      },
    },
  },
  {
    path: 'mot-check',
    loadComponent: () => import('./pages/vehicle-check/vehicle-check').then((m) => m.VehicleCheckComponent),
    data: {
      seo: {
        title: 'Free MOT history check and DVLA vehicle details | DriveLine',
        description: 'Check any UK vehicle free: full MOT history with advisories and mileage record from the DVSA, plus tax, MOT status and official DVLA details. Instant, no sign-up.',
        // One result page per number plate is no use in Google; the plain page stays listed
        robotsWhenParam: { param: 'reg', robots: 'noindex,follow' },
      },
    },
  },
  {
    path: 'delivery',
    loadComponent: () => import('./pages/info/delivery').then((m) => m.DeliveryComponent),
    data: {
      seo: {
        title: 'UK delivery and video viewings | DriveLine',
        description: 'Buy a used car from DriveLine without visiting: video viewing on WhatsApp or FaceTime, reserve with no online payment, and delivery across the UK.',
      },
    },
  },
  {
    path: 'part-exchange',
    loadComponent: () => import('./pages/info/part-exchange').then((m) => m.PartExchangeInfoComponent),
    data: {
      seo: {
        title: 'How part exchange works | DriveLine',
        description: 'Part exchange your car at DriveLine, Peterborough: a fair valuation, put it against your next car, and we can collect it from you.',
      },
    },
  },
  {
    // A page the dealer made in SNA Hub (Website page)
    path: 'page/:slug',
    loadComponent: () => import('./pages/info/own-page').then((m) => m.OwnPageComponent),
    data: { seo: { managed: true } },
  },
  {
    path: 'used-cars/:make',
    loadComponent: () => import('./pages/makes/make-page').then((m) => m.MakePageComponent),
    data: { seo: { managed: true } },
  },
  {
    path: 'legal/:page',
    loadComponent: () =>
      import('./pages/legal/legal').then((m) => m.LegalComponent),
    data: {
      seo: { titleKey: 'legal', descriptionKey: 'legal' },
    },
  },
  {
    path: '**',
    redirectTo: '',
  },
];
