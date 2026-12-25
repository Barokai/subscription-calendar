import { NextResponse } from "next/server";
import { parseEcbRates } from "@/lib/exchange-rates";

const ECB_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
/** New rates are published once per working day */
const CACHE_SECONDS = 6 * 60 * 60;

// Through the server, because browsers may not read the file directly. The ECB learns nothing about the user.
export async function GET() {
  try {
    const response = await fetch(ECB_URL, { next: { revalidate: CACHE_SECONDS }, signal: AbortSignal.timeout(8000) });
    const rates = response.ok ? parseEcbRates(await response.text()) : null;
    if (rates) {
      return NextResponse.json(rates);
    }
  } catch {
    // Not reachable
  }
  return NextResponse.json({ error: "No exchange rates" }, { status: 502 });
}
