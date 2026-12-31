import { NgClass } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { DealerContextService } from '../../../services/dealer-context.service';
import { FINANCE_PARTNERS } from '../../../data/finance-partners.data';

@Component({
  selector: 'app-trusted-partners',
  imports: [NgClass],
  templateUrl: './trusted-partners.html',
  styleUrl: './trusted-partners.css',
})
export class TrustedPartnersComponent {
  /** `dark` = footer on gray-900; `light` = contact page band */
  variant = input<'dark' | 'light'>('dark');
  private readonly own = inject(DealerContextService).ownPartners;
  /** The dealer's own list from SNA Hub, else the one the site was built with. */
  readonly partners = computed(() => this.own() ?? FINANCE_PARTNERS);
}
