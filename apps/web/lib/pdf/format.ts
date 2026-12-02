import Decimal from "decimal.js"

export const decimal = (value: string | number) => new Decimal(value).toFixed(2)
export const currency = (value: string | number) =>
  `₹${new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(new Decimal(value).toNumber())}`
export function pdfFilename(number: string) {
  return `${number.replace(/[^a-zA-Z0-9_-]/g, "-")}.pdf`
}

const ones = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
]
const tens = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
]
function words(n: number): string {
  if (n < 20) return ones[n]!
  if (n < 100) return `${tens[Math.floor(n / 10)]} ${ones[n % 10]}`.trim()
  if (n < 1000)
    return `${ones[Math.floor(n / 100)]} Hundred ${words(n % 100)}`.trim()
  for (const [scale, label] of [
    [10000000, "Crore"],
    [100000, "Lakh"],
    [1000, "Thousand"],
  ] as const) {
    if (n >= scale)
      return `${words(Math.floor(n / scale))} ${label} ${words(n % scale)}`.trim()
  }
  return ""
}
export function amountInWords(value: string | number) {
  const amount = new Decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
  const whole = amount.floor().toNumber(),
    paise = amount.minus(whole).mul(100).toNumber()
  return `Rupees ${words(whole) || "Zero"}${paise ? ` and ${words(paise)} Paise` : ""} Only`
}
