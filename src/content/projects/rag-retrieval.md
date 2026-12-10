---
title: A retrieval layer for an internal RAG assistant, with PHI redaction
company: Healthcare data platform
period: 2025 – present
order: 2
summary: The data side of an internal LLM assistant. Payer policy and claims-rule documents are parsed, chunked, scrubbed of PHI and embedded into Databricks Vector Search, and kept fresh incrementally.
metrics:
  - { value: 'PHI', label: 'redacted before embedding' }
  - { value: 'Incremental', label: 're-indexing as documents change' }
stack: [Databricks Vector Search, Embeddings, RAG, Python, Unity Catalog]
flow:
  - { label: 'Documents', tier: 'source', nodes: ['Payer policies', 'Claims rules'] }
  - { label: 'Prepare', tier: 'bronze', nodes: ['Parse', 'Chunk'] }
  - { label: 'Protect', tier: 'silver', nodes: ['Redact PHI'] }
  - { label: 'Index', tier: 'gold', nodes: ['Embed', 'Vector Search'] }
  - { label: 'Consumer', tier: 'sink', nodes: ['LLM / RAG assistant'] }
band: { label: 'Kept current', items: ['Incremental re-indexing when documents change'] }
---

## The problem

An internal LLM assistant needed to answer questions from payer policy and claims-rule documents. Retrieval is only
as good as what is in the index, and in healthcare the index must never become a copy of protected health
information.

## What I built

The retrieval data layer behind the assistant:

- **Parse and chunk** payer policy and claims-rule documents into retrievable pieces.
- **Redact PHI before embedding**, so protected details never reach the vector index, and so can't come back out in
  an answer.
- **Embed into Databricks Vector Search**, with incremental re-indexing so changed documents are picked up without
  rebuilding everything.

The [Redact before you embed](/#craft) demo on the home page shows the idea with a synthetic note.

## My role

I built the retrieval data layer: ingestion, chunking, redaction, embedding and re-indexing.

## Result

A retrieval index the assistant can search, kept current incrementally, that holds no PHI by design.
My résumé has no headline number for this one, so there isn't one here.
