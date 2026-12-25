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

const SIZE_TABLE = [
  { code: "XS", chest: "86 – 90", waist: "70 – 74", hip: "88 – 92", shoulder: "42", length: "67" },
  { code: "S", chest: "91 – 95", waist: "75 – 79", hip: "93 – 97", shoulder: "44", length: "69" },
  { code: "M", chest: "96 – 100", waist: "80 – 84", hip: "98 – 102", shoulder: "46", length: "71" },
  { code: "L", chest: "101 – 106", waist: "85 – 90", hip: "103 – 108", shoulder: "48", length: "73" },
  { code: "XL", chest: "107 – 112", waist: "91 – 96", hip: "109 – 114", shoulder: "50", length: "75" },
  { code: "XXL", chest: "113 – 118", waist: "97 – 102", hip: "115 – 120", shoulder: "52", length: "77" },
] as const;

export function SizeGuideModal({
  open,
  onClose,
  fit = "tailored",
}: SizeGuideModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Guide des tailles"
      description="Mesures indicatives en centimètres (cm) pour les t-shirts vintage et pantalons baggy Wearhouse_229."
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
              Nos patrons sont calibrés à l’atelier avec un aplomb naturel. Entre deux tailles, nous recommandons la taille supérieure pour un porté plus fluide ou une superposition sur maille épaisse.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto border border-border bg-ivory">
          <table className="w-full min-w-[520px] border-collapse text-left font-sans text-[12.5px]">
            <thead>
              <tr className="border-b border-border bg-cream/70 text-[10.5px] uppercase tracking-[0.14em] text-taupe">
                <th className="px-4 py-3 font-medium">Taille</th>
                <th className="px-4 py-3 font-medium">Poitrine (cm)</th>
                <th className="px-4 py-3 font-medium">Taille (cm)</th>
                <th className="px-4 py-3 font-medium">Hanches (cm)</th>
                <th className="px-4 py-3 font-medium">Épaules (cm)</th>
                <th className="px-4 py-3 font-medium">Longueur dos (cm)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {SIZE_TABLE.map((row) => (
                <tr key={row.code} className="hover:bg-cream/35">
                  <td className="px-4 py-3 font-semibold text-obsidian">{row.code}</td>
                  <td className="px-4 py-3 text-taupe">{row.chest}</td>
                  <td className="px-4 py-3 text-taupe">{row.waist}</td>
                  <td className="px-4 py-3 text-taupe">{row.hip}</td>
                  <td className="px-4 py-3 text-taupe">{row.shoulder}</td>
                  <td className="px-4 py-3 text-taupe">{row.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 gap-4 text-[12.5px] leading-relaxed text-taupe sm:grid-cols-3">
          <div className="border-t border-border pt-3">
            <p className="font-medium text-obsidian">Poitrine</p>
            <p className="mt-1">Mesurez horizontalement à l’endroit le plus fort, mètre ruban souple.</p>
          </div>
          <div className="border-t border-border pt-3">
            <p className="font-medium text-obsidian">Taille</p>
            <p className="mt-1">À la hauteur naturelle de la taille, sans serrer.</p>
          </div>
          <div className="border-t border-border pt-3">
            <p className="font-medium text-obsidian">Retouches</p>
            <p className="mt-1">Prise de mesures et ajustements réalisés sur rendez-vous à l’atelier.</p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
