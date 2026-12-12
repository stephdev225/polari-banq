"use client";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Empty, useRpc, useToast } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmtDateTime } from "@/lib/format";

export default function NotifsClient({ items }) {
  const router = useRouter();
  const toast = useToast();
  const { run } = useRpc();
  const sb = supabaseBrowser();
  const nonLues = items.filter((n) => !n.lu).length;

  const ouvrir = async (n) => {
    if (!n.lu) await sb.from("notifications").update({ lu: true }).eq("id", n.id);
    if (n.lien) router.push(n.lien); else router.refresh();
  };
  const supprimer = async (n) => {
    const { error } = await sb.from("notifications").delete().eq("id", n.id);
    if (error) return toast(error.message, "err");
    router.refresh();
  };

  return (
    <section className="card">
      <div className="card-head">
        <span className="small muted">{nonLues ? `${nonLues} non lue${nonLues > 1 ? "s" : ""}` : "Tout est lu"}</span>
        {nonLues > 0 && <button className="btn ghost sm" onClick={() => run("marquer_tout_lu", {}, { success: "Toutes les notifications sont lues" })}><Icon name="check" size={15} />Tout marquer comme lu</button>}
      </div>
      {!items.length ? <Empty icon="cloche" title="Aucune notification" /> : (
        <div className="list">
          {items.map((n) => (
            <div key={n.id} className="list-item" style={{ alignItems: "flex-start" }}>
              <span className={`pastille sm ${n.lu ? "" : "brand"}`}><Icon name={/sécurité|NIP|carte/i.test(n.titre) ? "bouclier" : /Interac/i.test(n.titre) ? "courriel" : /importante|refusé/i.test(n.titre) ? "alerte" : "cloche"} size={16} /></span>
              <button className="info" style={{ textAlign: "left" }} onClick={() => ouvrir(n)}>
                <strong style={{ whiteSpace: "normal" }}>{n.titre}{!n.lu && <span className="chip ok" style={{ marginLeft: 8 }}>Nouveau</span>}</strong>
                <span className="small muted" style={{ whiteSpace: "normal" }}>{n.message}</span>
                <span className="xs muted">{fmtDateTime(n.created_at)}</span>
              </button>
              <button className="btn ghost xs" onClick={() => supprimer(n)} aria-label="Supprimer la notification"><Icon name="poubelle" size={14} /></button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
