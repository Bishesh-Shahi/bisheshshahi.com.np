---
title: Claims lakehouse on Delta Live Tables
company: Healthcare data platform
period: 2025 – present
order: 1
summary: A governed Bronze → Silver → Gold lakehouse that turns ~5M claims records a day into the curated tables behind executive dashboards and regulatory reports.
metrics:
  - { value: '~5M', label: 'records a day' }
  - { value: '15+', label: 'automated pipelines' }
  - { value: '~45%', label: 'faster dashboard queries' }
  - { value: '~35%', label: 'fewer production incidents' }
stack: [Databricks, Delta Live Tables, Delta Lake, Unity Catalog, dbt, Great Expectations, Airflow, Databricks SQL]
flow:
  - { label: 'Sources', tier: 'source', nodes: ['Claims and provider data'] }
  - { label: 'Bronze', tier: 'bronze', nodes: ['Raw, as landed'] }
  - { label: 'Silver', tier: 'silver', nodes: ['Cleaned, conformed', 'Quality checks'] }
  - { label: 'Gold', tier: 'gold', nodes: ['20+ fact and dimension marts'] }
  - { label: 'Consumers', tier: 'sink', nodes: ['Executive dashboards', 'Regulatory reports'] }
band: { label: 'Governance across every layer', items: ['Unity Catalog RBAC', 'PHI masking', 'Encryption', 'Lineage and audit'] }
---

## The problem

Claims data had to reach executive dashboards and regulatory reports curated, on time and HIPAA-compliant, with
one agreed definition of the payment-variance metrics that analytics, compliance and product all used.

## What I built

A claims lakehouse on Databricks that promotes data from Bronze to Silver to Gold automatically with
**Delta Live Tables (Spark Declarative Pipelines)**, across 15+ pipelines and about 5 million records a day.

- **Gold data marts:** 20+ fact and dimension tables on Delta Lake, served through Databricks SQL. I worked with
  analytics, compliance and product to agree one set of claims payment-variance metrics before modelling them.
- **Quality:** 200+ automated dbt and Great Expectations checks, plus Airflow SLA monitoring and failure recovery.
- **Governance:** 300+ claims and provider tables kept HIPAA-compliant with Unity Catalog role-based access, PHI
  masking, encryption, lineage and audit trails.
- **Performance:** liquid clustering on service date and payer, Z-ordering and file compaction on the Delta tables,
  and right-sized Databricks SQL warehouses.

## My role

I own the design of the lakehouse. I also lead design and code reviews for the team, wrote our Spark and SQL
standards, and mentor three junior engineers.

## Result

- Query time on the daily claims dashboards and regulatory reports down **~45%**, compute cost down **~25%**.
- Production incidents down **~35%**.
- Curated Gold datasets that executive dashboards and regulatory reporting run on.
