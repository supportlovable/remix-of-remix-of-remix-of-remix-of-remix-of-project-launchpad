import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/fdb", () => ({ fdb: {} }));
vi.mock("../lib/fdb", () => ({ fdb: {} }));
vi.mock('@/lib/firebase', () => ({ getFbAuth: () => ({ currentUser: { getIdToken: async () => 'test-token' } }) }));
vi.mock("@/lib/pawapay.functions", () => ({
  pawaPayDeposit: vi.fn(async () => ({ internal_reference: '11111111-1111-4111-8111-111111111111', status: 'pending' })),
  pawaPayDepositStatus: vi.fn(async () => ({ status: 'success', message: 'Payment received' })),
  pawaPayPayoutStatus: vi.fn(),
}));

import { primeSetting } from "@/lib/app-settings";
import { PAYMENT_KEEPALIVE_MS, paymentBackend, relworx } from "@/lib/relworx";
import { pawaPayDeposit, pawaPayDepositStatus } from "@/lib/pawapay.functions";

afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe('Uganda customer checkout', () => {
  it('uses Relworx initiation and confirmation without calling pawaPay', async () => {
    const reference = '11111111-1111-4111-8111-111111111111';
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => new Response(JSON.stringify(init.method === 'POST' ? { internal_reference: reference, status: 'pending' } : { status: 'success' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await relworx.deposit({ msisdn: '0701345672', amount: 500, currency: 'UGX', reference: 'checkout-test' });
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/api/deposit'), expect.objectContaining({ method: 'POST', body: JSON.stringify({ msisdn: '+256701345672', amount: 500, currency: 'UGX', reference: 'checkout-test', description: 'MOVIEMAX subscription' }) }));
    expect(await relworx.requestStatus(result.internal_reference, 'deposits', 'relworx')).toMatchObject({ status: 'success' });
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/api/request-status?internal_reference=' + reference), expect.objectContaining({ method: 'GET' }));
    expect(pawaPayDeposit).not.toHaveBeenCalled();
    expect(pawaPayDepositStatus).not.toHaveBeenCalled();
  });
});

describe("payment backend", () => {
  it("accepts a newly deployed Railway backend", () => {
    primeSetting("payment", { backend_url: "https://moviemax-new.up.railway.app/" });
    expect(paymentBackend()).toBe("https://moviemax-new.up.railway.app");
    primeSetting("payment", {});
  });
  it("uses the Nexus backend by default", () => {
    expect(paymentBackend()).toBe("https://function-bun-production-3a2e5d3d.up.railway.app");
  });

  it("ignores an old Railway backend saved in settings", () => {
    primeSetting("payment", { backend_url: "https://function-bun-production-ab6c.up.railway.app" });
    expect(paymentBackend()).toBe("https://function-bun-production-3a2e5d3d.up.railway.app");
  });

  it("replaces payment.bonto.run even when saved in settings", () => {
    primeSetting("payment", { backend_url: "https://payment.bonto.run/" });
    expect(paymentBackend()).toBe("https://function-bun-production-3a2e5d3d.up.railway.app");
  });

  it("pings the backend every 3 seconds", () => {
    expect(PAYMENT_KEEPALIVE_MS).toBe(3000);
  });
});

describe("retired Totalum backend", () => {
  it("is replaced even when saved in settings", () => {
    primeSetting("payment", { backend_url: "https://relworx-payments.totalum-project.com" });
    expect(paymentBackend()).toBe("https://function-bun-production-3a2e5d3d.up.railway.app");
  });
});
