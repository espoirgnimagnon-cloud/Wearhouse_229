"use client";

import { useMemo, useState } from "react";
import {
  Archive,
  Check,
  Copy,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
} from "lucide-react";
import { Badge, Button, Input, Modal } from "@/components/ui";
import { API_ROUTES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import type { ApiResponse, ContactMessage } from "@/types";

export interface AdminMessagesTabProps {
  messages: ContactMessage[];
  onMessagesChange: (messages: ContactMessage[]) => void;
}

type MessageFilter = "all" | "unread" | "archived";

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

export function AdminMessagesTab({
  messages,
  onMessagesChange,
}: AdminMessagesTabProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<MessageFilter>("all");
  const [selected, setSelected] = useState<ContactMessage | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredMessages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((msg) => {
      if (filter === "unread" && (msg.isRead || msg.isArchived)) return false;
      if (filter === "archived" && !msg.isArchived) return false;
      if (!q) return true;
      return (
        msg.name.toLowerCase().includes(q) ||
        msg.email.toLowerCase().includes(q) ||
        msg.subject.toLowerCase().includes(q) ||
        msg.message.toLowerCase().includes(q)
      );
    });
  }, [messages, search, filter]);

  const counts = useMemo(
    () => ({
      all: messages.length,
      unread: messages.filter((m) => !m.isRead && !m.isArchived).length,
      archived: messages.filter((m) => m.isArchived).length,
    }),
    [messages]
  );

  async function handleRefresh() {
    setRefreshing(true);
    setError(null);
    try {
      const response = await fetch(API_ROUTES.contact, { cache: "no-store" });
      const payload = (await response.json()) as ApiResponse<ContactMessage[]>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "Impossible d'actualiser les messages."
        );
        return;
      }
      onMessagesChange(payload.data);
    } catch {
      setError("Erreur réseau lors du rafraîchissement des messages.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleCopyEmail(msg: ContactMessage) {
    try {
      await navigator.clipboard.writeText(msg.email);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1800);
    } catch {
      // Clipboard indisponible — aucune action bloquante
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mv-eyebrow text-brass">Relation client</p>
          <h2 className="mt-1 font-serif text-[2rem] leading-tight text-obsidian">
            Messages de contact
          </h2>
          <p className="mt-1 font-sans text-[13px] text-taupe">
            Boîte de réception des demandes transmises depuis la page Contact.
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

      {/* Filtres & recherche */}
      <div className="flex flex-col gap-3 border border-border bg-ivory p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "all", label: `Tous (${counts.all})` },
              { id: "unread", label: `Non lus (${counts.unread})` },
              { id: "archived", label: `Archivés (${counts.archived})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={cn(
                "border px-3 py-1.5 font-sans text-[11px] uppercase tracking-[0.14em] transition-colors",
                filter === item.id
                  ? "border-obsidian bg-obsidian text-alabaster"
                  : "border-border bg-cream/60 text-taupe hover:border-border-strong hover:text-obsidian"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="w-full md:max-w-xs">
          <Input
            placeholder="Rechercher un nom, sujet, e-mail..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
            aria-label="Rechercher dans les messages"
          />
        </div>
      </div>

      {/* Liste des messages */}
      {filteredMessages.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-border bg-ivory px-6 py-16 text-center">
          <Mail className="h-8 w-8 text-taupe-light" aria-hidden="true" />
          <p className="mt-4 font-serif text-xl text-obsidian">
            Aucun message trouvé
          </p>
          <p className="mt-1 max-w-sm font-sans text-[13px] text-taupe">
            {messages.length === 0
              ? "Les demandes envoyées depuis le formulaire de contact apparaîtront ici."
              : "Aucun message ne correspond à vos critères de recherche."}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border border border-border bg-ivory">
          {filteredMessages.map((msg) => (
            <article
              key={msg.id}
              className={cn(
                "flex flex-col gap-4 p-5 transition-colors hover:bg-cream/40 sm:flex-row sm:items-start sm:justify-between",
                !msg.isRead && !msg.isArchived && "border-l-2 border-l-brass"
              )}
            >
              <button
                type="button"
                onClick={() => setSelected(msg)}
                className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brass"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif text-[1.2rem] text-obsidian">
                    {msg.subject}
                  </span>
                  {!msg.isRead && !msg.isArchived && (
                    <Badge variant="limited" dot>
                      Nouveau
                    </Badge>
                  )}
                  {msg.isArchived && (
                    <Badge
                      variant="status"
                      tone="neutral"
                      icon={<Archive className="h-3 w-3" />}
                    >
                      Archivé
                    </Badge>
                  )}
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-[12px] text-taupe">
                  <span className="font-medium text-obsidian">{msg.name}</span>
                  <span>{msg.email}</span>
                  {msg.phone && <span>{msg.phone}</span>}
                  <span>{formatDateFr(msg.createdAt)}</span>
                </div>

                <p className="mt-2.5 line-clamp-2 font-sans text-[13.5px] leading-relaxed text-obsidian/80">
                  {msg.message}
                </p>
              </button>

              <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setSelected(msg)}
                >
                  Lire
                </Button>
                <a
                  href={`mailto:${encodeURIComponent(msg.email)}?subject=${encodeURIComponent(`Re: ${msg.subject}`)}`}
                  className="inline-flex h-9 items-center gap-1.5 border border-border bg-ivory px-3 font-sans text-[10.5px] uppercase tracking-[0.14em] text-obsidian transition-colors hover:border-obsidian hover:bg-obsidian hover:text-alabaster"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  Répondre
                </a>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modale détail du message */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        size="lg"
        title={selected?.subject ?? "Message"}
        description={
          selected ? `Reçu le ${formatDateFr(selected.createdAt)}` : undefined
        }
        footer={
          selected && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleCopyEmail(selected)}
                  leftIcon={
                    copiedId === selected.id ? (
                      <Check className="h-3.5 w-3.5 text-success" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )
                  }
                >
                  {copiedId === selected.id ? "E-mail copié" : "Copier l'e-mail"}
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {selected.phone && (
                  <a
                    href={`https://wa.me/${sanitizeWhatsAppNumber(selected.phone)}?text=${encodeURIComponent(`Bonjour ${selected.name}, suite à votre message « ${selected.subject} » adressé à WEARHOUSE_229 :`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-2 border border-whatsapp bg-whatsapp px-4 font-sans text-[11px] font-medium uppercase tracking-[0.14em] text-ivory transition-colors hover:bg-whatsapp-hover"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    WhatsApp
                  </a>
                )}
                <a
                  href={`mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent(`Re: ${selected.subject}`)}`}
                  className="inline-flex h-9 items-center gap-2 border border-obsidian bg-obsidian px-4 font-sans text-[11px] font-medium uppercase tracking-[0.14em] text-alabaster transition-colors hover:bg-obsidian-soft"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  Répondre par e-mail
                </a>
              </div>
            </div>
          )
        }
      >
        {selected && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 border border-border bg-cream/50 p-4 sm:grid-cols-2">
              <div>
                <p className="mv-micro text-taupe">Expéditeur</p>
                <p className="mt-1 font-sans text-[14px] font-medium text-obsidian">
                  {selected.name}
                </p>
              </div>
              <div>
                <p className="mv-micro text-taupe">Adresse e-mail</p>
                <a
                  href={`mailto:${selected.email}`}
                  className="mt-1 block font-sans text-[14px] text-obsidian underline decoration-border-strong underline-offset-4 hover:decoration-brass"
                >
                  {selected.email}
                </a>
              </div>
              {selected.phone && (
                <div>
                  <p className="mv-micro text-taupe">Téléphone</p>
                  <a
                    href={`tel:${selected.phone}`}
                    className="mt-1 inline-flex items-center gap-1.5 font-sans text-[14px] text-obsidian hover:text-brass-dark"
                  >
                    <Phone className="h-3.5 w-3.5 text-taupe" aria-hidden="true" />
                    {selected.phone}
                  </a>
                </div>
              )}
              <div>
                <p className="mv-micro text-taupe">Statut</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <Badge
                    variant="status"
                    tone={selected.isRead ? "neutral" : "brass"}
                  >
                    {selected.isRead ? "Lu" : "Non lu"}
                  </Badge>
                  {selected.isArchived && (
                    <Badge variant="status" tone="neutral">
                      Archivé
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            <div>
              <p className="mv-micro mb-2 text-taupe">Contenu du message</p>
              <div className="whitespace-pre-wrap border border-border bg-ivory p-5 font-sans text-[14px] leading-relaxed text-obsidian">
                {selected.message}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
