import type { NextRequest } from "next/server";
import { idNumerikEVlefshme, pranoKerkesen } from "@/lib/kerkesat";
import { profiliIm } from "@/lib/lejet";

const paCache = { "Cache-Control": "no-store" };
const mesazhet = {
  pranuar: "Pranimi u ruajt. Vendi u konfirmua dhe udhëtari mori njoftim.",
  tashme_pranuar: "Kërkesa ishte pranuar më parë. Vendet nuk ndryshuan.",
  pa_vende: "Nuk ka vende të lira. Kërkesa nuk u pranua.",
  ndaluar: "Vetëm shoferi pronar mund ta pranojë këtë kërkesë.",
  nuk_u_gjet: "Kërkesa nuk u gjet.",
  fushe: "ID e kërkesës nuk është e vlefshme.",
} as const;

const statuset = {
  pranuar: 200,
  tashme_pranuar: 200,
  pa_vende: 409,
  ndaluar: 403,
  nuk_u_gjet: 404,
  fushe: 400,
} as const;

// Java 12: hyrja validohet, përdoruesi vjen nga sesioni dhe pronari nga udhëtimi.
// Statusi dhe vendet mbrohen bashkë në funksionin prano_kerkesen.
export async function POST(_req: NextRequest, ctx: RouteContext<"/api/kerkesat/[id]/prano">) {
  const { id } = await ctx.params;

  // ID-ja e pavlefshme refuzohet para se të preket databaza.
  if (!idNumerikEVlefshme(id)) {
    return Response.json(
      { rezultati: "fushe", error: mesazhet.fushe },
      { status: 400, headers: paCache },
    );
  }

  try {
    const profili = await profiliIm();
    if (!profili) {
      return Response.json({ error: "Hyr me GitHub." }, { status: 401, headers: paCache });
    }

    const rezultati = await pranoKerkesen(id, profili.id);
    // Vetëm rezultatet e njohura janë sukses ose refuzim i qartë. Një vlerë e
    // papritur nga databaza nuk duhet të kthehet si 200.
    if (!(rezultati in statuset)) {
      console.error("Rezultat i papritur nga prano_kerkesen:", rezultati);
      return Response.json(
        { error: "Pranimi nuk u ruajt. Provo përsëri." },
        { status: 503, headers: paCache },
      );
    }
    return Response.json(
      { rezultati, mesazhi: mesazhet[rezultati] },
      { status: statuset[rezultati], headers: paCache },
    );
  } catch (error) {
    console.error("Pranimi nuk u ruajt.", error);
    return Response.json({ error: "Pranimi nuk u ruajt. Provo përsëri." }, { status: 503, headers: paCache });
  }
}
