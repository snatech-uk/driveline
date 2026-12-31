import { OwnPipe } from '../../pipes/own.pipe';
import { Component, DOCUMENT, OnDestroy, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeaderComponent } from '../../components/layout/page-header/page-header';
import { BUILT_FAQS, type Faq } from '../../data/faqs.data';
import { DealerContextService } from '../../services/dealer-context.service';


/**
 * Frequently asked questions. Answers only state what DriveLine already offers on the
 * site (inspection, in-house warranty, FCA finance, reserve without online payment,
 * video viewing, UK delivery on quote, part exchange with collection, opening hours).
 */
@Component({
  selector: 'app-faq',
  imports: [OwnPipe, RouterLink, PageHeaderComponent],
  template: `
    <app-page-header crumb="FAQ" [title]="'Questions buyers ask us' | own: 'faq.questions-buyers-ask-us'" [lead]="&quot;Straight answers about buying, finance, warranty, part exchange and delivery. Can't see yours? Call or WhatsApp us.&quot; | own: 'faq.straight-answers-about-buying-finance'" />

    <div class="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      @for (group of groups(); track group.title) {
        <section class="mb-10" [attr.aria-labelledby]="'faq-' + $index">
          <h2 [id]="'faq-' + $index" class="faq-group-title mb-4 text-xl font-bold text-ink">{{ group.title }}</h2>
          <div class="faq-group divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface-raised shadow-card">
            @for (item of group.items; track item.q) {
              <details class="faq-item group">
                <summary class="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-ink">
                  {{ item.q }}
                  <svg class="h-5 w-5 shrink-0 text-ink-faint transition-transform group-open:rotate-180" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>
                </summary>
                <div class="px-5 pb-5 text-ink-muted leading-relaxed">
                  <p>{{ item.a }}</p>
                  @if (item.link) {
                    <a [routerLink]="item.link.route" class="mt-2 inline-flex font-semibold link-brand hover:underline">{{ item.link.label }} →</a>
                  }
                </div>
              </details>
            }
          </div>
        </section>
      }

      <section class="mb-10" aria-labelledby="faq-hours">
        <h2 id="faq-hours" class="mb-4 text-xl font-bold text-ink">{{ 'When are you open?' | own: 'faq.when-are-you-open' }}</h2>
        <div class="rounded-2xl border border-line bg-surface-raised p-5 shadow-card">
          @if (business(); as b) {
            <dl class="grid grid-cols-1 gap-x-8 gap-y-1.5 sm:grid-cols-2">
              @for (h of b.openingHours; track h.day) {
                <div class="flex justify-between gap-4 text-sm"><dt class="text-ink-muted">{{ h.day }}</dt><dd class="font-semibold tabular-nums text-ink">{{ h.open }} – {{ h.close }}</dd></div>
              }
            </dl>
            @if (b.bankHolidayNote) {
              <p class="mt-3 text-sm text-ink-muted">{{ b.bankHolidayNote }}</p>
            }
            <p class="mt-3 text-sm text-ink-muted">{{ b.address.line1 }}, {{ b.address.line2 }}, {{ b.address.town }} {{ b.address.postcode }}</p>
          }
        </div>
      </section>

      <div class="rounded-2xl bg-stone-900 p-6 text-white sm:flex sm:items-center sm:justify-between sm:gap-6">
        <div>
          <p class="text-lg font-bold">{{ 'Still have a question?' | own: 'faq.still-have-a-question' }}</p>
          <p class="text-sm text-white/75">{{ "We're happy to help by phone, WhatsApp or email." | own: 'faq.were-happy-to-help-by' }}</p>
        </div>
        <div class="mt-4 flex flex-wrap gap-2 sm:mt-0">
          <a [href]="dealerSite.whatsAppUrl()" target="_blank" rel="noopener" class="inline-flex h-11 items-center rounded-xl bg-emerald-700 px-4 text-sm font-semibold hover:bg-emerald-800">{{ 'WhatsApp us' | own: 'faq.whatsapp-us' }}</a>
          <a [href]="dealerSite.telHref()" class="inline-flex h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold text-stone-900 hover:bg-stone-100">{{ dealerSite.phone() }}</a>
        </div>
      </div>
    </div>
  `,
  styles: [`.faq-item summary::-webkit-details-marker { display: none; }`],
})
export class FaqComponent implements OnDestroy {
  /** Phone and WhatsApp details of the dealer this website belongs to. */
  protected readonly dealerSite = inject(DealerContextService);
  private readonly document = inject(DOCUMENT);
  readonly business = inject(DealerContextService).businessInfo;

  /** The dealer's own questions from SNA Hub, else these. */
  readonly groups = computed<{ title: string; items: Faq[] }[]>(() => this.dealerSite.ownFaqs() ?? BUILT_FAQS);


  private schema: HTMLScriptElement | null = null;

  constructor() { effect(() => this.writeSchema()); }

  private writeSchema(): void {
    // FAQ rich results for Google
    const data = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: this.groups().flatMap((g) => g.items).map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } })),
    };
    this.schema = this.document.createElement('script');
    this.schema.type = 'application/ld+json';
    this.schema.id = 'faq-schema';
    this.schema.text = JSON.stringify(data);
    this.document.getElementById('faq-schema')?.remove();
    this.document.head.appendChild(this.schema);
  }

  ngOnDestroy(): void {
    this.schema?.remove();
  }
}
