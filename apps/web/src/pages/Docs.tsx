import { useState } from "react";
import { Badge, Card, PageHeader } from "@stockflow/ui";

interface DocTopic {
  key: string;
  label: string;
  sections: Array<{ heading: string; body: string[] }>;
}

const TOPICS: DocTopic[] = [
  {
    key: "getting-started",
    label: "Getting started",
    sections: [
      {
        heading: "Logging in",
        body: [
          "Sign in with the email and password given to you by your administrator.",
          "The dashboard gives you an instant overview: today's sales and purchases, gross profit, customer dues, stock health and recent activity.",
          "Use the sidebar to move between modules. The bell in the top bar shows your notifications; use the moon/sun icon to switch between light and dark themes."
        ]
      },
      {
        heading: "Your first sale",
        body: [
          "Open Sales > New Sale. Search a product by name, SKU or barcode and press Enter to add it to the cart.",
          "Choose a customer (or keep Walk-in), adjust quantities, apply discounts if needed, then enter the payment amount and method.",
          "Press Complete Sale — the invoice is generated, stock is reduced and the customer balance is updated automatically."
        ]
      },
      {
        heading: "Your first purchase",
        body: [
          "Open Purchases > New Purchase. Select a supplier, add products with purchase prices and quantities, then record the payment.",
          "Completing a purchase increases stock and updates the supplier balance."
        ]
      }
    ]
  },
  {
    key: "sales",
    label: "Sales & billing",
    sections: [
      {
        heading: "Invoices",
        body: [
          "Every completed sale creates a numbered invoice (e.g. INV-00001). Invoice numbers come from the series configured in Settings > Invoice.",
          "Open an invoice to view line items, HSN codes, GST breakdown, payments and the amount due. You can print it, add payments against it, or process a return."
        ]
      },
      {
        heading: "Partial and credit sales",
        body: [
          "Enter less than the full amount in the payment box to record a partial payment — the remainder becomes the due amount.",
          "A sale with no payment recorded is a full credit sale; the customer's ledger tracks the receivable."
        ]
      },
      {
        heading: "Cancellations",
        body: [
          "A completed sale can be cancelled with a reason. Cancellation restores stock, reverses payments and the customer balance, and marks the invoice cancelled. It never deletes history."
        ]
      }
    ]
  },
  {
    key: "purchases",
    label: "Purchases",
    sections: [
      {
        heading: "Receiving stock",
        body: [
          "Purchases increase stock at the selected location as soon as they are completed.",
          "Additional charges and document discounts are supported; GST is calculated using each product's tax rate."
        ]
      },
      {
        heading: "Supplier payments",
        body: [
          "Record full or partial payments against a purchase. The supplier balance in their profile shows what remains payable."
        ]
      }
    ]
  },
  {
    key: "inventory",
    label: "Inventory",
    sections: [
      {
        heading: "Stock movements",
        body: [
          "Every stock change is an immutable movement: opening stock, purchases, sales, returns, adjustments, damage, expiry and transfers.",
          "Each movement records the quantity before and after, the reference document and the user who performed it."
        ]
      },
      {
        heading: "Adjustments, damage and expiry",
        body: [
          "Use Stock > Adjustments to correct counts, record damaged stock or expiring stock. Every adjustment needs a reason and is audited.",
          "Stock can be moved between locations with Transfers: dispatch removes stock from the source, receiving adds it at the destination."
        ]
      },
      {
        heading: "Low stock",
        body: [
          "Products with stock at or below their minimum level are flagged as low; zero stock is flagged as out of stock. Alerts are generated for both."
        ]
      }
    ]
  },
  {
    key: "contacts",
    label: "Customers & suppliers",
    sections: [
      {
        heading: "Customer profiles",
        body: [
          "Each customer has a running ledger: sales, payments and returns with the balance after every entry.",
          "The profile shows total purchases, invoice count, amount paid and amount due."
        ]
      }
    ]
  },
  {
    key: "returns",
    label: "Returns",
    sections: [
      {
        heading: "Sales returns",
        body: [
          "Returns are tied to an original invoice. You can only return quantities that have not already been returned.",
          "A return adds the stock back, reduces the customer balance, and marks the sale partially returned or returned."
        ]
      },
      {
        heading: "Purchase returns",
        body: [
          "Purchase returns remove stock and credit the supplier balance. The same net-quantity rule applies."
        ]
      }
    ]
  },
  {
    key: "reports",
    label: "Reports",
    sections: [
      {
        heading: "Available reports",
        body: [
          "Sales: summary, daily/monthly trends, top products, customer-wise totals and payment-method breakdown.",
          "Purchases: summary, monthly trend and supplier-wise totals.",
          "Inventory: stock valuation, movement summary, fast-moving and dead stock.",
          "Business: gross profit, tax summary, customer and supplier dues, and return totals."
        ]
      },
      {
        heading: "Filters",
        body: [
          "Every report accepts date ranges and entity filters (product, category, customer, supplier, location). Results always reconcile with the underlying documents."
        ]
      }
    ]
  },
  {
    key: "settings",
    label: "Settings",
    sections: [
      {
        heading: "Business & invoice",
        body: [
          "Set your business details (name, address, GSTIN) and invoice defaults: prefix, footer, terms, tax-inclusive pricing and payment methods."
        ]
      },
      {
        heading: "Features",
        body: [
          "Modules can be enabled or disabled per business. A disabled module is hidden from the sidebar and blocked by the API.",
          "The Public registration switch controls whether strangers can create accounts."
        ]
      },
      {
        heading: "Email notifications",
        body: [
          "Choose which alerts are emailed to you. Recipient defaults to the business email; each feature can have its own address.",
          "SMTP credentials are read from the server environment (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM)."
        ]
      },
      {
        heading: "Export data",
        body: [
          "Download your data as JSON. Sections are included only when your role can view them — a billing employee cannot export data they cannot see."
        ]
      }
    ]
  },
  {
    key: "roles",
    label: "Users & roles",
    sections: [
      {
        heading: "Built-in roles",
        body: [
          "Administrator: full access. Manager: operations plus reports and exports. Billing Staff: sales, customers and invoices. Inventory Staff: products, stock and transfers.",
          "Custom roles can be created with any combination of permissions. Permissions are always enforced by the API."
        ]
      }
    ]
  },
  {
    key: "faq",
    label: "FAQ",
    sections: [
      {
        heading: "Why does stock not match after a sale?",
        body: [
          "Sales reduce stock at the invoice's location. Check Stock Movements for the product — every change is recorded with before/after quantities."
        ]
      },
      {
        heading: "Can I undo a completed sale?",
        body: [
          "Yes — cancel it with a reason. The system reverses everything and keeps the history for audit."
        ]
      },
      {
        heading: "How is GST calculated?",
        body: [
          "GST uses each product's tax rate. With tax-inclusive pricing (default), prices already include GST. CGST/SGST split applies within a state; IGST for interstate."
        ]
      },
      {
        heading: "Where is my data stored?",
        body: [
          "All business data lives in your PostgreSQL database. Exports are available from Settings > Export data."
        ]
      }
    ]
  }
];

export default function Docs() {
  const [active, setActive] = useState(TOPICS[0]!.key);
  const topic = TOPICS.find((t) => t.key === active)!;

  return (
    <div>
      <PageHeader title="Documentation" description="Guides for every part of StockFlow." />
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <nav aria-label="Documentation topics" className="space-y-1">
          {TOPICS.map((t) => (
            <button
              key={t.key}
              onClick={() => setActive(t.key)}
              className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                active === t.key ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div className="space-y-5">
          {topic.sections.map((section) => (
            <Card key={section.heading} title={section.heading}>
              <div className="space-y-2">
                {section.body.map((line, i) => (
                  <p key={i} className="text-sm leading-relaxed text-slate-600">
                    {line}
                  </p>
                ))}
              </div>
            </Card>
          ))}
          <Badge tone="blue">StockFlow help</Badge>
        </div>
      </div>
    </div>
  );
}