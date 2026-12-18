import { countryFromPhone } from './countries';

export function mobileMoneyProvider(phone: string, currency: string): 'relworx' {
  const country = countryFromPhone(phone);
  const ugandaPhone = country?.code === 'UG';
  const ugandaCurrency = currency.toUpperCase() === 'UGX';
  if (ugandaPhone !== ugandaCurrency) throw new Error('The phone country must match the payment currency.');
  if (!ugandaPhone) throw new Error('Relworx mobile money is available only for Uganda. Please pay with card instead.');
  return 'relworx';
}

export function mobileMoneyStatusProvider(id: string, provider?: string): 'relworx' | 'pawapay' {
  if (provider === 'relworx' || provider === 'pawapay') return provider;
  return /^[0-9a-f-]{36}$/i.test(id) ? 'pawapay' : 'relworx';
}
export function validateUgandaAmount(amount: number) {
  if (!Number.isFinite(amount) || amount < 500 || amount > 5_000_000)
    throw new Error('Uganda mobile money amount must be UGX 500–5,000,000.');
}
