import { Component, computed, inject } from '@angular/core';
import { DealerContextService } from '../../../services/dealer-context.service';
import { SmartLinkComponent } from './smart-link';

/** On the home page: the dealer's own sections and events (SNA Hub, Website) and their newest Facebook posts. */
@Component({
  selector: 'app-dealer-news',
  imports: [SmartLinkComponent],
  templateUrl: './dealer-news.html',
  styleUrl: './dealer-news.css',
})
export class DealerNewsComponent {
  private readonly dealer = inject(DealerContextService);
  readonly sections = computed(() => this.dealer.ownItems().filter((i) => i.kind === 'section'));
  readonly events = computed(() => this.dealer.ownItems().filter((i) => i.kind === 'event').sort((a, b) => a.day.localeCompare(b.day)));
  readonly posts = this.dealer.facebookPosts;
  readonly page = computed(() => this.dealer.businessInfo()?.social?.facebook ?? '');
  day(d: string, how: 'long' | 'short' = 'long'): string {
    return new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', how === 'long' ? { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' } : { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
}
