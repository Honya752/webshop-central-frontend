import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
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
import { AuthService } from '../../services/auth.service';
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
    ConfirmDialogModule,
  ],
  providers: [ConfirmationService],
  templateUrl: './product-detail-page.html',
  styleUrl: './product-detail-page.sass',
})
export class ProductDetailPage implements OnInit {

  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly productService = inject(ProductsService);
  private readonly storesService = inject(StoresService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly router = inject(Router);
  readonly authService = inject(AuthService);

  id: string | null = null;
  readonly isLoading = signal(false);
  readonly isDeleting = signal(false);
  readonly product = signal<ProductDetail | null>(null);
  readonly stores = signal<StoreSummary[]>([]);
  readonly activeTab = signal<ProductTab>('localizations');
  /** Store the product is being uploaded to ('new': from the select). */
  readonly syncingStoreId = signal<string | null>(null);

  /** The product has no name of its own, only localized ones: show the first localization. */
  readonly productName = computed(() => this.product()?.localizations?.[0]?.name ?? this.product()?.sku ?? '');

  // cheapest wholesaler that has stock: orders are taken from it and the webshops get its stock
  readonly cheapestStock = computed(() =>
    [...(this.product()?.stocks ?? [])].filter(s => s.stock > 0).sort((a, b) => a.price - b.price)[0] ?? null
  );
  readonly availableStock = computed(() => this.cheapestStock()?.stock ?? 0);

  // Stores the product is not uploaded to yet, among the ones the user may upload to:
  // every store for a SYSADMIN, otherwise their own store if they are its moderator or admin
  readonly availableStoreOptions = computed(() => {
    const mapped = new Set((this.product()?.mappings ?? []).map(mapping => mapping.storeId));
    const own = this.authService.membership()?.store;
    const stores = this.authService.isSysadmin()
      ? this.stores()
      : own && this.authService.hasStoreRole(own.id, 'MODERATOR') ? [{ id: own.id, name: own.name }] : [];
    return stores
      .filter(store => !mapped.has(store.id))
      .map(store => ({ label: store.name, value: store.id }));
  });
  readonly canUpload = computed(() =>
    this.authService.isSysadmin() || this.authService.hasStoreRole(this.authService.ownStoreId(), 'MODERATOR')
  );

  // the store, order and sync actions follow the store roles of the backend
  canOpenStore(storeId: string): boolean {
    return this.authService.hasStoreRole(storeId, 'VIEWER');
  }
  canSyncStore(storeId: string): boolean {
    return this.authService.hasStoreRole(storeId, 'MODERATOR');
  }

  webshopForm = this.fb.nonNullable.group({
    storeId: this.fb.nonNullable.control('', [Validators.required])
  });

  // same confirmation as on the product list; back to the list after deleting
  confirmDelete(event: Event): void {
    const product = this.product();
    if (!product) return;

    this.confirmationService.confirm({
      target: event.target as EventTarget,
      message: `Are you sure you want to delete ${this.productName()}? Its images, localizations, wholesaler stocks and store mappings are deleted too`,
      header: 'Delete product',
      icon: 'pi pi-exclamation-triangle',
      rejectButtonProps: { label: 'Cancel', severity: 'secondary', outlined: true },
      acceptButtonProps: { label: 'Delete', severity: 'danger' },
      accept: () => {
        this.isDeleting.set(true);
        this.productService.deleteProduct(product.id).subscribe({
          next: () => {
            this.isDeleting.set(false);
            this.messageService.add({ severity: 'success', summary: 'Deleted', detail: 'Product deleted successfully' });
            this.router.navigate(['/products']);
          },
          error: (error) => {
            this.isDeleting.set(false);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: getApiErrorMessage(error, 'Failed to delete product!'),
            });
          },
        });
      },
    });
  }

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

  // the list of every store is SYSADMIN only; the others can only upload to their own store
  loadStoreSummaries() {
    if (!this.authService.isSysadmin()) return;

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
