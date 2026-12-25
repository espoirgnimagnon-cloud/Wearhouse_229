"use client";

import { useMemo, useState } from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  Save,
  Search,
  X,
} from "lucide-react";
import { Badge, Button, Input, Modal, Textarea } from "@/components/ui";
import type { BadgeTone } from "@/components/ui";
import {
  API_ROUTES,
  APPOINTMENT_SERVICE_LABELS,
  APPOINTMENT_STATUS_LABELS,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import { sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import type {
  ApiResponse,
  Appointment,
  AppointmentStatus,
  Product,
} from "@/types";

export interface AdminAppointmentsTabProps {
  appointments: Appointment[];
  products: Product[];
  onAppointmentsChange: (appointments: Appointment[]) => void;
}

const STATUS_TONE: Record<AppointmentStatus, BadgeTone> = {
  pending: "warning",
  approved: "success",
  declined: "danger",
  completed: "neutral",
  cancelled: "neutral",
};

function formatDateFr(isoDate: string): string {
  try {
    const parsed = new Date(`${isoDate}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return new Intl.DateTimeFormat("fr-FR", {
      weekday: "short",
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(parsed);
  } catch {
    return isoDate;
  }
}

export function AdminAppointmentsTab({
  appointments,
  products,
  onAppointmentsChange,
}: AdminAppointmentsTabProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | "all">("all");
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [selected, setSelected] = useState<Appointment | null>(null);
  const [adminNotesDraft, setAdminNotesDraft] = useState("");

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((apt) => {
      if (statusFilter !== "all" && apt.status !== statusFilter) return false;
      if (!q) return true;
      return (
        apt.reference.toLowerCase().includes(q) ||
        apt.customerName.toLowerCase().includes(q) ||
        apt.customerEmail.toLowerCase().includes(q) ||
        apt.customerPhone.toLowerCase().includes(q) ||
        APPOINTMENT_SERVICE_LABELS[apt.serviceType].toLowerCase().includes(q)
      );
    });
  }, [appointments, search, statusFilter]);

  const counts = useMemo(
    () => ({
      all: appointments.length,
      pending: appointments.filter((a) => a.status === "pending").length,
      approved: appointments.filter((a) => a.status === "approved").length,
      completed: appointments.filter((a) => a.status === "completed").length,
      declined: appointments.filter((a) => a.status === "declined").length,
    }),
    [appointments]
  );

  function showSuccess(message: string) {
    setFeedback(message);
    window.setTimeout(() => setFeedback((prev) => (prev === message ? null : prev)), 3000);
  }

  async function handleRefresh() {
    setRefreshing(true);
    setError(null);
    try {
      const response = await fetch(API_ROUTES.appointments, { cache: "no-store" });
      const payload = (await response.json()) as ApiResponse<Appointment[]>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "Impossible de charger les rendez-vous."
        );
        return;
      }
      onAppointmentsChange(payload.data);
    } catch {
      setError("Erreur réseau lors de l'actualisation des rendez-vous.");
    } finally {
      setRefreshing(false);
    }
  }

  async function updateAppointment(
    id: string,
    body: { status?: AppointmentStatus; adminNotes?: string }
  ) {
    setUpdatingId(id);
    setError(null);
    try {
      const response = await fetch(API_ROUTES.appointmentById(id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as ApiResponse<Appointment>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "La mise à jour du rendez-vous a échoué."
        );
        return;
      }

      const next = appointments.map((apt) => (apt.id === id ? payload.data : apt));
      onAppointmentsChange(next);
      if (selected?.id === id) {
        setSelected(payload.data);
        setAdminNotesDraft(payload.data.adminNotes ?? "");
      }

      if (body.status) {
        showSuccess(
          `Rendez-vous ${payload.data.reference} marqué « ${APPOINTMENT_STATUS_LABELS[body.status]} ».`
        );
      } else {
        showSuccess("Note interne enregistrée.");
      }
    } catch {
      setError("Erreur réseau lors de la mise à jour du rendez-vous.");
    } finally {
      setUpdatingId(null);
    }
  }

  function openDetail(apt: Appointment) {
    setSelected(apt);
    setAdminNotesDraft(apt.adminNotes ?? "");
  }

  function buildCustomerWhatsAppUrl(apt: Appointment): string {
    const phone = sanitizeWhatsAppNumber(apt.customerPhone);
    const statusLabel = APPOINTMENT_STATUS_LABELS[apt.status].toLowerCase();
    const serviceLabel = APPOINTMENT_SERVICE_LABELS[apt.serviceType];
    const message = [
      `Bonjour ${apt.customerName},`,
      "",
      `Concernant votre demande de rendez-vous ${apt.reference} chez WEARHOUSE_229 :`,
      `• Prestation : ${serviceLabel}`,
      `• Date souhaitée : ${formatDateFr(apt.preferredDate)} à ${apt.preferredSlot}`,
      `• Statut actuel : ${statusLabel}`,
      "",
      "Nous restons à votre disposition pour confirmer votre venue.",
    ].join("\n");
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mv-eyebrow text-brass">Atelier &amp; Salon privé</p>
          <h2 className="mt-1 font-serif text-[2rem] leading-tight text-obsidian">
            Rendez-vous en boutique
          </h2>
          <p className="mt-1 font-sans text-[13px] text-taupe">
            Validez, refusez ou clôturez les demandes d&apos;essayage privé et ajoutez vos notes internes.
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
      <div className="flex flex-col gap-3 border border-border bg-ivory p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "all", label: `Tous (${counts.all})` },
              { id: "pending", label: `À valider (${counts.pending})` },
              { id: "approved", label: `Approuvés (${counts.approved})` },
              { id: "completed", label: `Honorés (${counts.completed})` },
              { id: "declined", label: `Refusés (${counts.declined})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              className={cn(
                "border px-3 py-1.5 font-sans text-[11px] uppercase tracking-[0.14em] transition-colors",
                statusFilter === item.id
                  ? "border-obsidian bg-obsidian text-alabaster"
                  : "border-border bg-cream/60 text-taupe hover:border-border-strong hover:text-obsidian"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="w-full lg:max-w-xs">
          <Input
            placeholder="Référence, client, prestation..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
            aria-label="Rechercher un rendez-vous"
          />
        </div>
      </div>

      {/* Liste */}
      {filteredAppointments.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-border bg-ivory px-6 py-16 text-center">
          <Calendar className="h-8 w-8 text-taupe-light" aria-hidden="true" />
          <p className="mt-4 font-serif text-xl text-obsidian">
            Aucun rendez-vous
          </p>
          <p className="mt-1 max-w-sm font-sans text-[13px] text-taupe">
            {appointments.length === 0
              ? "Les demandes d'essayage privé et de prise de mesures apparaîtront ici."
              : "Aucun rendez-vous ne correspond à votre filtre actuel."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredAppointments.map((apt) => {
            const isBusy = updatingId === apt.id;
            return (
              <article
                key={apt.id}
                className={cn(
                  "border border-border bg-ivory p-5 transition-colors hover:border-border-strong",
                  apt.status === "pending" && "border-l-2 border-l-brass"
                )}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-[11.5px] text-taupe">
                        {apt.reference}
                      </span>
                      <Badge variant="status" tone={STATUS_TONE[apt.status]} dot>
                        {APPOINTMENT_STATUS_LABELS[apt.status]}
                      </Badge>
                      <Badge variant="default">
                        {APPOINTMENT_SERVICE_LABELS[apt.serviceType]}
                      </Badge>
                    </div>

                    <h3 className="font-serif text-[1.45rem] leading-snug text-obsidian">
                      {apt.customerName}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-sans text-[12.5px] text-obsidian/80">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-brass" aria-hidden="true" />
                        {formatDateFr(apt.preferredDate)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-brass" aria-hidden="true" />
                        {apt.preferredSlot}
                      </span>
                      <a
                        href={`mailto:${apt.customerEmail}`}
                        className="inline-flex items-center gap-1.5 text-taupe hover:text-obsidian"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        {apt.customerEmail}
                      </a>
                      <a
                        href={`tel:${apt.customerPhone}`}
                        className="inline-flex items-center gap-1.5 text-taupe hover:text-obsidian"
                      >
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        {apt.customerPhone}
                      </a>
                    </div>

                    {apt.notes && (
                      <p className="border-l border-border-strong pl-3 font-sans text-[13px] italic text-taupe">
                        « {apt.notes} »
                      </p>
                    )}

                    {apt.adminNotes && (
                      <p className="bg-cream/70 px-3 py-2 font-sans text-[12.5px] text-obsidian">
                        <span className="font-medium uppercase tracking-[0.12em] text-brass-dark">
                          Note interne :{" "}
                        </span>
                        {apt.adminNotes}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2 lg:max-w-[340px] lg:justify-end">
                    {apt.status !== "approved" && apt.status !== "completed" && (
                      <Button
                        variant="accent"
                        size="sm"
                        loading={isBusy}
                        onClick={() => updateAppointment(apt.id, { status: "approved" })}
                        leftIcon={<Check className="h-3.5 w-3.5" />}
                      >
                        Accepter
                      </Button>
                    )}

                    {apt.status !== "declined" && apt.status !== "completed" && (
                      <Button
                        variant="danger"
                        size="sm"
                        loading={isBusy}
                        onClick={() => updateAppointment(apt.id, { status: "declined" })}
                        leftIcon={<X className="h-3.5 w-3.5" />}
                      >
                        Refuser
                      </Button>
                    )}

                    {apt.status !== "completed" && apt.status !== "declined" && (
                      <Button
                        variant="primary"
                        size="sm"
                        loading={isBusy}
                        onClick={() => updateAppointment(apt.id, { status: "completed" })}
                        leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      >
                        Terminer
                      </Button>
                    )}

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openDetail(apt)}
                    >
                      Détail &amp; note
                    </Button>

                    <a
                      href={buildCustomerWhatsAppUrl(apt)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 border border-whatsapp bg-whatsapp px-3.5 font-sans text-[11px] font-medium uppercase tracking-[0.14em] text-ivory transition-colors hover:bg-whatsapp-hover"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      WhatsApp
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modale détail + note interne */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        size="lg"
        title={selected ? `Rendez-vous ${selected.reference}` : "Rendez-vous"}
        description={
          selected
            ? `${selected.customerName} — ${APPOINTMENT_SERVICE_LABELS[selected.serviceType]}`
            : undefined
        }
        footer={
          selected && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="accent"
                  size="sm"
                  loading={updatingId === selected.id}
                  onClick={() =>
                    updateAppointment(selected.id, {
                      status: "approved",
                      adminNotes: adminNotesDraft.trim(),
                    })
                  }
                  leftIcon={<Check className="h-3.5 w-3.5" />}
                >
                  Accepter
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  loading={updatingId === selected.id}
                  onClick={() =>
                    updateAppointment(selected.id, {
                      status: "declined",
                      adminNotes: adminNotesDraft.trim(),
                    })
                  }
                  leftIcon={<X className="h-3.5 w-3.5" />}
                >
                  Refuser
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  loading={updatingId === selected.id}
                  onClick={() =>
                    updateAppointment(selected.id, {
                      status: "completed",
                      adminNotes: adminNotesDraft.trim(),
                    })
                  }
                  leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                >
                  Terminer
                </Button>
              </div>
              <Button
                variant="secondary"
                size="sm"
                loading={updatingId === selected.id}
                onClick={() =>
                  updateAppointment(selected.id, {
                    adminNotes: adminNotesDraft.trim(),
                  })
                }
                leftIcon={<Save className="h-3.5 w-3.5" />}
              >
                Enregistrer la note
              </Button>
            </div>
          )
        }
      >
        {selected && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 border border-border bg-cream/50 p-4 sm:grid-cols-2">
              <div>
                <p className="mv-micro text-taupe">Statut</p>
                <div className="mt-1">
                  <Badge variant="status" tone={STATUS_TONE[selected.status]} dot>
                    {APPOINTMENT_STATUS_LABELS[selected.status]}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="mv-micro text-taupe">Date &amp; créneau</p>
                <p className="mt-1 font-sans text-[14px] text-obsidian">
                  {formatDateFr(selected.preferredDate)} à {selected.preferredSlot}
                </p>
              </div>
              <div>
                <p className="mv-micro text-taupe">E-mail</p>
                <a
                  href={`mailto:${selected.customerEmail}`}
                  className="mt-1 block font-sans text-[14px] text-obsidian underline decoration-border-strong underline-offset-4 hover:decoration-brass"
                >
                  {selected.customerEmail}
                </a>
              </div>
              <div>
                <p className="mv-micro text-taupe">Téléphone</p>
                <a
                  href={`tel:${selected.customerPhone}`}
                  className="mt-1 block font-sans text-[14px] text-obsidian hover:text-brass-dark"
                >
                  {selected.customerPhone}
                </a>
              </div>
            </div>

            {selected.productIds && selected.productIds.length > 0 && (
              <div>
                <p className="mv-micro mb-2 text-taupe">
                  Pièces souhaitées pour l&apos;essayage
                </p>
                <ul className="divide-y divide-border border border-border bg-ivory">
                  {selected.productIds.map((pid) => {
                    const product = productMap.get(pid);
                    return (
                      <li
                        key={pid}
                        className="flex items-center justify-between px-4 py-2.5 text-[13px]"
                      >
                        <span className="text-obsidian">
                          {product ? product.name : pid}
                        </span>
                        {product && (
                          <span className="font-mono text-[11px] text-taupe">
                            {product.sku}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {selected.notes && (
              <div>
                <p className="mv-micro mb-2 text-taupe">Message du client</p>
                <div className="border border-border bg-ivory p-4 font-sans text-[13.5px] leading-relaxed text-obsidian">
                  {selected.notes}
                </div>
              </div>
            )}

            <Textarea
              label="Note interne administrateur"
              placeholder="Disponibilité salon, tailleur assigné, retouches à prévoir..."
              value={adminNotesDraft}
              onChange={(event) => setAdminNotesDraft(event.target.value)}
              rows={4}
              hint="Visible uniquement dans l'espace d'administration."
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
