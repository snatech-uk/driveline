import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { VehicleService } from '../../../services/vehicle.service';

/** "Shop by make": a plain link to the page of every make in stock (home page and used cars list). */
@Component({
  selector: 'app-shop-by-make',
  imports: [RouterLink],
  template: `
    @if (makes().length) {
      <section aria-labelledby="shop-by-make-h">
        <h2 id="shop-by-make-h" class="mb-4 text-lg font-bold text-ink">Shop by make</h2>
        <ul class="flex flex-wrap gap-2">
          @for (m of makes(); track m.slug) {
            <li><a [routerLink]="['/used-cars', m.slug]" class="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink hover:border-brand hover:link-brand">{{ m.name }} <span class="text-ink-faint">{{ m.count }}</span></a></li>
          }
        </ul>
      </section>
    }
  `,
})
export class ShopByMakeComponent {
  readonly makes = inject(VehicleService).makesInStock;
}
