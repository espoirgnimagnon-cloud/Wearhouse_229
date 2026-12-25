import type { CurrencyCode, Order, PaymentMethod, PaymentStatus } from "@/types";

export type PaymentProviderId =
  | "whatsapp_request"
  | "stripe"
  | "wave"
  | "orange_money"
  | "cinetpay";

export type PaymentProviderAvailability = "active" | "planned" | "requires_config";

export interface PaymentCheckoutContext {
  order: Order;
  whatsappNumber: string;
  returnUrl: string;
  cancelUrl: string;
}

export interface PaymentInitResult {
  providerId: PaymentProviderId;
  status: PaymentStatus;
  requiresExternalRedirect: boolean;
  redirectUrl?: string;
  message: string;
  /** Toujours `false` lorsqu'aucune transaction bancaire réelle n'a eu lieu. */
  isRealCharge: false;
}

export interface PaymentProvider {
  id: PaymentProviderId;
  label: string;
  description: string;
  supportedMethods: PaymentMethod[];
  supportedCurrencies: CurrencyCode[];
  availability: PaymentProviderAvailability;
  isConfigured(): boolean;
  /**
   * Initialise une demande de règlement ou une redirection vers un PSP réel.
   * RÈGLE : ne jamais retourner `paid` ni simuler un faux débit.
   */
  initiate(context: PaymentCheckoutContext): Promise<PaymentInitResult>;
}
