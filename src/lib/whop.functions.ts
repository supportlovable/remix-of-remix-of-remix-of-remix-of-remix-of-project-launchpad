import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createWhopCheckout, ensureWhopDomain, whopPaymentState } from "./whop.server";

const startSchema = z.object({
  idToken: z.string().min(20).max(12000),
  txId: z.string().min(1),
  reference: z.string().min(1),
  planName: z.string().min(1),
  amount: z.number().positive(),
  currency: z.string().min(3).max(3),
  email: z.string().email().optional(),
  /** The site the buyer is on, so Google Pay / Apple Pay redirects come back to the live domain. */
  origin: z.string().url().max(200).optional(),
});

function safeOrigin(value: string | undefined) {
  if (!value) return null;
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" && u.hostname !== "localhost") return null;
    return u.origin;
  } catch {
    return null;
  }
}

/** Starts a Whop card / Apple Pay / Google Pay checkout for a transaction. */
export const startWhopCheckout = createServerFn({ method: "POST" })
  .inputValidator((data) => startSchema.parse(data))
  .handler(async ({ data }) => {
    const origin = safeOrigin(data.origin) ?? process.env["SITE_URL"] ?? "https://movie-max.site";
    try {
      const { loadCardOrder } = await import('./whop-card.server');
      const { order } = await loadCardOrder(data.idToken, data.txId);
      const session = await createWhopCheckout({
        txId: data.txId,
        reference: String(order['reference'] ?? data.txId),
        planName: String(order['plan_name'] ?? 'Membership'),
        amount: Number(order['amount']),
        currency: String(order['currency']),
        ...(data.email ? { email: data.email } : {}),
        redirectUrl: `${origin}/pay/${data.txId}?whop=return`,
      });
      if (order['database_card_order']) {
        const { putRecord } = await import('./record-store.server');
        const { cardOrderId } = await import('./card-order-record');
        await putRecord(cardOrderId(data.txId), String(order['user_id']), { ...order, internal_reference: session.id }, { token: data.idToken });
      }
      return {
        ok: true as const,
        sessionId: session.id,
        purchaseUrl: session.purchase_url ?? null,
        message: "",
      };
    } catch (err) {
      console.error("[whop] checkout failed", err);
      return {
        ok: false as const,
        sessionId: "",
        purchaseUrl: null,
        message: err instanceof Error ? err.message : "Card payment could not start.",
      };
    }
  });

/** Asks Whop whether this transaction has been paid. */
export const checkWhopPayment = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({ txId: z.string().min(1), sessionId: z.string().max(200).optional() }).parse(data),
  )
  .handler(async ({ data }) => {
    try {
      const r = await whopPaymentState(data.txId, data.sessionId);
      return { paid: r.state === "paid", failed: r.state === "failed", paymentId: r.paymentId, message: r.message };
    } catch (err) {
      console.error("[whop] payment check failed", err);
      return { paid: false, failed: false, paymentId: null, message: "Waiting for payment" };
    }
  });

/** Registers the buyer's site with Whop so Apple Pay / Google Pay buttons can show on it. */
export const prepareWhopWallets = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ origin: z.string().url().max(200) }).parse(data))
  .handler(async ({ data }) => {
    const host = new URL(data.origin).hostname.toLowerCase();
    if (host === "localhost" || !host.includes(".")) return { state: "skipped" };
    try {
      return { state: await ensureWhopDomain(host) };
    } catch (err) {
      console.error("[whop] domain setup failed", err);
      return { state: "error" };
    }
  });
