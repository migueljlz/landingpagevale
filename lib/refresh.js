import { revalidatePath, revalidateTag } from "next/cache";
import { PUBLIC_TAG } from "./publicData";

// Las páginas públicas se guardan ya generadas 5 minutos. Tras un cambio en el admin o una
// sincronización se marcan como viejas para que la próxima visita ya vea los datos nuevos.
export function refreshPublicPages() {
  try {
    revalidateTag(PUBLIC_TAG, { expire: 0 });
    revalidatePath("/", "layout");
  } catch {
    /* fuera de una petición (p. ej. un script) no hay nada que refrescar */
  }
}
