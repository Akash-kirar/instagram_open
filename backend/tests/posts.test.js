import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';

vi.mock('../src/config/supabase.js', () => ({
  publicDb: {
    auth: {
      getUser: vi.fn(async () => ({ data: { user: null }, error: { message: 'Invalid token' } })),
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        order: vi.fn(async () => ({ data: null, error: new Error('permission denied for table posts') })),
      })),
    })),
  },
  dbForToken: vi.fn(),
}));

const { default: app } = await import('../src/app.js');

describe('Limit API (guest & validation flows)', () => {
  it('returns ok on GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('falls back to guest feed on GET /api/feed when unauthenticated', async () => {
    const res = await request(app).get('/api/feed');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(2);
  });

  it('creates a guest post with an uploaded base64 PNG image', async () => {
    const pngDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const res = await request(app)
      .post('/api/posts')
      .send({
        caption: 'Guest upload test',
        image: pngDataUrl,
        location: 'Bengaluru, India',
        tags: ['Test', 'Photo'],
      });
    expect(res.status).toBe(201);
    expect(res.body.caption).toBe('Guest upload test');
    expect(res.body.image).toBe(pngDataUrl);
    expect(res.body.tags).toEqual(['Test', 'Photo']);
  });

  it('rejects missing caption or unsupported image protocol on POST /api/posts', async () => {
    const missingRes = await request(app).post('/api/posts').send({ caption: '', image: '' });
    expect(missingRes.status).toBe(400);

    const badUrlRes = await request(app)
      .post('/api/posts')
      .send({ caption: 'Bad url', image: 'http://insecure.example/img.jpg' });
    expect(badUrlRes.status).toBe(400);
  });

  it('rejects oversized (>1 MB) base64 image uploads with 413', async () => {
    const oversizedBase64 = Buffer.alloc(1024 * 1024 + 32, 1).toString('base64');
    const res = await request(app)
      .post('/api/posts')
      .send({
        caption: 'Too large',
        image: `data:image/png;base64,${oversizedBase64}`,
      });
    expect(res.status).toBe(413);
  });

  it('rejects invalid Bearer tokens with 401 instead of falling back to guest mode', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', 'Bearer invalid-token')
      .send({
        caption: 'Should fail',
        image: 'https://example.com/photo.jpg',
      });
    expect(res.status).toBe(401);
  });

  it('supports guest like, save, and comment actions', async () => {
    const likeRes = await request(app).patch('/api/posts/peak-sunset/like');
    expect(likeRes.status).toBe(200);
    expect(likeRes.body).toEqual({ active: true });

    const saveRes = await request(app).patch('/api/posts/peak-sunset/save');
    expect(saveRes.status).toBe(200);
    expect(saveRes.body).toEqual({ active: true });

    const commentRes = await request(app)
      .post('/api/posts/peak-sunset/comments')
      .send({ text: 'Looks great!' });
    expect(commentRes.status).toBe(201);
    expect(commentRes.body.text).toBe('Looks great!');
  });

  it('creates, edits, and deletes a guest post with photo filter', async () => {
    const createRes = await request(app)
      .post('/api/posts')
      .send({
        caption: 'Original caption',
        image: 'https://example.com/photo.jpg',
        filter: 'warm',
        tags: ['Travel'],
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.filter).toBe('warm');

    const editRes = await request(app)
      .patch(`/api/posts/${createRes.body.id}`)
      .send({ caption: 'Updated caption', filter: 'bw', tags: ['Nature'] });
    expect(editRes.status).toBe(200);
    expect(editRes.body.caption).toBe('Updated caption');
    expect(editRes.body.filter).toBe('bw');
    expect(editRes.body.tags).toEqual(['Nature']);

    const deleteRes = await request(app).delete(`/api/posts/${createRes.body.id}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.deleted).toBe(true);
  });

  it('sets security headers, blocks localhost/internal image URLs, and validates comment length', async () => {
    const health = await request(app).get('/api/health');
    expect(health.headers['x-content-type-options']).toBe('nosniff');
    expect(health.headers['x-frame-options']).toBe('DENY');
    expect(health.headers['x-powered-by']).toBeUndefined();

    const ssrfRes = await request(app).post('/api/posts').send({
      caption: 'Internal URL',
      image: 'https://localhost:8080/secret.png',
    });
    expect(ssrfRes.status).toBe(400);

    const longComment = await request(app)
      .post('/api/posts/peak-sunset/comments')
      .send({ text: 'a'.repeat(501) });
    expect(longComment.status).toBe(400);
  });

  it('answers Ask AI strictly from notes in notes mode and prioritizes notes in both mode', async () => {
    const sampleNotes = [
      { id: 'n1', title: 'Exam Prep', body: 'Study linear algebra chapter 4', pinned: true },
    ];
    const samplePosts = [
      { id: 'p1', caption: 'Beach vacation in Goa', location: 'Goa', author: { name: 'Nisha' }, tags: ['Beach'] },
    ];

    const notesOnlyRes = await request(app).post('/api/ask-ai').send({
      question: 'What should I study for exam?',
      scope: 'notes',
      notes: sampleNotes,
      posts: samplePosts,
    });
    expect(notesOnlyRes.status).toBe(200);
    expect(notesOnlyRes.body.answer).toContain('linear algebra chapter 4');
    expect(notesOnlyRes.body.sources).toHaveLength(1);
    expect(notesOnlyRes.body.sources[0].kind).toBe('note');

    // Should NOT use posts when scope is 'notes'.
    const blockedPostRes = await request(app).post('/api/ask-ai').send({
      question: 'Where is the beach vacation?',
      scope: 'notes',
      notes: sampleNotes,
      posts: samplePosts,
    });
    expect(blockedPostRes.status).toBe(200);
    expect(blockedPostRes.body.sources).toHaveLength(0);
    expect(blockedPostRes.body.answer).toMatch(/couldn't find/i);

    // Should check notes + posts when scope is 'both'.
    const bothRes = await request(app).post('/api/ask-ai').send({
      question: 'Where is the beach vacation?',
      scope: 'both',
      notes: sampleNotes,
      posts: samplePosts,
    });
    expect(bothRes.status).toBe(200);
    expect(bothRes.body.sources.some((s) => s.kind === 'post' && s.id === 'p1')).toBe(true);

    const emptyRes = await request(app).post('/api/ask-ai').send({ question: '   ' });
    expect(emptyRes.status).toBe(400);
  });

  it('POST /api/ai-caption returns generated caption and tags', async () => {
    const res = await request(app).post('/api/ai-caption').send({
      topic: 'Morning espresso in the studio',
      location: 'Seattle, WA',
    });

    expect(res.status).toBe(200);
    expect(res.body.provider).toBe('local');
    expect(typeof res.body.caption).toBe('string');
    expect(res.body.caption.length).toBeGreaterThan(5);
    expect(Array.isArray(res.body.tags)).toBe(true);
    expect(res.body.tags.length).toBeGreaterThan(0);
  });

  it('blocks private IP SSRF URLs and prevents guest editing/deleting other authors posts', async () => {
    const metadataRes = await request(app).post('/api/posts').send({
      caption: 'Metadata probe',
      image: 'https://169.254.169.254/latest/meta-data',
    });
    expect(metadataRes.status).toBe(400);

    const lanRes = await request(app).post('/api/posts').send({
      caption: 'Private LAN probe',
      image: 'https://192.168.1.50/secret.png',
    });
    expect(lanRes.status).toBe(400);

    const forbiddenEdit = await request(app)
      .patch('/api/posts/lake')
      .send({ caption: 'Tampered caption' });
    expect(forbiddenEdit.status).toBe(403);

    const forbiddenDelete = await request(app).delete('/api/posts/lake');
    expect(forbiddenDelete.status).toBe(403);
  });

  it('supports profile updates, following toggle, comment replies, likes, and deletion', async () => {
    const profRes = await request(app).patch('/api/profile').send({
      name: 'Akash Dev',
      bio: 'Building Limit cleanly',
      website: 'https://limit.example',
    });
    expect(profRes.status).toBe(200);
    expect(profRes.body.name).toBe('Akash Dev');

    const badAvatarRes = await request(app).patch('/api/profile').send({
      avatar: 'javascript:alert(1)',
    });
    expect(badAvatarRes.status).toBe(400);

    const followRes = await request(app)
      .post('/api/following/toggle')
      .send({ handle: '@riyasingh' });
    expect(followRes.status).toBe(200);
    expect(followRes.body.following).toBe(true);

    const replyRes = await request(app)
      .post('/api/posts/peak-sunset/comments')
      .send({ text: 'Thank you Priya!', parentId: 'c1' });
    expect(replyRes.status).toBe(201);
    expect(replyRes.body.parentId).toBe('c1');

    const likeCommentRes = await request(app).patch(
      `/api/posts/peak-sunset/comments/${replyRes.body.id}/like`,
    );
    expect(likeCommentRes.status).toBe(200);
    expect(likeCommentRes.body.active).toBe(true);

    const delCommentRes = await request(app).delete(
      `/api/posts/peak-sunset/comments/${replyRes.body.id}`,
    );
    expect(delCommentRes.status).toBe(200);
    expect(delCommentRes.body.deleted).toBe(true);
  });

  it('persists chats, isolated private notes, safety reports, blocks, and interests', async () => {
    const chatRes = await request(app)
      .post('/api/chats/priya/messages')
      .send({ name: 'Priya Sharma', text: 'See you at sunset!' });
    expect(chatRes.status).toBe(201);
    expect(chatRes.body.message.text).toBe('See you at sunset!');

    const chatsList = await request(app).get('/api/chats');
    expect(chatsList.status).toBe(200);
    expect(
      chatsList.body.find((c) => c.id === 'priya').messages.some((m) => m.text === 'See you at sunset!'),
    ).toBe(true);

    const noteRes = await request(app)
      .post('/api/notes')
      .send({ title: 'Secret Draft', body: 'Do not leak to feed' });
    expect(noteRes.status).toBe(201);

    const feedRes = await request(app).get('/api/feed');
    expect(feedRes.status).toBe(200);
    expect(JSON.stringify(feedRes.body)).not.toContain('Secret Draft');

    const reportRes = await request(app)
      .post('/api/reports')
      .send({ postId: 'lake', reason: 'Spam', details: 'Test report' });
    expect(reportRes.status).toBe(201);
    expect(reportRes.body.reportedPostIds).toContain('lake');

    const blockRes = await request(app)
      .post('/api/blocks/toggle')
      .send({ handle: '@nishakapoor' });
    expect(blockRes.status).toBe(200);
    expect(blockRes.body.blocked).toBe(true);

    const interestsRes = await request(app)
      .post('/api/interests')
      .send({ interests: ['Travel', 'Photography'] });
    expect(interestsRes.status).toBe(200);
    expect(interestsRes.body.interests).toEqual(['Travel', 'Photography']);
  });

  it('allows video uploads up to 2 MB and rejects >2 MB videos with 413', async () => {
    const validVideoBase64 = Buffer.alloc(1024 * 1024 + 512, 2).toString('base64');
    const okRes = await request(app)
      .post('/api/posts')
      .send({
        caption: '1.5 MB video clip',
        image: `data:video/mp4;base64,${validVideoBase64}`,
        tags: ['Video'],
      });
    expect(okRes.status).toBe(201);
    expect(okRes.body.mediaType).toBe('video');

    const tooLargeVideoBase64 = Buffer.alloc(2 * 1024 * 1024 + 64, 3).toString('base64');
    const failRes = await request(app)
      .post('/api/posts')
      .send({
        caption: 'Over 2 MB video',
        image: `data:video/mp4;base64,${tooLargeVideoBase64}`,
      });
    expect(failRes.status).toBe(413);
    expect(failRes.body.message).toMatch(/2 MB/i);
  });
});
