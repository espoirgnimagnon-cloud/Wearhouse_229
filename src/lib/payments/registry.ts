import { buildWhatsAppCartUrl } from "@/lib/whatsapp";
import type {
  PaymentCheckoutContext,
  PaymentInitResult,
  PaymentProvider,
  PaymentProviderId,
} from "@/lib/payments/types";

/**
 * Adapter actif par défaut : demande de commande / règlement coordonnée via WhatsApp.
 * Aucun débit automatique n'est effectué et la commande reste en statut `pending`.
 */
const whatsappRequestProvider: PaymentProvider = {
  id: "whatsapp_request",
  label: "Demande via WhatsApp",
  description:
    "Votre commande est enregistrée en attente, puis confirmée personnellement avec l'équipe WEARHOUSE_229 sur WhatsApp.",
  supportedMethods: ["whatsapp", "cash_on_delivery", "bank_transfer"],
  supportedCurrencies: ["EUR", "XOF"],
  availability: "active",
  isConfigured: () => true,
  async initiate(context: PaymentCheckoutContext): Promise<PaymentInitResult> {
    const whatsappUrl = buildWhatsAppCartUrl({
      whatsappNumber: context.whatsappNumber,
      orderReference: context.order.reference,
      customerName: context.order.customerName,
      customerCity: context.order.city,
      notes: context.order.notes,
      currency: context.order.currency,
      items: context.order.items.map((item) => ({
        name: item.productName,
        sku: item.sku,
        price: item.unitPrice,
        currency: context.order.currency,
        quantity: item.quantity,
        sizeCode: item.sizeCode,
        colorName: item.colorName,
      })),
    });

    return {
      providerId: "whatsapp_request",
      status: "unpaid",
      requiresExternalRedirect: false,
      redirectUrl: whatsappUrl,
      message:
        "Votre demande a bien été enregistrée en attente de validation. Finalisez l'échange avec un conseiller WEARHOUSE_229 via WhatsApp.",
      isRealCharge: false,
    };
  },
};

function createNotImplementedProvider(config: {
  id: Exclude<PaymentProviderId, "whatsapp_request">;
  label: string;
  description: string;
  supportedMethods: PaymentProvider["supportedMethods"];
  supportedCurrencies: PaymentProvider["supportedCurrencies"];
  envVars: string[];
}): PaymentProvider {
  const hasEnv = () => config.envVars.every((key) => Boolean(process.env[key]?.trim()));

  return {
    id: config.id,
    label: config.label,
    description: config.description,
    supportedMethods: config.supportedMethods,
    supportedCurrencies: config.supportedCurrencies,
    availability: "planned",
    isConfigured: hasEnv,
    async initiate(): Promise<PaymentInitResult> {
      return {
        providerId: config.id,
        status: "unpaid",
        requiresExternalRedirect: false,
        message: `${config.label} n'est pas encore activé sur cette boutique. Aucun paiement n'a été débité. Utilisez la demande via WhatsApp.`,
        isRealCharge: false,
      };
    },
  };
}

/**
 * Slots documentés prêts à brancher sur les SDK officiels serveur (sans aucune fausse transaction).
 */
export const PAYMENT_PROVIDERS: Record<PaymentProviderId, PaymentProvider> = {
  whatsapp_request: whatsappRequestProvider,
  stripe: createNotImplementedProvider({
    id: "stripe",
    label: "Stripe (Carte bancaire)",
    description: "Paiement sécurisé par carte bancaire (Checkout Session serveur + webhook signé).",
    supportedMethods: ["card"],
    supportedCurrencies: ["EUR"],
    envVars: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"],
  }),
  wave: createNotImplementedProvider({
    id: "wave",
    label: "Wave",
    description: "Intégration Wave Business API (à activer avec vos identifiants marchand).",
    supportedMethods: ["mobile_money"],
    supportedCurrencies: ["XOF"],
    envVars: ["WAVE_API_KEY"],
  }),
  orange_money: createNotImplementedProvider({
    id: "orange_money",
    label: "Orange Money",
    description: "Intégration Orange Money WebPay (à activer avec vos clés OAuth marchand).",
    supportedMethods: ["mobile_money"],
    supportedCurrencies: ["XOF"],
    envVars: ["ORANGE_MONEY_CLIENT_ID", "ORANGE_MONEY_CLIENT_SECRET"],
  }),
  cinetpay: createNotImplementedProvider({
    id: "cinetpay",
    label: "CinetPay",
    description: "Agrégateur cartes & mobile money Afrique de l'Ouest (webhook IPN à brancher).",
    supportedMethods: ["mobile_money", "card"],
    supportedCurrencies: ["XOF", "EUR"],
    envVars: ["CINETPAY_API_KEY", "CINETPAY_SITE_ID"],
  }),
};

export function getPaymentProvider(id: PaymentProviderId): PaymentProvider {
  return PAYMENT_PROVIDERS[id] ?? whatsappRequestProvider;
}

export function listPaymentProviders(): Array<{
  id: PaymentProviderId;
  label: string;
  description: string;
  supportedMethods: PaymentProvider["supportedMethods"];
  supportedCurrencies: PaymentProvider["supportedCurrencies"];
  availability: PaymentProvider["availability"];
  configured: boolean;
}> {
  return Object.values(PAYMENT_PROVIDERS).map((provider) => ({
    id: provider.id,
    label: provider.label,
    description: provider.description,
    supportedMethods: provider.supportedMethods,
    supportedCurrencies: provider.supportedCurrencies,
    availability: provider.availability,
    configured: provider.isConfigured(),
  }));
}
