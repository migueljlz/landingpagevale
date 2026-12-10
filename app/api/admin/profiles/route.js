import { isAdmin } from "@/lib/auth";
import { createProfile } from "@/lib/store";
import { cleanProfile } from "@/lib/validate";
import { refreshPublicPages } from "@/lib/refresh";

export async function POST(req) {
  if (!(await isAdmin())) return Response.json({ error: "No autorizado" }, { status: 401 });
  try {
    const profile = await createProfile(cleanProfile(await req.json()));
    refreshPublicPages();
    return Response.json(profile);
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}
