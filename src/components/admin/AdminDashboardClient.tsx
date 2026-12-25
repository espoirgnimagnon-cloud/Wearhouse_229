"use client";

import { useMemo, useState, type ComponentType } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  ExternalLink,
  Layers,
  LogOut,
  Mail,
  Menu,
  Package,
  Settings,
  ShoppingBag,
} from "lucide-react";
import { Badge, BrandLogo, Button, Drawer } from "@/components/ui";
import { AdminAppointmentsTab } from "@/components/admin/AdminAppointmentsTab";
import { AdminCollectionsTab } from "@/components/admin/AdminCollectionsTab";
import { AdminMessagesTab } from "@/components/admin/AdminMessagesTab";
import { AdminOrdersTab } from "@/components/admin/AdminOrdersTab";
import { AdminProductsTab } from "@/components/admin/AdminProductsTab";
import { AdminSettingsTab } from "@/components/admin/AdminSettingsTab";
import { API_ROUTES, ROUTES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type {
  AdminSession,
  Appointment,
  Category,
  Collection,
  ContactMessage,
  DataSourceKind,
  Order,
  Product,
  StoreSettings,
} from "@/types";

export type AdminTabKey =
  | "produits"
  | "collections"
  | "commandes"
  | "rendez-vous"
  | "messages"
  | "parametres";

export interface AdminDashboardClientProps {
  session: AdminSession;
  dataSource: DataSourceKind;
  initialTab: AdminTabKey;
  initialProducts: Product[];
  initialCategories: Category[];
  initialCollections: Collection[];
  initialOrders: Order[];
  initialAppointments: Appointment[];
  initialMessages: ContactMessage[];
  initialSettings: StoreSettings;
}

interface NavItem {
  id: AdminTabKey;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

const NAV_ITEMS: readonly NavItem[] = [
  { id: "produits", label: "Produits", icon: Package },
  { id: "collections", label: "Collections", icon: Layers },
  { id: "commandes", label: "Commandes", icon: ShoppingBag },
  { id: "rendez-vous", label: "Rendez-vous", icon: Calendar },
  { id: "messages", label: "Messages", icon: Mail },
  { id: "parametres", label: "Paramètres", icon: Settings },
] as const;

export function AdminDashboardClient({
  session,
  dataSource,
  initialTab,
  initialProducts,
  initialCategories,
  initialCollections,
  initialOrders,
  initialAppointments,
  initialMessages,
  initialSettings,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTabKey>(initialTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [collections, setCollections] = useState<Collection[]>(initialCollections);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [appointments, setAppointments] = useState<Appointment[]>(initialAppointments);
  const [messages, setMessages] = useState<ContactMessage[]>(initialMessages);
  const [settings, setSettings] = useState<StoreSettings>(initialSettings);

  const kpis = useMemo(
    () => ({
      activeProducts: products.filter((p) => p.isActive).length,
      totalProducts: products.length,
      pendingOrders: orders.filter(
        (o) => o.status === "pending" || o.status === "whatsapp_sent"
      ).length,
      totalOrders: orders.length,
      pendingAppointments: appointments.filter((a) => a.status === "pending").length,
      totalAppointments: appointments.length,
      unreadMessages: messages.filter((m) => !m.isRead && !m.isArchived).length,
      totalMessages: messages.length,
    }),
    [products, orders, appointments, messages]
  );

  function selectTab(tab: AdminTabKey) {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.replaceState({}, "", url.toString());
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch(API_ROUTES.auth.logout, { method: "POST" });
      router.refresh();
    } catch {
      setLoggingOut(false);
    }
  }

  function getBadgeCount(tab: AdminTabKey): number | null {
    if (tab === "commandes" && kpis.pendingOrders > 0) return kpis.pendingOrders;
    if (tab === "rendez-vous" && kpis.pendingAppointments > 0) {
      return kpis.pendingAppointments;
    }
    if (tab === "messages" && kpis.unreadMessages > 0) return kpis.unreadMessages;
    return null;
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="border-b border-border px-6 py-6">
          <Link
            href={ROUTES.home}
            className="inline-flex focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brass"
          >
            <BrandLogo variant="dark" size="sm" showSubtitle />
          </Link>

          <div className="mt-4">
            <Badge
              variant="status"
              tone={dataSource === "supabase" ? "success" : "brass"}
              dot
            >
              {dataSource === "supabase" ? "Supabase Live" : "Mode Démo JSON"}
            </Badge>
          </div>
        </div>

        <nav aria-label="Navigation administration" className="space-y-1 p-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const count = getBadgeCount(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex w-full items-center justify-between border px-4 py-3 text-left font-sans text-[11.5px] font-medium uppercase tracking-[0.15em] transition-colors",
                  isActive
                    ? "border-obsidian bg-obsidian text-alabaster"
                    : "border-transparent text-taupe hover:border-border hover:bg-cream hover:text-obsidian"
                )}
              >
                <span className="inline-flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {count !== null && (
                  <span
                    className={cn(
                      "inline-flex h-5 min-w-[20px] items-center justify-center px-1.5 font-mono text-[10px]",
                      isActive
                        ? "bg-brass text-ivory"
                        : "bg-brass-soft text-brass-dark"
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-border p-4">
        <div className="border border-border bg-cream/60 px-3.5 py-2.5">
          <p className="truncate font-sans text-[12.5px] font-medium text-obsidian">
            {session.name}
          </p>
          <p className="truncate font-sans text-[11px] text-taupe">
            {session.email}
          </p>
        </div>

        <Link
          href={ROUTES.home}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 w-full items-center justify-center gap-2 border border-border bg-ivory font-sans text-[11px] font-medium uppercase tracking-[0.15em] text-obsidian transition-colors hover:border-obsidian hover:bg-obsidian hover:text-alabaster"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          Voir la boutique
        </Link>

        <Button
          variant="ghost"
          size="sm"
          fullWidth
          loading={loggingOut}
          onClick={handleLogout}
          leftIcon={<LogOut className="h-3.5 w-3.5" />}
        >
          Déconnexion
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-alabaster text-obsidian">
      <div className="flex min-h-dvh">
        {/* Sidebar fixe desktop */}
        <aside className="hidden w-[272px] shrink-0 border-r border-border bg-ivory lg:sticky lg:top-0 lg:block lg:h-dvh">
          {sidebarContent}
        </aside>

        {/* Contenu principal */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Header mobile & tablette */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-ivory/95 px-4 py-3.5 backdrop-blur-sm lg:hidden">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Ouvrir le menu d'administration"
                className="inline-flex h-10 w-10 items-center justify-center border border-border bg-cream/60 text-obsidian hover:border-obsidian"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>
              <BrandLogo variant="compact" size="sm" />
              <span className="font-serif text-lg text-obsidian">Admin</span>
            </div>

            <div className="flex items-center gap-2">
              <Badge
                variant="status"
                tone={dataSource === "supabase" ? "success" : "brass"}
                dot
              >
                {dataSource === "supabase" ? "Live" : "Démo"}
              </Badge>
              <Link
                href={ROUTES.home}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Voir la boutique"
                className="inline-flex h-9 w-9 items-center justify-center border border-border bg-ivory text-obsidian"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </header>

          {/* Bandeau mode démo honnête */}
          {dataSource === "demo" && (
            <div className="border-b border-brass/30 bg-brass-soft/50 px-5 py-2.5 text-[12px] text-obsidian sm:px-8">
              <span className="font-sans text-[10px] font-medium uppercase tracking-[0.16em] text-brass-dark">
                Mode Démo JSON :{" "}
              </span>
              Les modifications sont persistées localement dans le magasin JSON de
              démonstration. Connectez Supabase pour la mise en production.
            </div>
          )}

          {/* Zone principale */}
          <main className="mx-auto w-full max-w-[1380px] flex-1 space-y-8 px-4 py-6 sm:px-8 sm:py-8">
            {/* KPIs synthétiques */}
            <section aria-label="Indicateurs clés" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              <button
                type="button"
                onClick={() => selectTab("produits")}
                className={cn(
                  "flex flex-col items-start border bg-ivory p-4 text-left transition-colors hover:border-obsidian sm:p-5",
                  activeTab === "produits" ? "border-brass" : "border-border"
                )}
              >
                <span className="inline-flex items-center gap-2 font-sans text-[10px] font-medium uppercase tracking-[0.16em] text-taupe">
                  <Package className="h-3.5 w-3.5 text-brass" aria-hidden="true" />
                  Produits actifs
                </span>
                <span className="mt-2 font-serif text-[2rem] leading-none text-obsidian">
                  {kpis.activeProducts}
                </span>
                <span className="mt-1.5 font-sans text-[11.5px] text-taupe">
                  sur {kpis.totalProducts} au catalogue
                </span>
              </button>

              <button
                type="button"
                onClick={() => selectTab("commandes")}
                className={cn(
                  "flex flex-col items-start border bg-ivory p-4 text-left transition-colors hover:border-obsidian sm:p-5",
                  activeTab === "commandes" ? "border-brass" : "border-border"
                )}
              >
                <span className="inline-flex items-center gap-2 font-sans text-[10px] font-medium uppercase tracking-[0.16em] text-taupe">
                  <ShoppingBag className="h-3.5 w-3.5 text-brass" aria-hidden="true" />
                  Commandes en attente
                </span>
                <span className="mt-2 font-serif text-[2rem] leading-none text-obsidian">
                  {kpis.pendingOrders}
                </span>
                <span className="mt-1.5 font-sans text-[11.5px] text-taupe">
                  sur {kpis.totalOrders} au total
                </span>
              </button>

              <button
                type="button"
                onClick={() => selectTab("rendez-vous")}
                className={cn(
                  "flex flex-col items-start border bg-ivory p-4 text-left transition-colors hover:border-obsidian sm:p-5",
                  activeTab === "rendez-vous" ? "border-brass" : "border-border"
                )}
              >
                <span className="inline-flex items-center gap-2 font-sans text-[10px] font-medium uppercase tracking-[0.16em] text-taupe">
                  <Calendar className="h-3.5 w-3.5 text-brass" aria-hidden="true" />
                  RDV à valider
                </span>
                <span className="mt-2 font-serif text-[2rem] leading-none text-obsidian">
                  {kpis.pendingAppointments}
                </span>
                <span className="mt-1.5 font-sans text-[11.5px] text-taupe">
                  sur {kpis.totalAppointments} demande(s)
                </span>
              </button>

              <button
                type="button"
                onClick={() => selectTab("messages")}
                className={cn(
                  "flex flex-col items-start border bg-ivory p-4 text-left transition-colors hover:border-obsidian sm:p-5",
                  activeTab === "messages" ? "border-brass" : "border-border"
                )}
              >
                <span className="inline-flex items-center gap-2 font-sans text-[10px] font-medium uppercase tracking-[0.16em] text-taupe">
                  <Mail className="h-3.5 w-3.5 text-brass" aria-hidden="true" />
                  Messages
                </span>
                <span className="mt-2 font-serif text-[2rem] leading-none text-obsidian">
                  {kpis.totalMessages}
                </span>
                <span className="mt-1.5 font-sans text-[11.5px] text-taupe">
                  {kpis.unreadMessages} non lu(s)
                </span>
              </button>
            </section>

            {/* Contenu de l'onglet actif */}
            <section className="pb-12">
              {activeTab === "produits" && (
                <AdminProductsTab
                  products={products}
                  categories={initialCategories}
                  collections={collections}
                  defaultCurrency={settings.currency}
                  onProductsChange={setProducts}
                />
              )}

              {activeTab === "collections" && (
                <AdminCollectionsTab
                  collections={collections}
                  onCollectionsChange={setCollections}
                />
              )}

              {activeTab === "commandes" && (
                <AdminOrdersTab
                  orders={orders}
                  onOrdersChange={setOrders}
                />
              )}

              {activeTab === "rendez-vous" && (
                <AdminAppointmentsTab
                  appointments={appointments}
                  products={products}
                  onAppointmentsChange={setAppointments}
                />
              )}

              {activeTab === "messages" && (
                <AdminMessagesTab
                  messages={messages}
                  onMessagesChange={setMessages}
                />
              )}

              {activeTab === "parametres" && (
                <AdminSettingsTab
                  settings={settings}
                  onSettingsChange={setSettings}
                />
              )}
            </section>
          </main>
        </div>
      </div>

      {/* Menu latéral mobile */}
      <Drawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        side="left"
        size="sm"
        title="Administration"
        subtitle={settings.name}
        contentClassName="p-0"
      >
        {sidebarContent}
      </Drawer>
    </div>
  );
}
