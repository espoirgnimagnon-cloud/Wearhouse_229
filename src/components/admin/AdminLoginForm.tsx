"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Info,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Badge, BrandLogo, Button, Input } from "@/components/ui";
import { API_ROUTES, ROUTES } from "@/lib/constants";
import type { AdminSession, ApiResponse, DataSourceKind } from "@/types";

export interface AdminLoginFormProps {
  demoHint: string | null;
  dataSource: DataSourceKind;
  storeName?: string;
}

export function AdminLoginForm({
  demoHint,
  dataSource,
  storeName = "WEARHOUSE_229",
}: AdminLoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage("Veuillez renseigner votre adresse e-mail et votre mot de passe.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(API_ROUTES.auth.login, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          password,
        }),
      });

      const payload = (await response.json()) as ApiResponse<{ session: AdminSession }>;

      if (!response.ok || !payload.ok) {
        if (!payload.ok) {
          setErrorMessage(
            payload.error.message || "Identifiants administrateur incorrects."
          );
          if (payload.error.details) {
            setFieldErrors(payload.error.details);
          }
        } else {
          setErrorMessage("La connexion a échoué. Veuillez réessayer.");
        }
        return;
      }

      router.refresh();
    } catch {
      setErrorMessage(
        "Impossible de joindre le serveur d'authentification. Vérifiez votre connexion."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh bg-alabaster text-obsidian">
      <div className="grid min-h-dvh grid-cols-1 lg:grid-cols-12">
        {/* Panneau éditorial gauche (desktop) */}
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-studio-dark px-12 py-12 text-alabaster lg:col-span-5 lg:flex">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                "linear-gradient(to right, #f6f4ef 1px, transparent 1px), linear-gradient(to bottom, #f6f4ef 1px, transparent 1px)",
              backgroundSize: "64px 64px",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border border-brass/25"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-20 h-96 w-96 rounded-full border border-alabaster/10"
          />

          <div className="relative z-10 flex items-center justify-between">
            <Link
              href={ROUTES.home}
              className="focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brass"
            >
              <BrandLogo variant="light" layout="stacked" size="lg" showSubtitle />
            </Link>
            <Badge
              variant="status"
              tone={dataSource === "supabase" ? "success" : "brass"}
              dot
            >
              {dataSource === "supabase" ? "Supabase Live" : "Mode Démo JSON"}
            </Badge>
          </div>

          <div className="relative z-10 max-w-md space-y-6">
            <p className="mv-eyebrow text-brass">Atelier &amp; Back-Office</p>
            <h1 className="font-serif text-[2.75rem] font-light leading-[1.05] text-alabaster">
              Espace d&apos;administration {storeName}
            </h1>
            <p className="mv-body text-alabaster/70">
              Pilotez le catalogue, vos modèles 3D interactifs, les collections saisonnières,
              les demandes de commande et les essayages privés depuis une interface unique.
            </p>
            <div className="h-[1px] w-16 bg-brass/70" aria-hidden="true" />
            <div className="grid grid-cols-2 gap-6 pt-2 text-[12px] text-alabaster/75">
              <div className="space-y-1">
                <p className="font-sans text-[10px] uppercase tracking-[0.18em] text-brass">
                  Sécurité
                </p>
                <p>Session HTTP-only vérifiée côté serveur à chaque opération.</p>
              </div>
              <div className="space-y-1">
                <p className="font-sans text-[10px] uppercase tracking-[0.18em] text-brass">
                  Studio 3D
                </p>
                <p>Téléversement direct de fichiers .glb / .gltf et visuels HD.</p>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-alabaster/12 pt-6 text-[11px] uppercase tracking-[0.16em] text-alabaster/55">
            <span>Accès réservé</span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-brass" aria-hidden="true" />
              Authentification protégée
            </span>
          </div>
        </aside>

        {/* Formulaire de connexion */}
        <main className="flex flex-col justify-between px-6 py-8 sm:px-10 lg:col-span-7 lg:px-16 lg:py-12">
          <div className="flex items-center justify-between">
            <Link
              href={ROUTES.home}
              className="mv-link-underline font-sans text-[11px] uppercase tracking-[0.16em] text-taupe transition-colors hover:text-obsidian"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Retour à la boutique
            </Link>

            <div className="lg:hidden">
              <Badge
                variant="status"
                tone={dataSource === "supabase" ? "success" : "brass"}
                dot
              >
                {dataSource === "supabase" ? "Supabase Live" : "Mode Démo JSON"}
              </Badge>
            </div>
          </div>

          <div className="mx-auto my-12 w-full max-w-[440px]">
            <div className="mb-8 lg:hidden">
              <BrandLogo variant="dark" layout="stacked" size="md" showSubtitle />
            </div>

            <div className="space-y-2.5">
              <p className="mv-eyebrow text-brass">Accès Administrateur</p>
              <h2 className="font-serif text-[2.25rem] font-normal leading-tight text-obsidian">
                Connexion
              </h2>
              <p className="mv-body-sm text-taupe">
                Connectez-vous pour gérer vos pièces, commandes et rendez-vous en boutique.
              </p>
            </div>

            {demoHint && (
              <div
                role="note"
                className="mt-6 flex items-start gap-3 border border-brass/35 bg-brass-soft/60 px-4 py-3.5 text-[12.5px] leading-relaxed text-obsidian"
              >
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-brass-dark"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-sans text-[10px] font-medium uppercase tracking-[0.16em] text-brass-dark">
                    Information environnement local
                  </p>
                  <p className="text-obsidian/85">{demoHint}</p>
                </div>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-3 border border-danger/35 bg-danger-soft px-4 py-3.5 text-[13px] leading-relaxed text-danger"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-7 space-y-5" noValidate>
              <Input
                label="Adresse e-mail"
                type="email"
                name="email"
                autoComplete="email"
                required
                placeholder="admin@wearhouse229.local"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                leftIcon={<Mail className="h-4 w-4" />}
                error={fieldErrors.email?.[0]}
                disabled={submitting}
              />

              <Input
                label="Mot de passe"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                required
                placeholder="Saisissez votre mot de passe"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                leftIcon={<Lock className="h-4 w-4" />}
                error={fieldErrors.password?.[0]}
                disabled={submitting}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? "Masquer le mot de passe"
                        : "Afficher le mot de passe"
                    }
                    className="inline-flex h-7 w-7 items-center justify-center text-taupe transition-colors hover:text-obsidian focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brass"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                }
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={submitting}
                className="mt-2"
              >
                Accéder à l&apos;administration
              </Button>
            </form>

            <p className="mt-6 text-center font-sans text-[11.5px] leading-relaxed text-taupe">
              Aucun mot de passe n&apos;est stocké côté client. En cas d&apos;oubli,
              mettez à jour vos identifiants dans Supabase Auth ou dans votre fichier{" "}
              <code className="bg-cream px-1.5 py-0.5 font-mono text-[11px] text-obsidian">
                .env.local
              </code>
              .
            </p>
          </div>

          <footer className="text-center font-sans text-[10.5px] uppercase tracking-[0.18em] text-taupe-light lg:text-left">
            {storeName} · Interface d&apos;administration
          </footer>
        </main>
      </div>
    </div>
  );
}
