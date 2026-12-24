import { DealerContextService } from '../../services/dealer-context.service';
import { FindMeACarComponent } from '../../components/shared/find-me-a-car/find-me-a-car';
import { PhotoPendingComponent } from '../../components/shared/photo-pending/photo-pending';
import { FINANCE_DISCLAIMER_SHORT } from '../../utils/finance-display';
import { Component, DestroyRef, inject, signal, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { VehicleService } from '../../services/vehicle.service';
import { Vehicle, SearchFilters } from '../../models/vehicle.model';
import { monthlyPaymentForVehicle } from '../../utils/finance-display';
import { VehicleCardComponent } from '../../components/vehicles/vehicle-card/vehicle-card';
import { SearchWidgetComponent } from '../../components/search/search-widget/search-widget';
import { AlertButtonComponent } from '../../components/shared/alert-button/alert-button';
import type { SavedSearch } from '../../services/alerts.service';
import { SeoService } from '../../services/seo.service';
import { ShopByMakeComponent } from '../../components/shared/shop-by-make/shop-by-make';
import { LISTING_PAGE_SIZE } from '../../utils/listing-pages';
import { carPhotoAlt } from '../../utils/stock-image';

@Component({
  selector: 'app-vehicles',
  imports: [FormsModule, CommonModule, RouterLink, VehicleCardComponent, SearchWidgetComponent, FindMeACarComponent, PhotoPendingComponent, AlertButtonComponent, ShopByMakeComponent],
  templateUrl: './vehicles.html',
  styleUrl: './vehicles.css',
})
export class VehiclesComponent implements OnInit {
  readonly photoAlt = carPhotoAlt;
  /** Phone and WhatsApp details of the dealer this website belongs to. */
  protected readonly dealerSite = inject(DealerContextService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private seo = inject(SeoService);
  private title = inject(Title);
  private meta = inject(Meta);
  vehicleService = inject(VehicleService);
  readonly financeNote = FINANCE_DISCLAIMER_SHORT;

  category: 'car' | 'van' = 'car';
  viewMode = signal<'grid' | 'list'>('grid');
  currentPage = signal(1);
  itemsPerPage = LISTING_PAGE_SIZE;

  sortOptions = [
    { label: 'Newest First', value: 'dateAdded-desc' },
    { label: 'Price: Low to High', value: 'price-asc' },
    { label: 'Price: High to Low', value: 'price-desc' },
    { label: 'Lowest Mileage', value: 'mileage-asc' },
    { label: 'Newest Year', value: 'year-desc' },
  ];

  /** The order chosen on an earlier page of the list still applies on the next one. */
  selectedSort = this.vehicleService.currentSort();

  ngOnInit() {
    const routeCategory = this.route.snapshot.data['category'];
    if (routeCategory) {
      this.category = routeCategory;
    }
    const params = this.route.snapshot.queryParamMap;
    const filters: SearchFilters = {
      category: this.category,
      make: params.get('make') || undefined,
      model: params.get('model') || undefined,
      transmission: params.get('transmission') || undefined,
      fuelType: params.get('fuelType') || undefined,
      doors: this.toNumber(params.get('doors')),
      minEngineSize: this.toNumber(params.get('minEngineSize')),
      maxEngineSize: this.toNumber(params.get('maxEngineSize')),
      minPrice: this.toNumber(params.get('minPrice')),
      maxPrice: this.toNumber(params.get('maxPrice')),
      maxMonthly: this.toNumber(params.get('maxMonthly')),
      minYear: this.toNumber(params.get('minYear')),
      maxYear: this.toNumber(params.get('maxYear')),
      maxMileage: this.toNumber(params.get('maxMileage')),
      bodyType: params.get('bodyType') || undefined,
    };
    this.vehicleService.setFilters(filters);
    // Moving from page 2 to page 3 keeps this component and only changes the number
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => this.openPage(p.get('page')));
  }

  /** /cars/page/N/: shows page N, with its own title and canonical. A page that does not exist opens the list. */
  private openPage(param: string | null): void {
    if (param === null) return;
    const page = Number(param);
    if (!Number.isInteger(page) || page < 2 || page > this.totalPages) {
      void this.router.navigate([this.listPath], { queryParamsHandling: 'preserve', replaceUrl: true });
      return;
    }
    this.currentPage.set(page);
    const kind = this.category === 'van' ? 'vans' : 'cars';
    const name = this.dealerSite.isTenant ? this.dealerSite.dealerName() : 'DriveLine Car Sales';
    const title = `Used ${kind} for sale, page ${page} | ${name}`;
    const description = `Page ${page} of ${this.totalPages} of the used ${kind} for sale at ${name}, ${this.dealerSite.locationLabel()}. Finance, part exchange and warranty available.`;
    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ name: 'twitter:title', content: title });
    this.meta.updateTag({ name: 'twitter:description', content: description });
    this.seo.setCanonical(this.pageLink(page));
    this.seo.setRobots(null);
  }

  get listPath(): string {
    return this.category === 'van' ? '/vans' : '/cars';
  }

  /** The address of a page of this list (page 1 is the list itself). */
  pageLink(page: number): string {
    return page > 1 ? `${this.listPath}/page/${page}` : this.listPath;
  }

  /** Links between pages of a filtered list are for visitors only, not for search engines to follow. */
  get filtered(): boolean {
    return this.route.snapshot.queryParamMap.keys.length > 0;
  }

  private toNumber(v: string | null): number | undefined {
    if (v == null || v === '') return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  }

  get pageTitle(): string {
    return this.category === 'van' ? 'Used Vans for Sale' : 'Used Cars for Sale';
  }

  get pageSubtitle(): string {
    return this.category === 'van'
      ? 'Quality commercial vehicles, ready for work'
      : 'Quality used cars, all inspected and warranted';
  }

  get allVehicles() {
    return this.vehicleService.filteredVehicles();
  }

  private alertSearchKey = '';
  private alertSearchValue: SavedSearch = {};

  /** The parts of the current search a new-arrival alert can follow (same object until the search changes). */
  get alertSearch(): SavedSearch {
    const f = this.vehicleService.getCurrentFilters();
    const next: SavedSearch = {
      category: this.category,
      make: f.make || undefined,
      bodyType: f.bodyType || undefined,
      fuelType: f.fuelType || undefined,
      transmission: f.transmission || undefined,
      maxPrice: f.maxPrice,
      maxMonthly: f.maxMonthly,
    };
    const key = JSON.stringify(next);
    if (key !== this.alertSearchKey) {
      this.alertSearchKey = key;
      this.alertSearchValue = next;
    }
    return this.alertSearchValue;
  }

  /** Monthly budget in force, shown next to the result count. */
  get monthlyBudget(): number | undefined {
    return this.vehicleService.getCurrentFilters().maxMonthly;
  }

  get totalCount(): number {
    return this.allVehicles.length;
  }

  get totalPages(): number {
    return Math.ceil(this.totalCount / this.itemsPerPage);
  }

  get paginatedVehicles() {
    // Cars sold since the page was built can leave fewer pages: show the last one, never an empty page
    const page = Math.max(1, Math.min(this.currentPage(), this.totalPages));
    const start = (page - 1) * this.itemsPerPage;
    return this.allVehicles.slice(start, start + this.itemsPerPage);
  }

  get pages(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  onSortChange() {
    this.vehicleService.setSortBy(this.selectedSort);
    // A new order starts from its first page
    if (this.currentPage() > 1) void this.router.navigate([this.listPath], { queryParamsHandling: 'preserve' });
  }

  setViewMode(mode: 'grid' | 'list') {
    this.viewMode.set(mode);
  }

  formatPriceGBP(value: number): string {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  }

  monthlyFinanceQuote(v: Vehicle): number | undefined {
    return monthlyPaymentForVehicle(v);
  }
}
