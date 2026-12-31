import { Component, computed, effect, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageHeaderComponent } from '../../components/layout/page-header/page-header';
import { SmartLinkComponent } from '../../components/shared/dealer-content/smart-link';
import { DealerContextService } from '../../services/dealer-context.service';
import { SeoService } from '../../services/seo.service';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

/** A page the dealer made in SNA Hub from ready-made blocks: words, a picture, a button, questions. */
@Component({
  selector: 'app-own-page',
  imports: [PageHeaderComponent, RouterLink, SmartLinkComponent],
  template: `
  @if (page(); as p) {
    <app-page-header [crumb]="p.label" [title]="p.title" [lead]="p.lead" />
    <div class="mx-auto flex max-w-4xl flex-col gap-10 px-4 py-14 sm:px-6 lg:px-8" data-own-page>
      @for (b of p.blocks; track $index) {
        @switch (b.kind) {
          @case ('text') { <section>@if (b.title) { <h2 class="mb-3 text-2xl font-bold text-ink [overflow-wrap:anywhere]">{{ b.title }}</h2> }@if (b.text) { <p class="whitespace-pre-line leading-relaxed text-ink-muted [overflow-wrap:anywhere]">{{ b.text }}</p> }</section> }
          @case ('picture') { <figure><img [src]="b.image" [alt]="b.alt" class="w-full rounded-2xl" decoding="async" />@if (b.text) { <figcaption class="mt-2 text-sm text-ink-muted">{{ b.text }}</figcaption> }</figure> }
          @case ('button') { <p><app-smart-link [to]="b.link" css="btn-primary inline-flex">{{ b.button }}</app-smart-link></p> }
          @case ('questions') {
            <section>@if (b.title) { <h2 class="faq-group-title mb-4 text-xl font-bold text-ink">{{ b.title }}</h2> }
              <div class="faq-group divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface-raised shadow-card">
                @for (i of b.items; track $index) {
                  <details class="faq-item group"><summary class="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-ink">{{ i.q }}
                    <svg class="h-5 w-5 shrink-0 text-ink-faint transition-transform group-open:rotate-180" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg></summary>
                    <p class="whitespace-pre-line px-5 pb-5 leading-relaxed text-ink-muted">{{ i.a }}</p></details>
                }
              </div></section>
          }
        }
      }
    </div>
  } @else if (dealer.ownLooked()) {
    <app-page-header crumb="Not found" title="This page is not here" lead="It may have been moved or taken off the website." />
    <div class="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8"><a routerLink="/cars" class="btn-primary inline-flex">See our cars</a></div>
  } @else { <div class="min-h-[70vh]" aria-busy="true"></div> }`,
  styles: [`.faq-item summary::-webkit-details-marker { display: none; }`],
})
export class OwnPageComponent {
  readonly dealer = inject(DealerContextService);
  private readonly seo = inject(SeoService);
  private readonly slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug') ?? '')), { initialValue: '' });
  readonly page = computed(() => this.dealer.ownPages().find((p) => p.slug === this.slug()));

  constructor() {
    effect(() => {
      const p = this.page();
      const name = this.dealer.dealerName();
      if (p) this.seo.setPage(`${p.title} | ${name}`, p.description || p.lead || `${p.title}: ${name}.`, `/page/${p.slug}`, true);
      else if (this.dealer.ownLooked()) this.seo.setPage(`Page not found | ${name}`, `${name}: this page is not here.`, `/page/${this.slug()}`, false);
    });
  }
}
