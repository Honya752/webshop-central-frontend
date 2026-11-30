import { IsoDateString } from './api-response';
import { IntegrationType } from './enums';
import { Order } from './order';
import { ProductWithChannelMapping } from './product';

export type Store = {
    id: string;
    name: string;
    slug: string;
    region: string;
    baseUrl: string;
    integrationType: IntegrationType;
    /** Currency the prices are sent to the webshop in. */
    currency: string;
};

export type StoreDetail = Store & {
    products: ProductWithChannelMapping[];
    orders: Order[];
};

export type StoreSummary = {
    id: string;
    name: string;
    baseUrl: string;
};

export type CreateStore = {
    name: string;
    slug: string;
    region: string;
    baseUrl: string;
    integrationType: IntegrationType;
    /** Must match the currency set in the webshop. Defaults to HUF. */
    currency?: string;
};

/** The slug cannot be changed after creation. */
export type UpdateStore = {
    name?: string;
    region?: string;
    baseUrl?: string;
    integrationType?: IntegrationType;
    currency?: string;
};
