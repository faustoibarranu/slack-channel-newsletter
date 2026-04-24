const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  DeleteCommand,
  QueryCommand,
  BatchWriteCommand,
  ScanCommand,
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

// --- API Configuration ---

async function getConfig() {
  const { Item } = await client.send(
    new GetCommand({ TableName: TABLE, Key: { PK: 'CONFIG', SK: 'CONFIG#api' } }),
  );
  if (!Item) return null;
  const { PK, SK, ...rest } = Item;
  return rest;
}

async function saveConfig(data) {
  const now = new Date().toISOString();
  const existing = (await getConfig()) || {};
  const item = {
    PK: 'CONFIG',
    SK: 'CONFIG#api',
    ...existing,
    ...data,
    updatedAt: now,
  };
  await client.send(new PutCommand({ TableName: TABLE, Item: item }));
  const { PK, SK, ...rest } = item;
  return rest;
}

// --- Channels ---

async function getAllChannels() {
  const { Items = [] } = await client.send(
    new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'PK = :pk',
      ExpressionAttributeValues: { ':pk': 'CHANNEL' },
    }),
  );
  return Items.map(({ PK, SK, ...rest }) => rest);
}

async function getChannel(channelId) {
  const { Item } = await client.send(
    new GetCommand({ TableName: TABLE, Key: { PK: 'CHANNEL', SK: `CHANNEL#${channelId}` } }),
  );
  if (!Item) return null;
  const { PK, SK, ...rest } = Item;
  return rest;
}

async function createChannel(data) {
  const now = new Date().toISOString();
  const item = {
    PK: 'CHANNEL',
    SK: `CHANNEL#${data.channelId}`,
    ...data,
    createdAt: now,
  };
  await client.send(new PutCommand({ TableName: TABLE, Item: item }));
  const { PK, SK, ...rest } = item;
  return rest;
}

async function updateChannel(channelId, data) {
  const existing = await getChannel(channelId);
  if (!existing) return null;
  const item = {
    PK: 'CHANNEL',
    SK: `CHANNEL#${channelId}`,
    ...existing,
    ...data,
    channelId,
    updatedAt: new Date().toISOString(),
  };
  await client.send(new PutCommand({ TableName: TABLE, Item: item }));
  const { PK, SK, ...rest } = item;
  return rest;
}

async function deleteChannel(channelId) {
  // Delete the channel record
  await client.send(
    new DeleteCommand({ TableName: TABLE, Key: { PK: 'CHANNEL', SK: `CHANNEL#${channelId}` } }),
  );
  // Delete all editions for this channel
  const editions = await getEditions(channelId);
  if (editions.length > 0) {
    const deleteRequests = editions.map((e) => ({
      DeleteRequest: {
        Key: { PK: `EDITION#${channelId}`, SK: `EDITION#${String(e.editionNumber).padStart(5, '0')}` },
      },
    }));
    // BatchWrite supports max 25 items per call
    for (let i = 0; i < deleteRequests.length; i += 25) {
      await client.send(
        new BatchWriteCommand({
          RequestItems: { [TABLE]: deleteRequests.slice(i, i + 25) },
        }),
      );
    }
  }
  // Delete generation status if exists
  await client.send(
    new DeleteCommand({ TableName: TABLE, Key: { PK: 'GENSTATUS', SK: `GENSTATUS#${channelId}` } }),
  );
}

// --- Editions ---

async function getEditions(channelId) {
  const { Items = [] } = await client.send(
    new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'PK = :pk',
      ExpressionAttributeValues: { ':pk': `EDITION#${channelId}` },
      ScanIndexForward: false,
      Limit: 5,
    }),
  );
  return Items.map(({ PK, SK, ...rest }) => rest);
}

async function getLatestEdition(channelId) {
  const editions = await getEditions(channelId);
  return editions.length > 0 ? editions[0] : null;
}

