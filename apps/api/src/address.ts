import { z } from 'zod';
import { optionalText, required } from './validation.ts';

export const provinces = ['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT'];
export const states = ['AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME',
  'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN',
  'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'];
const countryNames = { CA: 'Canada', US: 'USA' };

export const addressInput = z.object({
  street1: required(120), street2: optionalText(60), city: required(80),
  region: z.string().trim().toUpperCase(), postalCode: z.string().trim().toUpperCase(),
}).strict().transform((input, context) => {
  const country = provinces.includes(input.region) ? 'CA' : states.includes(input.region) ? 'US' : '';
  if (!country) {
    context.addIssue({ code: 'custom', path: ['region'], message: 'Choose a province or state' });
    return z.NEVER;
  }
  const canadian = /^([A-Z]\d[A-Z])\s?-?(\d[A-Z]\d)$/.exec(input.postalCode);
  const postalCode = country === 'CA' ? canadian && `${canadian[1]} ${canadian[2]}` : /^\d{5}(-\d{4})?$/.test(input.postalCode) && input.postalCode;
  if (!postalCode) {
    context.addIssue({ code: 'custom', path: ['postalCode'], message: country === 'CA' ? 'Enter a postal code like A1A 1A1' : 'Enter a ZIP code like 12345' });
    return z.NEVER;
  }
  return { ...input, postalCode, country };
});
export type Address = z.output<typeof addressInput>;
export const homeInput = addressInput;
export type HomeAddress = Address;

export function formatAddress(home: Address) {
  const street = [home.street1, home.street2].filter(Boolean).join(', ');
  return [street, home.city, `${home.region} ${home.postalCode}`, countryNames[home.country as keyof typeof countryNames] ?? home.country]
    .filter((part) => part.trim()).join(', ');
}

export function homeName(alias: string, city: string, taken: string[]) {
  const base = `${alias} · ${city}`;
  if (!taken.includes(base)) return base;
  let index = 2;
  while (taken.includes(`${base} ${index}`)) index += 1;
  return `${base} ${index}`;
}
