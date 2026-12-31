import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DealerContextService, telHref } from '../../../services/dealer-context.service';
import { VehicleService } from '../../../services/vehicle.service';
import { InstallAppComponent } from '../../shared/install-app/install-app';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, InstallAppComponent],
  templateUrl: './footer.html',
  styleUrl: './footer.css',
})
export class FooterComponent {
  protected readonly dealerSite = inject(DealerContextService);
  private readonly dealerContext = inject(DealerContextService);
  /** A link to every make's page, from every page of the site. */
  readonly makes = inject(VehicleService).makesInStock;

  business = computed(() => this.dealerContext.businessInfo());
  /** Phone link that dials from any phone (tel:+44…, no spaces). */
  protected readonly tel = telHref;
  salesMailtoHref = computed(
    () => `mailto:${this.dealerContext.salesEmail()}`,
  );
  dealerName = computed(() => this.dealerContext.dealerName());
  currentYear = new Date().getFullYear();

  private readonly allLinks = [
    { label: 'Used Cars', route: '/cars' },
    { label: 'Used Vans', route: '/vans' },
    { label: 'Finance Options', route: '/finance' },
    { label: 'Warranty', route: '/warranty' },
    { label: 'Sell Your Car', route: '/sell-your-car' },
    { label: 'Free MOT & DVLA Check', route: '/mot-check' },
    { label: 'Customer Reviews', route: '/reviews' },
    { label: 'Part Exchange', route: '/part-exchange' },
    { label: 'Delivery & Collection', route: '/delivery' },
    { label: 'FAQ', route: '/faq' },
  ];
  readonly quickLinks = computed(() => this.allLinks.filter((l) => !this.dealerSite.hiddenPages().has(l.route)).map((l) => ({ ...l, label: this.dealerSite.ownText('footer.' + l.route.slice(1), l.label) })).concat(this.dealerSite.ownPages().filter((p) => p.place === 'footer').map((p) => ({ label: p.label, route: '/page/' + p.slug }))));

  legalLinks = [
    { label: 'Cookie Policy', route: '/legal/cookie-policy' },
    { label: 'Disclaimer', route: '/legal/disclaimer' },
    { label: 'Privacy Policy', route: '/legal/privacy-policy' },
    { label: 'Sitemap', route: '/legal/sitemap' },
  ];
}