async function createEdition(channelId, data) {
  // Determine next edition number
  const editions = await getEditions(channelId);
  const maxNum = editions.reduce((max, e) => Math.max(max, e.editionNumber || 0), 0);
  const editionNumber = maxNum + 1;
  const paddedNum = String(editionNumber).padStart(5, '0');
  const now = new Date().toISOString();

  const item = {
    PK: `EDITION#${channelId}`,
    SK: `EDITION#${paddedNum}`,
    channelId,
    editionNumber,
    generatedAt: now,
    ...data,
  };
  await client.send(new PutCommand({ TableName: TABLE, Item: item }));

  // Prune: keep only the 5 most recent editions
  if (editions.length >= 5) {
    const toDelete = editions.slice(4); // editions are sorted desc, so slice from index 4
    for (const old of toDelete) {
      const oldPadded = String(old.editionNumber).padStart(5, '0');
      await client.send(
        new DeleteCommand({
          TableName: TABLE,
          Key: { PK: `EDITION#${channelId}`, SK: `EDITION#${oldPadded}` },
        }),
      );
    }
  }

  const { PK, SK, ...rest } = item;
  return rest;
}

// --- Generation Status ---

async function getGenerationStatus(channelId) {
  const { Item } = await client.send(
    new GetCommand({ TableName: TABLE, Key: { PK: 'GENSTATUS', SK: `GENSTATUS#${channelId}` } }),
  );
  if (!Item) return null;
  const { PK, SK, ...rest } = Item;
  return rest;
}

async function setGenerationStatus(channelId, statusData) {
  const item = {
    PK: 'GENSTATUS',
    SK: `GENSTATUS#${channelId}`,
    channelId,
    ...statusData,
    updatedAt: new Date().toISOString(),
  };
  await client.send(new PutCommand({ TableName: TABLE, Item: item }));
}

async function deleteGenerationStatus(channelId) {
  await client.send(
    new DeleteCommand({ TableName: TABLE, Key: { PK: 'GENSTATUS', SK: `GENSTATUS#${channelId}` } }),
  );
}

// --- Public queries ---

async function getChannelsWithLatestEdition() {
  const channels = await getAllChannels();
  const results = [];
  for (const channel of channels) {
    const latest = await getLatestEdition(channel.channelId);
    if (latest) {
      results.push({
        ...channel,
        editionCount: (await getEditions(channel.channelId)).length,
        lastGenerated: latest.generatedAt,
        latestItemCount: latest.itemCount,
        latestCategories: latest.categories,
        latestOpeningNote: latest.openingNote,
      });
    }
  }
  // Sort by most recent edition
  results.sort((a, b) => (b.lastGenerated || '').localeCompare(a.lastGenerated || ''));
  return results;
}

// --- Database Export / Import ---

async function exportAll() {
  const items = [];
  let lastKey;
  do {
    const params = { TableName: TABLE };
    if (lastKey) params.ExclusiveStartKey = lastKey;
    const result = await client.send(new ScanCommand(params));
    if (result.Items) items.push(...result.Items);
    lastKey = result.LastEvaluatedKey;
  } while (lastKey);
  return items;
}

async function importAll(items) {
  for (let i = 0; i < items.length; i += 25) {
    const batch = items.slice(i, i + 25).map((item) => ({
      PutRequest: { Item: item },
    }));
    await client.send(
      new BatchWriteCommand({ RequestItems: { [TABLE]: batch } }),
    );
  }
  return items.length;
}

function close() {
  raw.destroy();
}

module.exports = {
  getConfig,
  saveConfig,
  getAllChannels,
  getChannel,
  createChannel,
  updateChannel,
  deleteChannel,
  getEditions,
  getLatestEdition,
  createEdition,
  getGenerationStatus,
  setGenerationStatus,
  deleteGenerationStatus,
  getChannelsWithLatestEdition,
  exportAll,
  importAll,
  close,
};
