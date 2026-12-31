import { Pipe, PipeTransform, inject } from '@angular/core';
import { DealerContextService } from '../services/dealer-context.service';
import { VehicleService } from '../services/vehicle.service';

/**
 * The words of a page: what the dealer wrote for this place in SNA Hub, otherwise the words given here.
 * `{{ 'Customer Reviews' | own: 'reviews.customer-reviews' }}`. Keys never change once live: the dealer's
 * words are kept under them. {name}, {phone}, {cars}, {vans} and {stock} are filled in.
 */
@Pipe({ name: 'own', pure: false })
export class OwnPipe implements PipeTransform {
  private readonly dealer = inject(DealerContextService);
  private readonly counts = inject(VehicleService).inventoryCategoryCounts;

  transform(built: string, key: string): string {
    return this.dealer.ownText(key, built).replace(/\{(name|phone|cars|vans|stock)\}/g, (_, w: string) => {
      const c = this.counts();
      return w === 'name' ? this.dealer.dealerName() : w === 'phone' ? this.dealer.phone() : String(w === 'cars' ? c.car : w === 'vans' ? c.van : c.car + c.van);
    });
  }
}
