---
title: Moving 30+ legacy ETL workflows to Spark with zero reporting outages
company: Insurance carrier
period: 2023 – 2024
order: 3
summary: A planned, sequenced migration of 30+ legacy ETL workflows to Apache Spark on AWS Glue and EMR, validated in parallel, with no reporting outages along the way.
metrics:
  - { value: '30+', label: 'workflows migrated' }
  - { value: '~40%', label: 'faster processing' }
  - { value: '0', label: 'reporting outages' }
stack: [Apache Spark, AWS Glue, Amazon EMR, PySpark, Scala]
flow:
  - { label: 'Before', tier: 'source', nodes: ['30+ legacy ETL workflows'] }
  - { label: 'Plan', tier: 'bronze', nodes: ['Migration plan', 'Cutover order agreed with downstream owners'] }
  - { label: 'Validate', tier: 'silver', nodes: ['Spark on Glue / EMR', 'Parallel validation'] }
  - { label: 'Cut over', tier: 'gold', nodes: ['In the agreed sequence'] }
  - { label: 'Downstream', tier: 'sink', nodes: ['Reports, uninterrupted'] }
---

## The problem

More than 30 legacy ETL workflows fed reports that people relied on every day. They needed to move to Spark, and
reporting couldn't go down while they did.

## What I built

- **A migration plan** covering the 30+ workflows.
- **A cutover sequence** agreed with the owners of each downstream report.
- **Parallel validation** of the new Spark versions on AWS Glue and EMR before each cutover.

## My role

I led the migration: I wrote the plan, sequenced the cutovers with downstream owners and ran the parallel validation.

## Result

- Processing time down **~40%**.
- **Zero** reporting outages during the migration.
