import test from "node:test"
import assert from "node:assert/strict"
import { totals } from "./invoice.ts"

const item = {
  title: "Liners",
  description: "",
  hsn: "39201012",
  quantity: "1.25",
  unit: "Kgs",
  unit_price: "100.01",
}
test("intra-state tax rounds to two decimals and includes transport", () => {
  assert.deepEqual(totals([item], "100.25", true), {
    subtotal: "125.01",
    cgst: "20.27",
    sgst: "20.27",
    igst: "0.00",
    total: "265.80",
  })
})
test("inter-state tax and mixed units", () => {
  assert.deepEqual(
    totals(
      [item, { ...item, unit: "Nos", quantity: "2", unit_price: "50" }],
      "10",
      false
    ),
    {
      subtotal: "225.01",
      cgst: "0.00",
      sgst: "0.00",
      igst: "42.30",
      total: "277.31",
    }
  )
})
test("line amounts round half up before the subtotal", () => {
  assert.equal(
    totals([{ ...item, quantity: "0.05", unit_price: "0.10" }], "0", true)
      .subtotal,
    "0.01"
  )
})
test("empty fields remain a finite preview", () => {
  assert.equal(
    totals([{ ...item, quantity: "", unit_price: "" }], "", true).total,
    "0.00"
  )
})

test("configured defaults seed new invoices and added items", async () => {
  const { newInvoice, emptyItem } = await import("./invoice.ts")
  const defaults = {
    notes: "Handle with care",
    vehicle_number: "TS00XX0000",
    item_title: "Woven sacks",
    item_hsn: "39239090",
    item_unit: "Kgs",
  }
  const invoice = newInvoice(defaults)
  assert.equal(invoice.notes, defaults.notes)
  assert.equal(invoice.vehicle_number, defaults.vehicle_number)
  assert.deepEqual(invoice.items[0], emptyItem(defaults))
  assert.equal(invoice.items[0].quantity, "1")
  assert.equal(invoice.items[0].unit_price, "")
  defaults.notes = "Updated defaults"
  assert.equal(invoice.notes, "Handle with care")
})
test("item copies contain editable values and can change independently", async () => {
  const { copyItem } = await import("./invoice.ts")
  const original = {
    ...item,
    invoice_id: "old-id",
    position: 2,
    amount: "125.01",
  }
  const copy = copyItem(original)
  assert.deepEqual(copy, item)
  copy.title = "Different title"
  assert.equal(original.title, "Liners")
})
