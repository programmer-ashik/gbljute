import test from 'node:test';
import assert from 'node:assert/strict';

const { publicIdsIn, mediaInUse } = await import('../dist/services/media-usage.service.js');
const url = (id) => `https://res.cloudinary.com/demo/image/upload/v1/${id}.webp`;

test('a photo shared with another product or a quotation counts as used', async () => {
  const docs = [
    { images: [{ url: url('gbljute/shared') }] },
    { items: [{ image: url('gbljute/quoted') }] },
  ];
  const used = await publicIdsIn(['gbljute/shared', 'gbljute/quoted', 'gbljute/free'], docs);
  assert.deepEqual([...used].sort(), ['gbljute/quoted', 'gbljute/shared']);
});

test('names with spaces or accents match their encoded link', async () => {
  const used = await publicIdsIn(['gbljute/bolsa año'], [{ image: url(encodeURI('gbljute/bolsa año')) }]);
  assert.equal(used.size, 1);
});

test('without a database nothing is reported as free to delete', async () => {
  await assert.rejects(mediaInUse(['gbljute/a']), /not connected/);
});
