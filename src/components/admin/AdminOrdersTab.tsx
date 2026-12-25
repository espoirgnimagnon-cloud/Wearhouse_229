"use client";

import { useMemo, useState } from "react";
import {
  Eye,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Save,
  Search,
  ShoppingBag,
} from "lucide-react";
import {
  Badge,
  Button,
  Input,
  Modal,
  Select,
  Textarea,
} from "@/components/ui";
import type { BadgeTone } from "@/components/ui";
import {
  API_ROUTES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/constants";
import { cn, formatPrice } from "@/lib/utils";
import { sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import type {
  ApiResponse,
  Order,
  OrderStatus,
  PaymentStatus,
} from "@/types";

export interface AdminOrdersTabProps {
  orders: Order[];
  onOrdersChange: (orders: Order[]) => void;
}

const ORDER_STATUS_TONE: Record<OrderStatus, BadgeTone> = {
  pending: "warning",
  whatsapp_sent: "brass",
  confirmed: "success",
  preparing: "brass",
  shipped: "brass",
  completed: "success",
  cancelled: "danger",
};

const PAYMENT_STATUS_TONE: Record<PaymentStatus, BadgeTone> = {
  unpaid: "neutral",
  pending: "warning",
  paid: "success",
  refunded: "brass",
  failed: "danger",
};

const ORDER_STATUS_OPTIONS: Array<{ value: OrderStatus; label: string }> = [
  { value: "pending", label: ORDER_STATUS_LABELS.pending },
  { value: "whatsapp_sent", label: ORDER_STATUS_LABELS.whatsapp_sent },
  { value: "confirmed", label: ORDER_STATUS_LABELS.confirmed },
  { value: "preparing", label: ORDER_STATUS_LABELS.preparing },
  { value: "shipped", label: ORDER_STATUS_LABELS.shipped },
  { value: "completed", label: ORDER_STATUS_LABELS.completed },
  { value: "cancelled", label: ORDER_STATUS_LABELS.cancelled },
];

const PAYMENT_STATUS_OPTIONS: Array<{ value: PaymentStatus; label: string }> = [
  { value: "unpaid", label: PAYMENT_STATUS_LABELS.unpaid },
  { value: "pending", label: PAYMENT_STATUS_LABELS.pending },
  { value: "paid", label: PAYMENT_STATUS_LABELS.paid },
  { value: "refunded", label: PAYMENT_STATUS_LABELS.refunded },
  { value: "failed", label: PAYMENT_STATUS_LABELS.failed },
];

function formatDateFr(iso: string): string {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function buildOrderWhatsAppUrl(order: Order): string {
  const phone = sanitizeWhatsAppNumber(order.customerPhone);
  const statusLabel = ORDER_STATUS_LABELS[order.status].toLowerCase();
  const lines = [
    `Bonjour ${order.customerName},`,
    "",
    `Suite à votre commande ${order.reference} chez WEARHOUSE_229 :`,
    `• Statut : ${statusLabel}`,
    `• Total : ${formatPrice(order.total, order.currency)}`,
    `• Articles : ${order.items.map((item) => `${item.quantity}x ${item.productName} (${item.sizeCode})`).join(", ")}`,
    "",
    "Nous restons à votre disposition pour confirmer les détails de livraison.",
  ];
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function AdminOrdersTab({
  orders,
  onOrdersChange,
}: AdminOrdersTabProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [selected, setSelected] = useState<Order | null>(null);
  const [draftStatus, setDraftStatus] = useState<OrderStatus>("pending");
  const [draftPaymentStatus, setDraftPaymentStatus] = useState<PaymentStatus>("unpaid");
  const [draftNotes, setDraftNotes] = useState("");

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "all" && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.reference.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerEmail.toLowerCase().includes(q) ||
        order.customerPhone.toLowerCase().includes(q) ||
        order.city.toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  function showSuccess(message: string) {
    setFeedback(message);
    window.setTimeout(() => setFeedback((prev) => (prev === message ? null : prev)), 3000);
  }

  function openOrder(order: Order) {
    setSelected(order);
    setDraftStatus(order.status);
    setDraftPaymentStatus(order.paymentStatus);
    setDraftNotes(order.notes ?? "");
  }

  async function handleRefresh() {
    setRefreshing(true);
    setError(null);
    try {
      const response = await fetch(API_ROUTES.orders, { cache: "no-store" });
      const payload = (await response.json()) as ApiResponse<Order[]>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "Impossible de rafraîchir les commandes."
        );
        return;
      }
      onOrdersChange(payload.data);
    } catch {
      setError("Erreur réseau lors du chargement des commandes.");
    } finally {
      setRefreshing(false);
    }
  }

  async function patchOrder(
    id: string,
    body: {
      status?: OrderStatus;
      paymentStatus?: PaymentStatus;
      notes?: string;
    }
  ) {
    setUpdatingId(id);
    setError(null);
    try {
      const response = await fetch(API_ROUTES.orderById(id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as ApiResponse<Order>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "La mise à jour de la commande a échoué."
        );
        return;
      }

      onOrdersChange(orders.map((o) => (o.id === id ? payload.data : o)));
      if (selected?.id === id) {
        setSelected(payload.data);
        setDraftStatus(payload.data.status);
        setDraftPaymentStatus(payload.data.paymentStatus);
        setDraftNotes(payload.data.notes ?? "");
      }
      showSuccess(`Commande ${payload.data.reference} mise à jour.`);
    } catch {
      setError("Erreur réseau lors de la mise à jour de la commande.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mv-eyebrow text-brass">Suivi commercial</p>
          <h2 className="mt-1 font-serif text-[2rem] leading-tight text-obsidian">
            Demandes de commande
          </h2>
          <p className="mt-1 font-sans text-[13px] text-taupe">
            Suivez les commandes WhatsApp et boutique, mettez à jour leur statut et contactez vos clients.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          loading={refreshing}
          onClick={handleRefresh}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Actualiser
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="border border-danger/35 bg-danger-soft px-4 py-3 text-[13px] text-danger"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="border border-success/35 bg-success-soft px-4 py-3 text-[13px] text-success"
        >
          {feedback}
        </div>
      )}

      {/* Filtres */}
      <div className="flex flex-col gap-3 border border-border bg-ivory p-4 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:max-w-xs">
          <Select
            aria-label="Filtrer par statut de commande"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as OrderStatus | "all")
            }
            options={[
              { value: "all", label: `Tous les statuts (${orders.length})` },
              ...ORDER_STATUS_OPTIONS.map((opt) => ({
                value: opt.value,
                label: `${opt.label} (${orders.filter((o) => o.status === opt.value).length})`,
              })),
            ]}
          />
        </div>

        <div className="w-full md:max-w-sm">
          <Input
            placeholder="Référence, client, ville, e-mail..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
            aria-label="Rechercher une commande"
          />
        </div>
      </div>

      {/* Tableau desktop / cartes mobile */}
      {filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-border bg-ivory px-6 py-16 text-center">
          <ShoppingBag className="h-8 w-8 text-taupe-light" aria-hidden="true" />
          <p className="mt-4 font-serif text-xl text-obsidian">
            Aucune commande
          </p>
          <p className="mt-1 max-w-sm font-sans text-[13px] text-taupe">
            {orders.length === 0
              ? "Les demandes de commande validées depuis le panier s'afficheront ici."
              : "Aucune commande ne correspond à votre recherche."}
          </p>
        </div>
      ) : (
        <>
          {/* Vue tableau desktop */}
          <div className="hidden overflow-x-auto border border-border bg-ivory lg:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-cream/60">
                  <th className="px-4 py-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.16em] text-taupe">
                    Référence
                  </th>
                  <th className="px-4 py-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.16em] text-taupe">
                    Client
                  </th>
                  <th className="px-4 py-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.16em] text-taupe">
                    Articles
                  </th>
                  <th className="px-4 py-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.16em] text-taupe">
                    Total
                  </th>
                  <th className="px-4 py-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.16em] text-taupe">
                    Statut
                  </th>
                  <th className="px-4 py-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.16em] text-taupe">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className={cn(
                      "transition-colors hover:bg-cream/35",
                      order.status === "pending" && "bg-brass-soft/20"
                    )}
                  >
                    <td className="px-4 py-4 align-top">
                      <p className="font-mono text-[12px] font-medium text-obsidian">
                        {order.reference}
                      </p>
                      <p className="mt-1 font-sans text-[11.5px] text-taupe">
                        {formatDateFr(order.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <p className="font-sans text-[13.5px] font-medium text-obsidian">
                        {order.customerName}
                      </p>
                      <p className="mt-0.5 font-sans text-[12px] text-taupe">
                        {order.city}, {order.country}
                      </p>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <p className="font-sans text-[13px] text-obsidian">
                        {order.items.reduce((acc, item) => acc + item.quantity, 0)}{" "}
                        article(s)
                      </p>
                      <p className="mt-0.5 font-sans text-[11.5px] text-taupe">
                        {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                      </p>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <p className="font-sans text-[13.5px] font-medium text-obsidian">
                        {formatPrice(order.total, order.currency)}
                      </p>
                      <Badge
                        variant="status"
                        tone={PAYMENT_STATUS_TONE[order.paymentStatus]}
                        className="mt-1"
                      >
                        {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                      </Badge>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <div className="min-w-[175px]">
                        <Select
                          aria-label={`Statut de la commande ${order.reference}`}
                          value={order.status}
                          disabled={updatingId === order.id}
                          onChange={(event) =>
                            patchOrder(order.id, {
                              status: event.target.value as OrderStatus,
                            })
                          }
                          options={ORDER_STATUS_OPTIONS}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openOrder(order)}
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                        >
                          Détail
                        </Button>
                        <a
                          href={buildOrderWhatsAppUrl(order)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Contacter ${order.customerName} sur WhatsApp`}
                          className="inline-flex h-9 w-9 items-center justify-center border border-whatsapp bg-whatsapp text-ivory transition-colors hover:bg-whatsapp-hover"
                        >
                          <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Vue cartes mobile / tablette */}
          <div className="grid grid-cols-1 gap-4 lg:hidden">
            {filteredOrders.map((order) => (
              <article
                key={order.id}
                className={cn(
                  "space-y-4 border border-border bg-ivory p-4",
                  order.status === "pending" && "border-l-2 border-l-brass"
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[12px] font-medium text-obsidian">
                      {order.reference}
                    </p>
                    <p className="mt-0.5 font-sans text-[11.5px] text-taupe">
                      {formatDateFr(order.createdAt)}
                    </p>
                  </div>
                  <Badge variant="status" tone={ORDER_STATUS_TONE[order.status]} dot>
                    {ORDER_STATUS_LABELS[order.status]}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-3 border-y border-border py-3">
                  <div>
                    <p className="font-sans text-[14px] font-medium text-obsidian">
                      {order.customerName}
                    </p>
                    <p className="font-sans text-[12px] text-taupe">
                      {order.city}, {order.country} ·{" "}
                      {order.items.reduce((acc, item) => acc + item.quantity, 0)} art.
                    </p>
                  </div>
                  <p className="font-serif text-[1.25rem] text-obsidian">
                    {formatPrice(order.total, order.currency)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openOrder(order)}
                    leftIcon={<Eye className="h-3.5 w-3.5" />}
                  >
                    Détail
                  </Button>
                  <a
                    href={buildOrderWhatsAppUrl(order)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 border border-whatsapp bg-whatsapp px-3.5 font-sans text-[11px] font-medium uppercase tracking-[0.14em] text-ivory transition-colors hover:bg-whatsapp-hover"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    WhatsApp
                  </a>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {/* Modale détail commande */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        size="xl"
        title={selected ? `Commande ${selected.reference}` : "Commande"}
        description={
          selected ? `Créée le ${formatDateFr(selected.createdAt)}` : undefined
        }
        footer={
          selected && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <a
                href={buildOrderWhatsAppUrl(selected)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 border border-whatsapp bg-whatsapp px-4 font-sans text-[11px] font-medium uppercase tracking-[0.15em] text-ivory transition-colors hover:bg-whatsapp-hover"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Contacter sur WhatsApp
              </a>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelected(null)}
                >
                  Fermer
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  loading={updatingId === selected.id}
                  onClick={() =>
                    patchOrder(selected.id, {
                      status: draftStatus,
                      paymentStatus: draftPaymentStatus,
                      notes: draftNotes.trim(),
                    })
                  }
                  leftIcon={<Save className="h-3.5 w-3.5" />}
                >
                  Enregistrer
                </Button>
              </div>
            </div>
          )
        }
      >
        {selected && (
          <div className="space-y-6">
            {/* Client & Livraison */}
            <div className="grid grid-cols-1 gap-4 border border-border bg-cream/50 p-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <p className="mv-micro text-taupe">Client</p>
                <p className="font-serif text-[1.3rem] text-obsidian">
                  {selected.customerName}
                </p>
                <a
                  href={`mailto:${selected.customerEmail}`}
                  className="flex items-center gap-1.5 font-sans text-[13px] text-taupe hover:text-obsidian"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  {selected.customerEmail}
                </a>
                <a
                  href={`tel:${selected.customerPhone}`}
                  className="flex items-center gap-1.5 font-sans text-[13px] text-taupe hover:text-obsidian"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  {selected.customerPhone}
                </a>
              </div>

              <div className="space-y-1.5">
                <p className="mv-micro text-taupe">Livraison</p>
                <p className="flex items-start gap-1.5 font-sans text-[13.5px] text-obsidian">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brass" aria-hidden="true" />
                  <span>
                    {selected.shippingAddress}
                    <br />
                    {selected.city}, {selected.country}
                  </span>
                </p>
                <p className="pt-1 font-sans text-[12px] text-taupe">
                  Mode souhaité :{" "}
                  <span className="text-obsidian">
                    {PAYMENT_METHOD_LABELS[selected.paymentMethod]}
                  </span>
                </p>
              </div>
            </div>

            {/* Articles commandés */}
            <div>
              <p className="mv-micro mb-2.5 text-taupe">Articles commandés</p>
              <div className="divide-y divide-border border border-border bg-ivory">
                {selected.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3.5">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.productName}
                          className="h-16 w-12 shrink-0 border border-border object-cover"
                        />
                      ) : (
                        <div className="flex h-16 w-12 shrink-0 items-center justify-center border border-border bg-studio text-[10px] uppercase text-taupe">
                          MV
                        </div>
                      )}
                      <div>
                        <p className="font-serif text-[1.1rem] text-obsidian">
                          {item.productName}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-[12px] text-taupe">
                          <span className="font-mono text-[11px]">{item.sku}</span>
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full border border-border-strong"
                              style={{ backgroundColor: item.colorHex }}
                              aria-hidden="true"
                            />
                            {item.colorName}
                          </span>
                          <span>Taille {item.sizeCode}</span>
                          <span>Qté {item.quantity}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="font-sans text-[13.5px] font-medium text-obsidian">
                        {formatPrice(item.lineTotal, selected.currency)}
                      </p>
                      <p className="font-sans text-[11.5px] text-taupe">
                        {formatPrice(item.unitPrice, selected.currency)} / u.
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3 space-y-1.5 border border-border bg-cream/50 p-4 text-[13px]">
                <div className="flex justify-between text-taupe">
                  <span>Sous-total</span>
                  <span>{formatPrice(selected.subtotal, selected.currency)}</span>
                </div>
                <div className="flex justify-between text-taupe">
                  <span>Livraison</span>
                  <span>
                    {formatPrice(selected.shippingFee, selected.currency, {
                      showFreeLabel: true,
                    })}
                  </span>
                </div>
                {selected.discountAmount > 0 && (
                  <div className="flex justify-between text-success">
                    <span>Remise</span>
                    <span>-{formatPrice(selected.discountAmount, selected.currency)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-border pt-2 font-serif text-[1.25rem] text-obsidian">
                  <span>Total</span>
                  <span>{formatPrice(selected.total, selected.currency)}</span>
                </div>
              </div>
            </div>

            {/* Pilotage statut & notes */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Statut de la commande"
                value={draftStatus}
                onChange={(event) =>
                  setDraftStatus(event.target.value as OrderStatus)
                }
                options={ORDER_STATUS_OPTIONS}
              />
              <Select
                label="Statut du paiement"
                value={draftPaymentStatus}
                onChange={(event) =>
                  setDraftPaymentStatus(event.target.value as PaymentStatus)
                }
                options={PAYMENT_STATUS_OPTIONS}
              />
            </div>

            <Textarea
              label="Notes commande"
              value={draftNotes}
              onChange={(event) => setDraftNotes(event.target.value)}
              rows={3}
              placeholder="Informations de suivi, confirmation client..."
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
