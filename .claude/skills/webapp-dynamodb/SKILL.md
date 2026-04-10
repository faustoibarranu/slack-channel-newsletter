---
name: webapp-dynamodb
description: DynamoDB patterns and best practices for AI Lab apps. Single-table design, AWS SDK v3 usage, common access patterns. Use when writing or modifying database code.
---

# DynamoDB Patterns

Reference skill for writing DynamoDB code in AI Lab apps. Invoke this skill when creating or modifying anything in `server/db.js` or any code that touches the database.

## When to use

- Creating new entities or data models
- Writing queries, updates, or deletes
- Designing the PK/SK schema for a feature
- Debugging DynamoDB errors
- User asks about database design

## Core rules

1. **Always use `process.env.DYNAMODB_TABLE`** — never hardcode the table name.
2. **Always use `process.env.DYNAMODB_ENDPOINT`** — for DynamoDB Local compatibility.
3. **AWS SDK v3 only** — `@aws-sdk/client-dynamodb` + `@aws-sdk/lib-dynamodb`. Never SDK v2.
4. **Single-table design** — All entities in one table. Separate with PK/SK prefixes.
5. **Never `Scan` in request paths** — Use `Query` with known PK. Reserve `Scan` for admin/batch only.
6. **`removeUndefinedValues: true`** — Always set this on `DynamoDBDocumentClient`.

## Schema design process

When the user describes a new feature or entity:

1. **Identify the entities** — What "things" does this feature deal with? (events, votes, users, etc.)
2. **Identify access patterns** — How will the app read this data? (get by ID, list by parent, count, etc.)
3. **Design PK/SK** — Choose key prefixes that support the access patterns.
4. **Document the schema** — Add a comment block in `server/db.js` showing the key design.

### PK/SK naming conventions

| Pattern | PK | SK | Use case |
|---------|----|----|----------|
| Entity metadata | `TYPE#<id>` | `#META` | Main record |
| One-to-many | `PARENT#<id>` | `CHILD#<child-id>` | Get parent + all children with one query |
| Time-series | `TYPE#<id>` | `TS#<ISO-timestamp>` | Range queries by time |
| Global config | `ADMIN` | `SETTING#<key>` | App-wide key-value settings |
| Admin users | `ADMIN` | `USER#<email>` | Admin access list |
| Lookup / index | `INDEX#<value>` | `TYPE#<id>` | Reverse lookups (e.g. find event by code) |

### Example: Meeting NPS schema

```
PK                    SK                        Attributes
──────────────────────────────────────────────────────────
MEETING#abc123        #META                     name, createdAt, hostName
MEETING#abc123        VOTE#2024-01-15T10:00Z    score, length, clarity, wouldUse, excitedAbout, comment
CODE#XYZ789           MEETING#abc123            (lookup: find meeting by join code)
```

## Common code patterns

Consult `references/dynamodb-patterns.md` for the full boilerplate and code snippets covering:

- Client setup (`DynamoDBDocumentClient`)
- Get single item (`GetCommand`)
- Query by partition (`QueryCommand`)
- Query with SK prefix (`begins_with`)
- Put / create item (`PutCommand`)
- Update specific fields (`UpdateCommand`)
- Atomic counter increment (`ADD` expression)
- Delete item (`DeleteCommand`)
- Pagination (`LastEvaluatedKey`)

## Error handling

- **Wrap all DynamoDB calls in try/catch** — the network can fail, items can be missing.
- **For fire-and-forget writes** (e.g. saving a vote), use `.catch(err => console.error(...))` to avoid blocking the response.
- **For reads that drive the UI** (e.g. loading a meeting), propagate errors to the API response with appropriate HTTP status codes.
- **`ConditionalCheckFailedException`** — means a condition expression failed (e.g. item already exists with `attribute_not_exists`). Handle as a 409 Conflict.

## Local development

- DynamoDB Local runs on `http://localhost:8000` via `docker run -d --name dynamodb-local -p 8000:8000 amazon/dynamodb-local -jar DynamoDBLocal.jar -sharedDb -inMemory`. Do NOT use `docker compose` — it is not available with Colima.
- Set `DYNAMODB_ENDPOINT=http://localhost:8000` and `DYNAMODB_TABLE=local-dev-table`.
- Create the table with AWS CLI or a `scripts/create-table.js` helper.
- DynamoDB Local uses in-memory mode (`-inMemory` flag) — data is lost when the container stops. This is fine for development.

## Communication

This skill is for the AI agent's internal database implementation. **Never discuss DynamoDB, PK/SK schemas, single-table design, AWS SDK, or query patterns with the user** unless they explicitly ask about technology. When the user describes data ("I need to store events with votes"), silently design the schema and implement it. The user sees their data working — not how it is stored.
