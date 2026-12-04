# Architecture decisions and open launch decisions

## Accepted decisions

1. **Retail model:** Shopera buys products from suppliers and sells directly to customers.
2. **Initial footprint:** One physical stock location, with the schema designed for additional locations.
3. **Markets:** Nigeria and selected international markets are intended from launch; actual destination countries are activated only after operational and legal checks.
4. **Fulfilment:** Shopera owns the fulfilment workflow and may use third-party couriers.
5. **Architecture:** Modular monolith, not microservices.
6. **Database:** PostgreSQL with Drizzle ORM.
7. **Infrastructure:** Free/low-cost options first; no paid infrastructure until justified and approved.
8. **Brand:** Warm ivory, taupe and espresso with an editorial, contemporary-luxury direction.

## Decisions required before enabling international checkout

- Which destination countries will be active at launch?
- Which payment providers are eligible for Shopera's legal entity and settlement accounts?
- Which currencies can each payment provider actually charge and settle?
- Which courier services can collect from Shopera's operating address and deliver to each destination?
- Who is responsible for import duties and taxes in each market (duties-paid or duties-unpaid)?
- Which product types and ingredients/materials are restricted by destination?
- What are the customer-facing delivery, cancellation, returns and refund policies?
- What tax registrations and consumer-protection obligations apply in each market?

## Deferred decisions

- Exact production and staging hosting providers.
- Exact international payment provider.
- Exact courier providers and rate sources.
- Final logo artwork and licensed font selection.
- Final CAC, trademark and domain clearance.

No provider, market, tax rule or legal status should be treated as confirmed until verified and approved.
