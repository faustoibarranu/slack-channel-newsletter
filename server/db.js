const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  DeleteCommand,
  QueryCommand,
} = require('@aws-sdk/lib-dynamodb');
const { v4: uuidv4 } = require('uuid');

const TABLE = process.env.DYNAMODB_TABLE || 'local-dev-table';

const clientConfig = {};
if (process.env.DYNAMODB_ENDPOINT) {
  clientConfig.endpoint = process.env.DYNAMODB_ENDPOINT;
  clientConfig.region = 'local';
  clientConfig.credentials = { accessKeyId: 'local', secretAccessKey: 'local' };
}

const raw = new DynamoDBClient(clientConfig);
const client = DynamoDBDocumentClient.from(raw, {
  marshallOptions: { removeUndefinedValues: true },
});

// --- CRUD operations (single-table, PK/SK pattern) ---

async function getAllItems() {
  const { Items = [] } = await client.send(
    new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'PK = :pk',
      ExpressionAttributeValues: { ':pk': 'ITEM' },
    }),
  );
  return Items.map(({ PK, SK, ...rest }) => ({ id: SK.replace('ITEM#', ''), ...rest }));
}

async function getItem(id) {
  const { Item } = await client.send(
    new GetCommand({
      TableName: TABLE,
      Key: { PK: 'ITEM', SK: `ITEM#${id}` },
    }),
  );
  if (!Item) return null;
  const { PK, SK, ...rest } = Item;
  return { id: SK.replace('ITEM#', ''), ...rest };
}

async function createItem(data) {
  const id = uuidv4();
  const now = new Date().toISOString();
  const item = {
    PK: 'ITEM',
    SK: `ITEM#${id}`,
    ...data,
    createdAt: now,
    updatedAt: now,
  };
  await client.send(new PutCommand({ TableName: TABLE, Item: item }));
  const { PK, SK, ...rest } = item;
  return { id, ...rest };
}

async function deleteItem(id) {
  await client.send(
    new DeleteCommand({
      TableName: TABLE,
      Key: { PK: 'ITEM', SK: `ITEM#${id}` },
    }),
  );
}

function close() {
  raw.destroy();
}

module.exports = { getAllItems, getItem, createItem, deleteItem, close };
