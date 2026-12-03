import type { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { idNumerikEVlefshme } from "@/lib/kerkesat";
import { shenoNjoftiminLexuar } from "@/lib/njoftimet";

export const dynamic = "force-dynamic";

const paCache = { "Cache-Control": "private, no-store", Vary: "Cookie" };

// ID-ja e njoftimit nuk mjafton: serveri kërkon marrësin nga sesioni.
export async function POST(_req: NextRequest, ctx: RouteContext<"/api/njoftimet/[id]/lexuar">) {
  const { id } = await ctx.params;
  if (!idNumerikEVlefshme(id)) {
    return Response.json({ error: "ID e njoftimit nuk është e vlefshme." }, { status: 400, headers: paCache });
  }
  try {
    const session = await getServerSession(authOptions);
    const githubId = session?.user?.id;
    if (!githubId || !/^\d+$/.test(githubId)) {
      return Response.json({ error: "Hyr me GitHub." }, { status: 401, headers: paCache });
    }

    const rezultati = await shenoNjoftiminLexuar(id, githubId);
    if (rezultati.rezultati === "fushe") {
      return Response.json({ error: "ID e njoftimit nuk është e vlefshme." }, { status: 400, headers: paCache });
    }
    if (rezultati.rezultati === "nuk_u_gjet") {
      return Response.json(
        { error: "Njoftimi nuk u gjet për këtë përdorues." },
        { status: 404, headers: paCache },
      );
    }
    return Response.json(
      { njoftim: rezultati.njoftim, mesazhi: "Njoftimi u shënua si i lexuar." },
      { headers: paCache },
    );
  } catch (error) {
    console.error("Njoftimi nuk u shënua si i lexuar.", error);
    return Response.json(
      { error: "Leximi nuk u ruajt. Njoftimi mbeti i palexuar." },
      { status: 503, headers: paCache },
    );
  }
}
