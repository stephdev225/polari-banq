"use client";
import Icon from "@/components/Icon";

export default function PrintButton() {
  return <button type="button" className="btn ghost sm" onClick={() => window.print()}><Icon name="imprimer" size={15} />Imprimer / PDF</button>;
}
