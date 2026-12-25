"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import {
  ImagePlus,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import {
  Button,
  Input,
  Select,
  Textarea,
} from "@/components/ui";
import { API_ROUTES, CURRENCIES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type {
  ApiResponse,
  CurrencyCode,
  StoreOpeningHour,
  StoreSettings,
} from "@/types";

export interface AdminSettingsTabProps {
  settings: StoreSettings;
  onSettingsChange: (settings: StoreSettings) => void;
}

interface UploadPayloadData {
  url: string;
}

export function AdminSettingsTab({
  settings,
  onSettingsChange,
}: AdminSettingsTabProps) {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<"logoUrl" | "heroImageUrl" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  function showSuccess(message: string) {
    setFeedback(message);
    window.setTimeout(() => setFeedback((prev) => (prev === message ? null : prev)), 3200);
  }

  async function handleRefresh() {
    setRefreshing(true);
    setError(null);
    setFieldErrors({});
    try {
      const response = await fetch(API_ROUTES.settings, { cache: "no-store" });
      const payload = (await response.json()) as ApiResponse<StoreSettings>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "Impossible de charger les paramètres."
        );
        return;
      }
      setForm(payload.data);
      onSettingsChange(payload.data);
      showSuccess("Paramètres rechargés.");
    } catch {
      setError("Erreur réseau lors du rechargement des paramètres.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleImageUpload(
    field: "logoUrl" | "heroImageUrl",
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadingField(field);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("bucket", "brand-assets");
      formData.append("folder", field === "logoUrl" ? "logo" : "hero");

      const response = await fetch(API_ROUTES.upload, {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json()) as ApiResponse<UploadPayloadData>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "Échec du téléversement de l'image."
        );
        return;
      }
      setForm((prev) => ({ ...prev, [field]: payload.data.url }));
      showSuccess(
        field === "logoUrl"
          ? "Logo téléversé. Pensez à enregistrer."
          : "Image hero téléversée. Pensez à enregistrer."
      );
    } catch {
      setError("Erreur réseau lors du téléversement.");
    } finally {
      setUploadingField(null);
    }
  }

  function updateOpeningHour(index: number, patch: Partial<StoreOpeningHour>) {
    setForm((prev) => ({
      ...prev,
      openingHours: prev.openingHours.map((row, idx) =>
        idx === index ? { ...row, ...patch } : row
      ),
    }));
  }

  function addOpeningHour() {
    setForm((prev) => ({
      ...prev,
      openingHours: [...prev.openingHours, { days: "", hours: "" }],
    }));
  }

  function removeOpeningHour(index: number) {
    setForm((prev) => ({
      ...prev,
      openingHours: prev.openingHours.filter((_, idx) => idx !== index),
    }));
  }

  function handleCurrencyChange(code: CurrencyCode) {
    setForm((prev) => ({
      ...prev,
      currency: code,
      currencySymbol: CURRENCIES[code].symbol,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setFieldErrors({});

    const cleanedHours = form.openingHours
      .map((row) => ({ days: row.days.trim(), hours: row.hours.trim() }))
      .filter((row) => row.days.length > 0 && row.hours.length > 0);

    const payloadBody: StoreSettings = {
      ...form,
      name: form.name.trim(),
      tagline: form.tagline.trim(),
      logoUrl: form.logoUrl.trim(),
      whatsappNumber: form.whatsappNumber.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      country: form.country.trim(),
      heroTitle: form.heroTitle.trim(),
      heroSubtitle: form.heroSubtitle.trim(),
      heroImageUrl: form.heroImageUrl.trim(),
      mapsEmbedUrl: form.mapsEmbedUrl.trim(),
      currencySymbol: form.currencySymbol.trim() || CURRENCIES[form.currency].symbol,
      openingHours: cleanedHours,
      socials: {
        instagram: form.socials.instagram?.trim() ?? "",
        tiktok: form.socials.tiktok?.trim() ?? "",
        pinterest: form.socials.pinterest?.trim() ?? "",
        facebook: form.socials.facebook?.trim() ?? "",
        x: form.socials.x?.trim() ?? "",
        linkedin: form.socials.linkedin?.trim() ?? "",
        youtube: form.socials.youtube?.trim() ?? "",
      },
    };

    try {
      const response = await fetch(API_ROUTES.settings, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadBody),
      });
      const payload = (await response.json()) as ApiResponse<StoreSettings>;

      if (!response.ok || !payload.ok) {
        if (!payload.ok) {
          setError(payload.error.message);
          if (payload.error.details) setFieldErrors(payload.error.details);
        } else {
          setError("Impossible d'enregistrer les paramètres.");
        }
        return;
      }

      setForm(payload.data);
      onSettingsChange(payload.data);
      showSuccess("Paramètres de la boutique enregistrés avec succès.");
    } catch {
      setError("Erreur réseau lors de la sauvegarde des paramètres.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mv-eyebrow text-brass">Configuration</p>
          <h2 className="mt-1 font-serif text-[2rem] leading-tight text-obsidian">
            Paramètres de la boutique
          </h2>
          <p className="mt-1 font-sans text-[13px] text-taupe">
            Personnalisez l&apos;identité, les coordonnées, le hero d&apos;accueil, les horaires et la devise.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={handleRefresh}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Recharger
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={saving}
            leftIcon={<Save className="h-3.5 w-3.5" />}
          >
            Enregistrer tout
          </Button>
        </div>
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

      {/* Identité & Devise */}
      <section className="space-y-5 border border-border bg-ivory p-5 sm:p-6">
        <div className="border-b border-border pb-3">
          <h3 className="font-serif text-[1.45rem] text-obsidian">
            Identité &amp; devise
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label="Nom de la boutique"
            required
            value={form.name}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, name: event.target.value }))
            }
            error={fieldErrors.name?.[0]}
          />
          <Input
            label="Slogan / Signature"
            value={form.tagline}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, tagline: event.target.value }))
            }
            error={fieldErrors.tagline?.[0]}
          />
          <Select
            label="Devise principale"
            value={form.currency}
            onChange={(event) =>
              handleCurrencyChange(event.target.value as CurrencyCode)
            }
            options={[
              { value: "EUR", label: CURRENCIES.EUR.label },
              { value: "XOF", label: CURRENCIES.XOF.label },
            ]}
          />
          <Input
            label="Symbole affiché"
            value={form.currencySymbol}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, currencySymbol: event.target.value }))
            }
            error={fieldErrors.currencySymbol?.[0]}
          />
        </div>

        {/* Logo */}
        <div className="space-y-3 border border-border bg-cream/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-obsidian">
              Logo personnalisé (optionnel)
            </p>
            <label
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-2 border border-obsidian bg-obsidian px-3.5 font-sans text-[10.5px] font-medium uppercase tracking-[0.14em] text-alabaster transition-colors hover:bg-obsidian-soft",
                uploadingField === "logoUrl" && "pointer-events-none opacity-60"
              )}
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              {uploadingField === "logoUrl" ? "Téléversement..." : "Uploader le logo"}
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.avif"
                onChange={(event) => handleImageUpload("logoUrl", event)}
                className="sr-only"
                disabled={uploadingField !== null}
              />
            </label>
          </div>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex-1">
              <Input
                placeholder="/uploads/... ou laisser vide pour le monogramme MV"
                value={form.logoUrl}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, logoUrl: event.target.value }))
                }
                error={fieldErrors.logoUrl?.[0]}
              />
            </div>
            {form.logoUrl && (
              <div className="flex h-14 w-28 shrink-0 items-center justify-center border border-border bg-ivory p-2">
                <img
                  src={form.logoUrl}
                  alt="Aperçu du logo"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            )}
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2.5 text-[13px] text-obsidian">
          <input
            type="checkbox"
            checked={form.demoModeBanner}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, demoModeBanner: event.target.checked }))
            }
            className="h-4 w-4 accent-[#9c7a4c]"
          />
          Afficher un discret bandeau d&apos;information lorsqu&apos;un modèle 3D est en démonstration
        </label>
      </section>

      {/* Hero Accueil */}
      <section className="space-y-5 border border-border bg-ivory p-5 sm:p-6">
        <div className="border-b border-border pb-3">
          <h3 className="font-serif text-[1.45rem] text-obsidian">
            Hero de la page d&apos;accueil
          </h3>
        </div>

        <Input
          label="Titre principal"
          required
          value={form.heroTitle}
          onChange={(event) =>
            setForm((prev) => ({ ...prev, heroTitle: event.target.value }))
          }
          error={fieldErrors.heroTitle?.[0]}
        />

        <Textarea
          label="Sous-titre éditorial"
          rows={2}
          value={form.heroSubtitle}
          onChange={(event) =>
            setForm((prev) => ({ ...prev, heroSubtitle: event.target.value }))
          }
          error={fieldErrors.heroSubtitle?.[0]}
        />

        <div className="space-y-3 border border-border bg-cream/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-obsidian">
              Image éditoriale du hero
            </p>
            <label
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-2 border border-obsidian bg-obsidian px-3.5 font-sans text-[10.5px] font-medium uppercase tracking-[0.14em] text-alabaster transition-colors hover:bg-obsidian-soft",
                uploadingField === "heroImageUrl" && "pointer-events-none opacity-60"
              )}
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              {uploadingField === "heroImageUrl"
                ? "Téléversement..."
                : "Uploader l'image"}
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.avif"
                onChange={(event) => handleImageUpload("heroImageUrl", event)}
                className="sr-only"
                disabled={uploadingField !== null}
              />
            </label>
          </div>

          <Input
            placeholder="/images/hero-editorial.jpg ou https://..."
            value={form.heroImageUrl}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, heroImageUrl: event.target.value }))
            }
            error={fieldErrors.heroImageUrl?.[0]}
          />

          {form.heroImageUrl && (
            <div className="relative aspect-[21/9] w-full overflow-hidden border border-border bg-studio">
              <img
                src={form.heroImageUrl}
                alt="Aperçu du hero accueil"
                className="h-full w-full object-cover"
              />
            </div>
          )}
        </div>
      </section>

      {/* Coordonnées & Boutique */}
      <section className="space-y-5 border border-border bg-ivory p-5 sm:p-6">
        <div className="border-b border-border pb-3">
          <h3 className="font-serif text-[1.45rem] text-obsidian">
            Coordonnées &amp; localisation
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Input
            label="Numéro WhatsApp"
            placeholder="+33600000000"
            value={form.whatsappNumber}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, whatsappNumber: event.target.value }))
            }
            hint="Format international pour les liens wa.me."
            error={fieldErrors.whatsappNumber?.[0]}
          />
          <Input
            label="E-mail de contact"
            type="email"
            required
            value={form.email}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, email: event.target.value }))
            }
            error={fieldErrors.email?.[0]}
          />
          <Input
            label="Téléphone boutique"
            value={form.phone}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, phone: event.target.value }))
            }
            error={fieldErrors.phone?.[0]}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Input
            label="Adresse"
            containerClassName="md:col-span-1"
            value={form.address}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, address: event.target.value }))
            }
            error={fieldErrors.address?.[0]}
          />
          <Input
            label="Ville"
            value={form.city}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, city: event.target.value }))
            }
            error={fieldErrors.city?.[0]}
          />
          <Input
            label="Pays"
            value={form.country}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, country: event.target.value }))
            }
            error={fieldErrors.country?.[0]}
          />
        </div>

        <Input
          label="URL d'intégration Google Maps (optionnel)"
          placeholder="https://www.google.com/maps/embed?..."
          value={form.mapsEmbedUrl}
          onChange={(event) =>
            setForm((prev) => ({ ...prev, mapsEmbedUrl: event.target.value }))
          }
          error={fieldErrors.mapsEmbedUrl?.[0]}
        />
      </section>

      {/* Horaires d'ouverture */}
      <section className="space-y-4 border border-border bg-ivory p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <h3 className="font-serif text-[1.45rem] text-obsidian">
            Horaires d&apos;ouverture
          </h3>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={addOpeningHour}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            Ajouter une plage
          </Button>
        </div>

        {form.openingHours.length === 0 ? (
          <p className="text-[13px] text-taupe">
            Aucun horaire configuré. Ajoutez une ligne ci-dessus.
          </p>
        ) : (
          <div className="space-y-3">
            {form.openingHours.map((row, index) => (
              <div
                key={`hour-${index}`}
                className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
              >
                <Input
                  label={index === 0 ? "Jours" : undefined}
                  placeholder="Mardi — Samedi"
                  value={row.days}
                  onChange={(event) =>
                    updateOpeningHour(index, { days: event.target.value })
                  }
                />
                <Input
                  label={index === 0 ? "Horaires" : undefined}
                  placeholder="10h30 — 19h30"
                  value={row.hours}
                  onChange={(event) =>
                    updateOpeningHour(index, { hours: event.target.value })
                  }
                />
                <button
                  type="button"
                  onClick={() => removeOpeningHour(index)}
                  aria-label={`Supprimer la plage horaire ${index + 1}`}
                  className="inline-flex h-11 w-11 items-center justify-center border border-border bg-ivory text-taupe transition-colors hover:border-danger hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Réseaux sociaux */}
      <section className="space-y-5 border border-border bg-ivory p-5 sm:p-6">
        <div className="border-b border-border pb-3">
          <h3 className="font-serif text-[1.45rem] text-obsidian">
            Réseaux sociaux
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label="Instagram"
            placeholder="https://instagram.com/..."
            value={form.socials.instagram ?? ""}
            onChange={(event) =>
              setForm((prev) => ({
                ...prev,
                socials: { ...prev.socials, instagram: event.target.value },
              }))
            }
          />
          <Input
            label="TikTok"
            placeholder="https://tiktok.com/@..."
            value={form.socials.tiktok ?? ""}
            onChange={(event) =>
              setForm((prev) => ({
                ...prev,
                socials: { ...prev.socials, tiktok: event.target.value },
              }))
            }
          />
          <Input
            label="Pinterest"
            placeholder="https://pinterest.com/..."
            value={form.socials.pinterest ?? ""}
            onChange={(event) =>
              setForm((prev) => ({
                ...prev,
                socials: { ...prev.socials, pinterest: event.target.value },
              }))
            }
          />
          <Input
            label="Facebook"
            placeholder="https://facebook.com/..."
            value={form.socials.facebook ?? ""}
            onChange={(event) =>
              setForm((prev) => ({
                ...prev,
                socials: { ...prev.socials, facebook: event.target.value },
              }))
            }
          />
          <Input
            label="X (Twitter)"
            placeholder="https://x.com/..."
            value={form.socials.x ?? ""}
            onChange={(event) =>
              setForm((prev) => ({
                ...prev,
                socials: { ...prev.socials, x: event.target.value },
              }))
            }
          />
          <Input
            label="LinkedIn"
            placeholder="https://linkedin.com/company/..."
            value={form.socials.linkedin ?? ""}
            onChange={(event) =>
              setForm((prev) => ({
                ...prev,
                socials: { ...prev.socials, linkedin: event.target.value },
              }))
            }
          />
          <Input
            label="YouTube"
            placeholder="https://youtube.com/@..."
            value={form.socials.youtube ?? ""}
            onChange={(event) =>
              setForm((prev) => ({
                ...prev,
                socials: { ...prev.socials, youtube: event.target.value },
              }))
            }
          />
        </div>
      </section>

      <div className="flex justify-end border-t border-border pt-4">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={saving}
          leftIcon={<Save className="h-4 w-4" />}
        >
          Enregistrer les paramètres
        </Button>
      </div>
    </form>
  );
}
