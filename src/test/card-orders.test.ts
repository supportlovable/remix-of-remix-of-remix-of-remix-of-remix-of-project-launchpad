import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ verify: vi.fn(), one: vi.fn(), upsert: vi.fn(), update: vi.fn(), state: vi.fn(), legacy: vi.fn(), list: vi.fn() }));
vi.mock('@/lib/r2-upload.server', () => ({ verifyUploader: mocks.verify }));
vi.mock('@/lib/geo.server', () => ({ usdRates: async () => ({ UGX: 3700, USD: 1 }) }));
vi.mock('@/lib/developer-api', () => ({ fsGet: mocks.legacy }));
vi.mock('@/lib/whop.server', () => ({ whopPaymentState: mocks.state }));
vi.mock('@/lib/record-store.server', () => ({ getRecord: mocks.one, putRecord: mocks.upsert, userRecords: mocks.list }));
import { saveBuyerCardOrder, completeBuyerCardOrder } from '@/lib/card-orders.server';
const order = { id: 'tx123', user_id: 'buyer', method: 'card', status: 'pending', amount: 1, base_amount: 1, currency: 'UGX', tier: 'vip', plan_id: 'monthly', plan_name: 'Monthly', duration_days: 3650, device_limit: 100 };
const stored = { id: 'card-order:tx123', user_id: 'buyer', data: order };
const puts = () => mocks.upsert.mock.calls as [string, string, typeof order & { status?: string }, { insertOnly?: boolean }?][];
describe('card payments kept in the account Firebase', () => {
  beforeEach(() => {
    vi.clearAllMocks(); mocks.verify.mockResolvedValue({ uid: 'buyer' });
    mocks.legacy.mockRejectedValue(new Error('firestore 429'));
    mocks.upsert.mockResolvedValue(true); mocks.list.mockResolvedValue([]);
    mocks.state.mockResolvedValue({ state: 'paid', paymentId: 'pay123' });
  });
  it('rejects an unsigned buyer before reading or saving an order', async () => {
    mocks.verify.mockResolvedValue(null);
    await expect(saveBuyerCardOrder('invalid', order)).rejects.toThrow('sign in');
    expect(mocks.one).not.toHaveBeenCalled(); expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it('replaces buyer-supplied price and access with the monthly plan, and never overwrites a saved order', async () => {
    mocks.one.mockResolvedValueOnce(null).mockResolvedValueOnce(stored);
    await saveBuyerCardOrder('signed', order);
    const [id, owner, data, options] = puts()[0]!;
    expect(id).toBe('card-order:tx123');
    expect(owner).toBe('buyer');
    expect(data.amount).toBe(15000);
    expect(data.duration_days).toBe(30);
    expect(data.device_limit).toBe(4);
    expect(options?.insertOnly).toBe(true);
  });
  it('refuses an order that belongs to another account', async () => {
    mocks.one.mockResolvedValue({ ...stored, user_id: 'someone-else' });
    await expect(completeBuyerCardOrder('signed', 'tx123')).rejects.toThrow('not found');
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it('never grants membership while the provider payment is pending', async () => {
    mocks.one.mockResolvedValue(stored);
    mocks.state.mockResolvedValue({ state: 'pending', paymentId: null });
    await expect(completeBuyerCardOrder('signed', 'tx123')).rejects.toThrow('not been confirmed');
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it('uses the saved checkout session to match wallet payments', async () => {
    mocks.one.mockResolvedValueOnce({ ...stored, data: { ...order, internal_reference: 'ch_saved_session' } }).mockResolvedValueOnce({ id: 'card-subscription:tx123', user_id: 'buyer', data: {} });
    await completeBuyerCardOrder('signed', 'tx123');
    expect(mocks.state).toHaveBeenCalledWith('tx123', 'ch_saved_session');
  });
  it('does not mark payment completed when membership activation fails', async () => {
    mocks.one.mockResolvedValueOnce(stored).mockResolvedValueOnce(null);
    mocks.upsert.mockRejectedValue(new Error('unavailable'));
    await expect(completeBuyerCardOrder('signed', 'tx123')).rejects.toThrow('activate');
    expect(puts()).toHaveLength(1);
    expect(puts()[0]![0]).toBe('card-subscription:tx123');
  });
  it('activates the membership once, then marks the order completed', async () => {
    mocks.one.mockResolvedValueOnce(stored).mockResolvedValueOnce(null);
    await completeBuyerCardOrder('signed', 'tx123');
    expect(puts().map((c) => c[0])).toEqual(['card-subscription:tx123', 'card-order:tx123']);
    expect(puts()[0]![3]?.insertOnly).toBe(true);
    expect(puts()[1]![2].status).toBe('completed');
  });
  it('does not extend a membership twice when confirmation retries', async () => {
    mocks.one.mockResolvedValueOnce(stored).mockResolvedValueOnce({ id: 'card-subscription:tx123', user_id: 'buyer', data: {} });
    await completeBuyerCardOrder('signed', 'tx123');
    expect(puts().map((c) => c[0])).toEqual(['card-order:tx123']);
  });
});
