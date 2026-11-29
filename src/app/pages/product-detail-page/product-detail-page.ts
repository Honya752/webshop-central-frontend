import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { Card } from 'primeng/card';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TabsModule } from 'primeng/tabs';
import { BadgeModule } from 'primeng/badge';
import { ExternalLink } from '../../components/external-link/external-link';
import { BarcodeComponent } from '../../components/barcode/barcode';
import { ProductsService } from '../../services/product.service';
import { StoresService } from '../../services/stores.service';
import { ProductChannelMapping, ProductDetail } from '../../types/product';
import { StoreSummary } from '../../types/store';
import { getApiErrorMessage } from '../../utils/api-error';
import { MoneyPipe } from '../../pipes/money.pipe';

type ProductTab = 'localizations' | 'stores' | 'stocks' | 'orders';

@Component({
  selector: 'app-product-detail-page',
  imports: [
    ExternalLink,
    MoneyPipe,
    DatePipe,
    DecimalPipe,
    Card,
    ReactiveFormsModule,
    SelectModule,
    ButtonModule,
    TableModule,
    RouterLink,
    TagModule,
    TabsModule,
    BadgeModule,
    BarcodeComponent,
  ],
  templateUrl: './product-detail-page.html',
  styleUrl: './product-detail-page.sass',
})
export class ProductDetailPage implements OnInit {

  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly productService = inject(ProductsService);
  private readonly storesService = inject(StoresService);
  private readonly messageService = inject(MessageService);

  id: string | null = null;
  readonly isLoading = signal(false);
  readonly product = signal<ProductDetail | null>(null);
  readonly stores = signal<StoreSummary[]>([]);
  readonly activeTab = signal<ProductTab>('localizations');
  /** Store the product is being uploaded to ('new': from the select). */
  readonly syncingStoreId = signal<string | null>(null);

  /** The product has no name of its own, only localized ones: show the first localization. */
  readonly productName = computed(() => this.product()?.localizations?.[0]?.name ?? this.product()?.sku ?? '');

  /** Sum of the stock of every wholesaler. */
  readonly totalStock = computed(() =>
    (this.product()?.stocks ?? []).reduce((sum, stock) => sum + stock.stock, 0)
  );

  /** Stores the product is not uploaded to yet. */
  readonly availableStoreOptions = computed(() => {
    const mapped = new Set((this.product()?.mappings ?? []).map(mapping => mapping.storeId));
    return this.stores()
      .filter(store => !mapped.has(store.id))
      .map(store => ({ label: store.name, value: store.id }));
  });

  webshopForm = this.fb.nonNullable.group({
    storeId: this.fb.nonNullable.control('', [Validators.required])
  });

  ngOnInit(): void {
    this.id = this.route.snapshot.paramMap.get('id');

    if (!this.id)
      throw new Error('Missing Id');

    this.loadProduct(this.id);
    this.loadStoreSummaries();
  }

  loadProduct(id: string) {
    this.isLoading.set(true);

    this.productService.getAllProductData(id).subscribe({
      next: (payload) => {
        this.product.set(payload);
        this.isLoading.set(false);
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: getApiErrorMessage(error, 'Failed to load the product'),
        });
        this.isLoading.set(false);
      }
    });
  }

  loadStoreSummaries() {
    this.storesService.getStoreSummaries().subscribe({
      next: (payload) => this.stores.set(payload),
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: getApiErrorMessage(error, 'Failed to load the stores'),
        });
      }
    });
  }

  addToWebshop() {
    const storeId = this.webshopForm.controls.storeId.getRawValue();
    if (!storeId) return;

    this.syncWithStore(storeId, 'new');
  }

  /** Uploads the current product data to the store (creates it there if it is not uploaded yet). */
  syncWithStore(storeId: string, loadingKey: string = storeId) {
    if (!this.id) return;

    this.syncingStoreId.set(loadingKey);

    this.storesService.syncProductToStore(storeId, this.id).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Product synced',
          detail: 'The product was uploaded to the store',
        });
        this.syncingStoreId.set(null);
        this.webshopForm.reset();
        if (this.id) this.loadProduct(this.id);
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: getApiErrorMessage(error, 'Failed to upload the product to the store'),
        });
        this.syncingStoreId.set(null);
      }
    });
  }

  isInSync(mapping: ProductChannelMapping): boolean {
    const updatedAt = this.product()?.updatedAt;
    const syncedAt = mapping.lastSyncedAt;

    if (!updatedAt || !syncedAt) return false;
    return new Date(syncedAt).getTime() >= new Date(updatedAt).getTime();
  }
}
