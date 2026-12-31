import { Component, computed, inject } from '@angular/core';
import { DealerContextService } from '../../../services/dealer-context.service';
import { SmartLinkComponent } from './smart-link';

/** Banners the dealer switched on in SNA Hub, across the top of every page. */
@Component({
  selector: 'app-dealer-banner',
  imports: [SmartLinkComponent],
  template: `
  @if (previewing()) { <aside class="bar draft" data-dealer-draft><p><b>This is your draft.</b> Visitors do not see it until you publish it in SNA Hub.</p><a class="bar-link" href="/?preview=">See the website as it is</a></aside> }
  @for (b of banners(); track b.id) {
    <aside class="bar" data-dealer-banner [attr.aria-label]="'Notice: ' + b.title">
      <p><b>{{ b.title }}</b>@if (b.text) { <span> {{ b.text }}</span> }</p>
      @if (b.link && b.button) { <app-smart-link [to]="b.link" css="bar-link">{{ b.button }}</app-smart-link> }
    </aside>
  }`,
  styles: `
  /* Above the home page's photos, which reach up behind the header. */
  .bar { position: relative; z-index: 5; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.35rem 1.25rem; padding: 0.7rem clamp(1rem, 4vw, 4rem); background: rgb(var(--g-16161a, 22 22 26)); color: #f6f3ee; font-size: 0.95rem; line-height: 1.4; text-align: center; border-bottom: 1px solid rgb(246 243 238 / 0.14); }
  .draft { background: #7a4b00; }
  .bar a.bar-link { display: inline-flex; align-items: center; min-height: 2.75rem; color: #f6f3ee; font-weight: 600; text-decoration: underline; text-underline-offset: 4px; }
  .bar p { margin: 0; overflow-wrap: anywhere; }
  .bar b { color: rgb(var(--g-d6ba8c, 214 186 140)); font-weight: 600; }
  .bar ::ng-deep .bar-link { display: inline-flex; align-items: center; min-height: 2.75rem; color: #f6f3ee; font-weight: 600; text-decoration: underline; text-underline-offset: 4px; }
  /* The header is a little lower than the space kept for it. */
  @media (min-width: 768px) { .bar:first-child { margin-top: -0.85rem; } }
  @media print { .bar { display: none; } }`,
})
export class DealerBannerComponent {
  private readonly dealer = inject(DealerContextService);
  readonly previewing = this.dealer.previewing;
  readonly banners = computed(() => this.dealer.ownItems().filter((i) => i.kind === 'banner'));
}
