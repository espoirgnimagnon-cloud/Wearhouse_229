"use client";

import { Ruler } from "lucide-react";
import { Modal } from "@/components/ui";
import { FIT_LABELS } from "@/lib/constants";
import type { GarmentFit } from "@/types";

export interface SizeGuideModalProps {
  open: boolean;
  onClose: () => void;
  fit?: GarmentFit;
}

const TEE_SIZE_TABLE = [
  { code: "L", chest: "112", shoulder: "49", length: "72" },
  { code: "XL", chest: "118", shoulder: "51", length: "74" },
  { code: "2XL", chest: "124", shoulder: "53", length: "76" },
] as const;

const PANTS_SIZE_TABLE = [
  { code: "34", waist: "68", hip: "98", length: "102" },
  { code: "36", waist: "72", hip: "102", length: "103" },
  { code: "38", waist: "76", hip: "106", length: "104" },
  { code: "40", waist: "80", hip: "110", length: "106" },
] as const;

export function SizeGuideModal({
  open,
  onClose,
  fit = "relaxed",
}: SizeGuideModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Guide des tailles"
      description="Mesures indicatives en centimètres (cm) pour les t-shirts vintage (L à 2XL) et pantalons baggy (34 à 40) WEARHOUSE_229."
      size="lg"
    >
      <div className="space-y-6">
        <div className="flex items-start gap-3 border border-border bg-cream/60 p-4">
          <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-brass-dark" strokeWidth={1.6} aria-hidden="true" />
          <div className="text-[13px] leading-relaxed text-obsidian">
            <p className="font-medium">
              Coupe de cette pièce : {FIT_LABELS[fit]}
            </p>
            <p className="mt-1 text-taupe">
              Nos t-shirts démarrent au <strong>L</strong> jusqu’au <strong>2XL</strong> (pas de S ni M). Nos pantalons baggy sont disponibles du <strong>34</strong> au <strong>40</strong>. En cas de doute, écrivez-nous sur WhatsApp avant de valider.
            </p>
          </div>
        </div>

        {/* T-shirts */}
        <div className="space-y-2">
          <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-obsidian">
            T-shirts Vintage &amp; Sport (L – 2XL)
          </p>
          <div className="overflow-x-auto border border-border bg-ivory">
            <table className="w-full min-w-[420px] border-collapse text-left font-sans text-[12.5px]">
              <thead>
                <tr className="border-b border-border bg-cream/70 text-[10.5px] uppercase tracking-[0.14em] text-taupe">
                  <th className="px-4 py-3 font-medium">Taille</th>
                  <th className="px-4 py-3 font-medium">Poitrine (cm)</th>
                  <th className="px-4 py-3 font-medium">Épaules (cm)</th>
                  <th className="px-4 py-3 font-medium">Longueur (cm)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {TEE_SIZE_TABLE.map((row) => (
                  <tr key={row.code} className="hover:bg-cream/35">
                    <td className="px-4 py-3 font-semibold text-obsidian">{row.code}</td>
                    <td className="px-4 py-3 text-taupe">{row.chest}</td>
                    <td className="px-4 py-3 text-taupe">{row.shoulder}</td>
                    <td className="px-4 py-3 text-taupe">{row.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pantalons */}
        <div className="space-y-2">
          <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-obsidian">
            Pantalons Baggy (34 – 40)
          </p>
          <div className="overflow-x-auto border border-border bg-ivory">
            <table className="w-full min-w-[420px] border-collapse text-left font-sans text-[12.5px]">
              <thead>
                <tr className="border-b border-border bg-cream/70 text-[10.5px] uppercase tracking-[0.14em] text-taupe">
                  <th className="px-4 py-3 font-medium">Taille</th>
                  <th className="px-4 py-3 font-medium">Tour de taille (cm)</th>
                  <th className="px-4 py-3 font-medium">Hanches (cm)</th>
                  <th className="px-4 py-3 font-medium">Longueur (cm)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {PANTS_SIZE_TABLE.map((row) => (
                  <tr key={row.code} className="hover:bg-cream/35">
                    <td className="px-4 py-3 font-semibold text-obsidian">{row.code}</td>
                    <td className="px-4 py-3 text-taupe">{row.waist}</td>
                    <td className="px-4 py-3 text-taupe">{row.hip}</td>
                    <td className="px-4 py-3 text-taupe">{row.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 text-[12.5px] leading-relaxed text-taupe sm:grid-cols-3">
          <div className="border-t border-border pt-3">
            <p className="font-medium text-obsidian">Poitrine</p>
            <p className="mt-1">Mesurez horizontalement à l’endroit le plus fort, mètre ruban souple.</p>
          </div>
          <div className="border-t border-border pt-3">
            <p className="font-medium text-obsidian">Tour de taille</p>
            <p className="mt-1">À la hauteur où vous portez votre baggy, sans serrer.</p>
          </div>
          <div className="border-t border-border pt-3">
            <p className="font-medium text-obsidian">Conseil WhatsApp</p>
            <p className="mt-1">Donnez-nous votre taille habituelle : on vous confirme la coupe exacte.</p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
