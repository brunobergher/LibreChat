const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { bulkIncrementTagCounts } = require('./ConversationTag');
const { ConversationTag } = require('~/db/models');

describe('ConversationTag Operations', () => {
  /** @type {import('mongodb-memory-server').MongoMemoryServer} */
  let mongoServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    await ConversationTag.deleteMany({});
  });

  describe('bulkIncrementTagCounts', () => {
    it('creates missing tags and increments counts for repeated tag usage', async () => {
      await ConversationTag.create([
        {
          user: 'user-123',
          tag: 'existing',
          count: 2,
          position: 1,
        },
        {
          user: 'other-user',
          tag: 'existing',
          count: 9,
          position: 1,
        },
      ]);

      await bulkIncrementTagCounts('user-123', [
        'existing',
        'imported-alpha',
        'existing',
        undefined,
        'imported-alpha',
        'imported-beta',
      ]);

      const tags = await ConversationTag.find({ user: 'user-123' }).sort({ position: 1 }).lean();

      expect(tags.map(({ tag, count, position }) => ({ tag, count, position }))).toEqual([
        { tag: 'existing', count: 4, position: 1 },
        { tag: 'imported-alpha', count: 2, position: 2 },
        { tag: 'imported-beta', count: 1, position: 3 },
      ]);

      const otherUserTag = await ConversationTag.findOne({
        user: 'other-user',
        tag: 'existing',
      }).lean();

      expect(otherUserTag.count).toBe(9);
    });

    it('ignores empty tag input', async () => {
      await bulkIncrementTagCounts('user-123', [undefined, null, '']);

      const tags = await ConversationTag.find({ user: 'user-123' }).lean();
      expect(tags).toHaveLength(0);
    });
  });
});
