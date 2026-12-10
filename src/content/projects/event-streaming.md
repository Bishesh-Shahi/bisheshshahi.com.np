---
title: Customer and system events to analytics in under five minutes
company: Insurance carrier
period: 2023 – 2024
order: 4
summary: Kafka (Amazon MSK) and Spark Streaming pipelines in PySpark and Scala that deliver ~2M events a day to analytics in under five minutes.
metrics:
  - { value: '~2M', label: 'events a day' }
  - { value: '< 5 min', label: 'event to analytics' }
stack: [Apache Kafka, Amazon MSK, Spark Streaming, PySpark, Scala]
flow:
  - { label: 'Producers', tier: 'source', nodes: ['Customer events', 'System events'] }
  - { label: 'Stream', tier: 'bronze', nodes: ['Kafka on Amazon MSK'] }
  - { label: 'Process', tier: 'silver', nodes: ['Spark Streaming', 'PySpark and Scala'] }
  - { label: 'Serve', tier: 'gold', nodes: ['Analytics-ready data'] }
  - { label: 'Consumers', tier: 'sink', nodes: ['Analytics, in under 5 minutes'] }
---

## The problem

Analytics needed customer and system events while they were still fresh, not in tomorrow's batch.

## What I built

Streaming pipelines on **Kafka (Amazon MSK)** and **Spark Streaming**, written in PySpark and Scala, carrying about
2 million customer and system events a day from producers to analytics.

## My role

I built the streaming pipelines.

## Result

- About **2 million events a day** delivered to analytics.
- **Under five minutes** from event to analytics.
