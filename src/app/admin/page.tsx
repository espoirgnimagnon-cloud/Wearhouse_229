import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminDashboardClient, type AdminTabKey } from "@/components/admin/AdminDashboardClient";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { getAdminSession } from "@/lib/auth/admin-session";
import { getAdminDemoHint, isSupabaseConfigured } from "@/lib/config";
import {
  getAppointments,
  getCategories,
  getCollections,
  getContactMessages,
  getOrders,
  getProducts,
  getStoreSettings,
} from "@/lib/data/repository";
import type { DataSourceKind } from "@/types";

export const metadata: Metadata = {
  title: "Administration",
  description: "Espace d'administration sécurisé WEARHOUSE_229.",
  robots: {
    index: false,
    follow: false,
  },
};

const VALID_TABS = new Set<AdminTabKey>([
  "produits",
  "collections",
  "commandes",
  "rendez-vous",
  "messages",
  "parametres",
]);

function resolveTab(raw: string | undefined): AdminTabKey {
  if (raw && VALID_TABS.has(raw as AdminTabKey)) {
    return raw as AdminTabKey;
  }
  return "produits";
}

function AdminLoadingFallback() {
  return (
    <div className="min-h-screen bg-alabaster px-6 py-12">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="h-10 w-64 mv-skeleton" />
        <div className="h-96 w-full mv-skeleton" />
      </div>
    </div>
  );
}

async function AdminPageContent({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await getAdminSession();
  const dataSource: DataSourceKind = isSupabaseConfigured() ? "supabase" : "demo";
  const settingsResult = await getStoreSettings();

  if (!session) {
    return (
      <AdminLoginForm
        demoHint={getAdminDemoHint()}
        dataSource={dataSource}
        storeName={settingsResult.data.name}
      />
    );
  }

  const sp = await searchParams;
  const initialTab = resolveTab(sp.tab);

  const [
    productsResult,
    categoriesResult,
    collectionsResult,
    ordersResult,
    appointmentsResult,
    messagesResult,
  ] = await Promise.all([
    getProducts({ includeInactive: true, page: 1, pageSize: 48 }),
    getCategories({ includeInactive: true }),
    getCollections({ includeInactive: true }),
    getOrders(),
    getAppointments(),
    getContactMessages(),
  ]);

  return (
    <AdminDashboardClient
      session={session}
      dataSource={productsResult.source}
      initialTab={initialTab}
      initialProducts={productsResult.data.items}
      initialCategories={categoriesResult.data}
      initialCollections={collectionsResult.data}
      initialOrders={ordersResult.data}
      initialAppointments={appointmentsResult.data}
      initialMessages={messagesResult.data}
      initialSettings={settingsResult.data}
    />
  );
}

export default function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense fallback={<AdminLoadingFallback />}>
      <AdminPageContent searchParams={searchParams} />
    </Suspense>
  );
}
