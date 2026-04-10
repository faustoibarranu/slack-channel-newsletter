# DynamoDB Single-Table Design — AI Lab

AI Lab provides one DynamoDB table per project with a `PK` (String) + `SK` (String) key schema and PAY_PER_REQUEST billing. This guide covers the patterns you need.

## Key design principle

All entities live in the same table. Use key prefixes to separate entity types:

```
PK                    SK                    (other attributes)
─────────────────────────────────────────────────────────────
EVENT#abc123          #META                 name, createdAt, ended
EVENT#abc123          VOTE#2024-01-15#user1 score, comment
EVENT#abc123          VOTE#2024-01-15#user2 score, comment
USER#jane@nu.com      #META                 name, role, createdAt
ADMIN                 SETTING#theme         value: "dark"
ADMIN                 USER#jane@nu.com      name, createdAt
```

## Common access patterns

### Get a single entity
```javascript
const result = await docClient.send(new GetCommand({
  TableName: TABLE,
  Key: { PK: `EVENT#${eventId}`, SK: '#META' },
}));
```

### Get entity + all related items (one-to-many)
```javascript
const result = await docClient.send(new QueryCommand({
  TableName: TABLE,
  KeyConditionExpression: 'PK = :pk',
  ExpressionAttributeValues: { ':pk': `EVENT#${eventId}` },
}));
// Returns: #META + all VOTE# items for this event
```

### Get only items of a specific type
```javascript
const result = await docClient.send(new QueryCommand({
  TableName: TABLE,
  KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
  ExpressionAttributeValues: {
    ':pk': `EVENT#${eventId}`,
    ':prefix': 'VOTE#',
  },
}));
```

### Create / update an item
```javascript
await docClient.send(new PutCommand({
  TableName: TABLE,
  Item: {
    PK: `EVENT#${eventId}`,
    SK: '#META',
    name: 'My Event',
    createdAt: Date.now(),
  },
}));
```

### Atomic counter increment
```javascript
await docClient.send(new UpdateCommand({
  TableName: TABLE,
  Key: { PK: `EVENT#${eventId}`, SK: '#META' },
  UpdateExpression: 'ADD voteCount :inc',
  ExpressionAttributeValues: { ':inc': 1 },
}));
```

### Delete an item
```javascript
await docClient.send(new DeleteCommand({
  TableName: TABLE,
  Key: { PK: `EVENT#${eventId}`, SK: `VOTE#${voteId}` },
}));
```

## SDK v3 setup (server/db.js boilerplate)

```javascript
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  UpdateCommand,
  DeleteCommand,
  QueryCommand,
  ScanCommand,
} = require('@aws-sdk/lib-dynamodb');

const TABLE = process.env.DYNAMODB_TABLE || 'local-dev-table';

const clientConfig = {};
if (process.env.DYNAMODB_ENDPOINT) {
  clientConfig.endpoint = process.env.DYNAMODB_ENDPOINT;
}

const client = new DynamoDBClient(clientConfig);
const docClient = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true },
});

function close() {
  client.destroy();
}

module.exports = { docClient, TABLE, close };
```

## PK/SK naming conventions

| Entity | PK | SK | Notes |
|--------|----|----|-------|
| Entity metadata | `TYPE#<id>` | `#META` | Main record for any entity |
| One-to-many child | `PARENT#<id>` | `CHILD#<child-id>` | Query by PK to get parent + all children |
| Settings/config | `ADMIN` | `SETTING#<key>` | Global key-value pairs |
| Admin users | `ADMIN` | `USER#<email>` | Administrative access list |
| Time-series | `TYPE#<id>` | `TS#<ISO-timestamp>` | Sortable by time range |

## Rules

1. **Never use `Scan` in request paths** — Scan reads the entire table. Use `Query` with a known `PK`. Reserve `Scan` only for admin/batch operations.
2. **Keep items under 400KB** — DynamoDB item size limit. Store large payloads externally if needed.
3. **Use `removeUndefinedValues: true`** — Prevents SDK errors when optional fields are undefined.
4. **Paginate queries** — Always handle `LastEvaluatedKey` for queries that may return many items.
5. **TTL for expiring data** — Add a `ttl` attribute (epoch seconds) and enable TTL on the table if items should auto-expire.
