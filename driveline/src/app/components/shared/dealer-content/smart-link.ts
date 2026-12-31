import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** A link the dealer typed: a page of this website opens in place, any other website in a new tab. */
@Component({
  selector: 'app-smart-link',
  imports: [NgTemplateOutlet, RouterLink],
  template: `
  <ng-template #words><ng-content /></ng-template>
  @if (own()) { <a [routerLink]="path()" [queryParams]="query()" [fragment]="hash()" [class]="css()"><ng-container [ngTemplateOutlet]="words" /></a> }
  @else if (to().startsWith('https:')) { <a [href]="to()" target="_blank" rel="noopener" [class]="css()"><ng-container [ngTemplateOutlet]="words" /></a> }
  @else { <a [href]="to()" [class]="css()"><ng-container [ngTemplateOutlet]="words" /></a> }`,
})
export class SmartLinkComponent {
  readonly to = input.required<string>();
  readonly css = input('');
  readonly own = computed(() => this.to().startsWith('/'));
  private readonly url = computed(() => new URL(this.to(), 'https://x.invalid'));
  readonly path = computed(() => this.url().pathname);
  readonly query = computed(() => Object.fromEntries(this.url().searchParams));
  readonly hash = computed(() => this.url().hash.slice(1) || undefined);
}
