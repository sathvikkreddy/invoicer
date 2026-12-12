import { QueryStatus } from "@/components/query-status"
import { useQuery } from "@tanstack/react-query"
import { customersQuery } from "@/features/workspace/queries"
import { useCustomerList } from "./customer-list-state"
import { useNavigate } from "react-router"
import { Link } from "react-router"
import { Plus } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { FieldGroup } from "@workspace/ui/components/field"
import { FormField, NoRecords, Section } from "@/components/forms"
import { RecordTable } from "@/components/record-table"
import { TablePagination } from "@/components/table-pagination"
import { WorkspacePage } from "@/features/workspace/workspace-page"
import { useBusinessId } from "@/features/workspace/workspace-shell"

export function CustomerListScreen() {
  const id = useBusinessId()
  const directory = useQuery(customersQuery(id))
  const customers = directory.data ?? []

  const {
    customerQuery,
    setCustomerQuery,
    shownCustomers,
    customerPagination,
  } = useCustomerList(customers)
  const navigate = useNavigate()
  return (
    <WorkspacePage
      section="Customers"
      title="Customers"
      actions={
        <Button nativeButton={false} render={<Link to="/customers/new" />}>
          <Plus /> Add customer
        </Button>
      }
    >
      <QueryStatus queries={[directory]} label="customers" />
      {directory.data && (
        <>
          <Section
            title="Customer directory"
            description={`${customers.length} customers`}
          >
            <RecordTable
              label="Customers"
              search={
                <FieldGroup className="w-full sm:w-64">
                  <FormField
                    label="Find a customer"
                    value={customerQuery}
                    onChange={setCustomerQuery}
                    placeholder="Search by name or GSTIN"
                  />
                </FieldGroup>
              }
              rows={customerPagination.rows}
              footerLabel={`${shownCustomers.length} customers`}
              onOpen={(c) => navigate(`/customers/${c.id}`)}
              rowLabel={(c) => `Open customer ${c.name}`}
              columns={[
                { id: "name", label: "Name", render: (c) => c.name },
                {
                  id: "gstin",
                  label: "GSTIN",
                  render: (c) => c.gstin || "—",
                },
                {
                  id: "state",
                  label: "State code",
                  render: (c) => c.state_code,
                },
              ]}
            />
            <TablePagination
              pagination={customerPagination}
              label="Customers"
            />
            {!customers.length && (
              <NoRecords
                title="No customers yet"
                description="Add a customer to create invoices."
              />
            )}
          </Section>
        </>
      )}
    </WorkspacePage>
  )
}
