/**
 * Lambda behind CloudFront's /api/subscribe. Stores a notify-me address and
 * emails Cole about each new one.
 *
 * Plain ESM with the SDK the Node runtime already ships, so there is no bundler
 * in the infra project to keep working.
 *
 * Every outcome a visitor could probe — a bot that filled the honeypot, an
 * address already stored — answers 200 like a real signup, so the endpoint does
 * not confirm whose address is on the list.
 */
import { DynamoDBClient, PutItemCommand } from '@aws-sdk/client-dynamodb';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';

const dynamo = new DynamoDBClient({});
const ses = new SESv2Client({});

const { TABLE_NAME, NOTIFY_TO, NOTIFY_FROM, SITE_LABEL } = process.env;
// Deliberately loose: the address only has to be worth storing. Real validation
// is whether the "it's done" email arrives.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const reply = (statusCode, body) => ({
  statusCode,
  headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  body: JSON.stringify(body),
});

export async function handler(event) {
  if (event.requestContext?.http?.method !== 'POST')
    return reply(405, { error: 'POST only' });

  let input;
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body ?? '', 'base64').toString('utf8')
      : (event.body ?? '');
    if (raw.length > 2048) return reply(413, { error: 'Too large' });
    input = JSON.parse(raw);
  } catch {
    return reply(400, { error: 'Invalid JSON' });
  }

  if (typeof input?.website === 'string' && input.website.trim() !== '') {
    console.warn('honeypot filled, dropped');
    return reply(200, { ok: true });
  }

  const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : '';
  if (email.length > 254 || !EMAIL.test(email))
    return reply(400, { error: 'Invalid email' });

  try {
    await dynamo.send(
      new PutItemCommand({
        TableName: TABLE_NAME,
        Item: { email: { S: email }, createdAt: { S: new Date().toISOString() } },
        // A repeat signup is a no-op, which also stops one address being used to
        // flood Cole's inbox.
        ConditionExpression: 'attribute_not_exists(email)',
      }),
    );
  } catch (error) {
    if (error.name === 'ConditionalCheckFailedException') return reply(200, { ok: true });
    console.error('put failed', error);
    return reply(500, { error: 'Could not save' });
  }

  // Stored is what matters to the visitor; a failed notification is logged, not
  // surfaced, because the address is on the list either way.
  try {
    await ses.send(
      new SendEmailCommand({
        FromEmailAddress: NOTIFY_FROM,
        Destination: { ToAddresses: [NOTIFY_TO] },
        Content: {
          Simple: {
            Subject: { Data: `New notify-me signup (${SITE_LABEL})` },
            Body: {
              Text: {
                Data: `${email} wants to hear when the site is finished.\n\nStored in ${TABLE_NAME}.`,
              },
            },
          },
        },
      }),
    );
  } catch (error) {
    console.error('notify failed', error);
  }

  return reply(200, { ok: true });
}
