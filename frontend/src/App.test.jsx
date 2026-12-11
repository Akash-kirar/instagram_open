import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';
import { isVideoMedia, processMediaFile, safeImageUrl, safeWebsiteUrl } from './data/appData.js';
import { rankForYouPosts } from './utils/feedRanking.js';

vi.mock('./lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: null } })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signOut: vi.fn(async () => ({})),
    },
  },
}));

async function renderApp() {
  let utils;
  await act(async () => {
    utils = render(<App />);
  });
  return utils;
}

describe('Limit social app', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.dataset.theme = 'light';
    globalThis.fetch = vi.fn(async (url, opts) => {
      if (String(url).endsWith('/api/posts') && opts?.method === 'POST') {
        const body = JSON.parse(opts.body);
        return {
          ok: true,
          json: async () => ({
            id: 'guest-test-1',
            author: { id: 'akash', name: 'Akash Kirar', handle: '@akashkirar', avatar: '' },
            location: body.location || '',
            createdAt: 'Just now',
            caption: body.caption,
            image: body.image,
            tags: body.tags || [],
            likes: 0,
            comments: 0,
            isLiked: false,
            isSaved: false,
            commentList: [],
          }),
        };
      }
      return { ok: false, json: async () => [] };
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('allows guest user to skip auth, open Create Post, and share a post', async () => {
    await renderApp();
    fireEvent.click(screen.getAllByRole('button', { name: /create post/i })[0]);
    expect(screen.getByRole('button', { name: /skip for now/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /skip for now/i }));
    expect(screen.getByText(/share with your world/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/tell your story/i), {
      target: { value: 'Hello from Vitest!' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /share post/i }));
    });

    expect(await screen.findByText('Hello from Vitest!')).toBeInTheDocument();
  });

  it('opens full-image lightbox when clicking a post image', async () => {
    await renderApp();
    const triggers = screen.getAllByRole('button', { name: /view full image/i });
    fireEvent.click(triggers[0]);
    expect(screen.getByRole('dialog', { name: /full image preview/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /close full image/i }));
    expect(screen.queryByRole('dialog', { name: /full image preview/i })).not.toBeInTheDocument();
  });

  it('toggles dark and light mode and updates document theme', async () => {
    await renderApp();
    const toggles = screen.getAllByRole('button', { name: /switch to dark mode/i });
    fireEvent.click(toggles[0]);
    expect(document.documentElement.dataset.theme).toBe('dark');

    const lightToggles = screen.getAllByRole('button', { name: /switch to light mode/i });
    fireEvent.click(lightToggles[0]);
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('keeps personal Notes completely separate from the Home post feed', async () => {
    await renderApp();
    fireEvent.click(screen.getAllByRole('button', { name: /notes/i })[0]);
    expect(await screen.findByText(/your notes/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/note title/i), {
      target: { value: 'Secret Todo' },
    });
    fireEvent.change(screen.getByPlaceholderText(/write your note/i), {
      target: { value: 'Private note body' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add note/i }));
    expect(screen.getByText('Secret Todo')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /^home$/i })[0]);
    expect(screen.queryByText('Secret Todo')).not.toBeInTheDocument();
    expect(screen.queryByText('Private note body')).not.toBeInTheDocument();
  });

  it('supports editing Profile details, opening Settings, and sending Messages', async () => {
    await renderApp();
    fireEvent.click(screen.getAllByRole('button', { name: /^profile$/i })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: /edit profile/i })[0]);

    const nameInput = screen.getByDisplayValue('Akash Kirar');
    fireEvent.change(nameInput, { target: { value: 'Akash Updated' } });
    fireEvent.click(screen.getByRole('button', { name: /save profile/i }));

    expect(screen.getAllByText(/akash updated/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /settings/i }));
    expect(screen.getByRole('dialog', { name: /settings/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /close settings/i }));

    fireEvent.click(screen.getAllByRole('button', { name: /messages/i })[0]);
    expect(screen.getByRole('dialog', { name: /messages/i })).toBeInTheDocument();
  });

  it('supports photo filters, editing a guest post, and creator modal', async () => {
    await renderApp();
    fireEvent.click(screen.getAllByRole('button', { name: /create post/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: /skip for now/i }));

    fireEvent.click(screen.getByRole('button', { name: 'Warm' }));
    fireEvent.change(screen.getByPlaceholderText(/tell your story/i), {
      target: { value: 'Warm sunset shot' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /share post/i }));
    });
    expect(await screen.findByText('Warm sunset shot')).toBeInTheDocument();

    const optionsButtons = screen.getAllByRole('button', { name: /post options/i });
    fireEvent.click(optionsButtons[0]);
    fireEvent.click(screen.getByRole('button', { name: /edit post/i }));

    const editTextarea = screen.getByDisplayValue('Warm sunset shot');
    fireEvent.change(editTextarea, { target: { value: 'Edited warm sunset' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
    });
    expect(screen.getByText('Edited warm sunset')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Nisha Kapoor'));
    expect(screen.getByRole('dialog', { name: /nisha kapoor profile/i })).toBeInTheDocument();
  });

  it('sanitizes unsafe website URLs and supports quick emoji insertion in Create Post', async () => {
    expect(safeWebsiteUrl('javascript:alert(1)')).toBeNull();
    expect(safeWebsiteUrl('akash.dev')).toBe('https://akash.dev/');

    await renderApp();
    fireEvent.click(screen.getAllByRole('button', { name: /create post/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: /skip for now/i }));

    fireEvent.click(screen.getByRole('button', { name: '📸' }));
    expect(screen.getByPlaceholderText(/tell your story/i)).toHaveValue('📸');
  });

  it('answers Ask AI strictly based on Notes by default and supports Notes + Posts mode', async () => {
    await renderApp();
    fireEvent.click(screen.getAllByRole('button', { name: /notes/i })[0]);
    expect(await screen.findByText(/your notes/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/note title/i), {
      target: { value: 'Trip Packing' },
    });
    fireEvent.change(screen.getByPlaceholderText(/write your note/i), {
      target: { value: 'Bring passport and tripod' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add note/i }));

    fireEvent.click(screen.getAllByRole('button', { name: /ask ai/i })[0]);
    expect(await screen.findByRole('region', { name: /ask ai assistant/i })).toBeInTheDocument();

    const input = screen.getByPlaceholderText(/ask a question based only on your notes/i);
    fireEvent.change(input, { target: { value: 'What should I bring for trip?' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /submit question/i }));
    });
    expect((await screen.findAllByText(/bring passport and tripod/i)).length).toBeGreaterThan(0);

    // Post-only content should NOT be used while in Notes Only mode.
    fireEvent.change(input, { target: { value: 'Lake Louise' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /submit question/i }));
    });
    expect(await screen.findByText(/couldn't find anything matching/i)).toBeInTheDocument();

    // Switch to Notes + Posts and ask again.
    fireEvent.click(screen.getByRole('button', { name: 'Notes + Posts' }));
    const bothInput = screen.getByPlaceholderText(/ask a question based on your notes and posts/i);
    fireEvent.change(bothInput, { target: { value: 'Lake Louise' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /submit question/i }));
    });
    expect(await screen.findByText(/nisha kapoor \(lake louise, canada\)/i)).toBeInTheDocument();
  });

  it('displays Gemini AI badge in Ask AI and generates AI captions in Create Post', async () => {
    globalThis.fetch = vi.fn(async (url, opts) => {
      if (String(url).endsWith('/api/ask-ai') && opts?.method === 'POST') {
        return {
          ok: true,
          json: async () => ({
            answer: 'Your packing note reminds you to pack a tripod.',
            sources: [{ id: 'n1', kind: 'note', title: 'Trip Packing', excerpt: 'Bring passport and tripod' }],
            scopeUsed: 'notes',
            provider: 'gemini',
            model: 'gemini-3.8-flash',
          }),
        };
      }
      if (String(url).endsWith('/api/ai-caption') && opts?.method === 'POST') {
        return {
          ok: true,
          json: async () => ({
            caption: 'Golden espresso light before the morning rush hits the studio.',
            tags: ['StudioMorning', 'CoffeeCraft', 'DailyMoment'],
            provider: 'gemini',
            model: 'gemini-3.8-flash',
          }),
        };
      }
      return { ok: false, json: async () => [] };
    });

    await renderApp();

    // Verify Gemini AI badge in Ask AI.
    fireEvent.click(screen.getAllByRole('button', { name: /ask ai/i })[0]);
    expect(await screen.findByRole('region', { name: /ask ai assistant/i })).toBeInTheDocument();

    const askInput = screen.getByPlaceholderText(/ask a question based only on your notes/i);
    fireEvent.change(askInput, { target: { value: 'Trip packing?' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /submit question/i }));
    });
    expect(await screen.findByText(/gemini ai/i)).toBeInTheDocument();
    expect(screen.getByText(/pack a tripod/i)).toBeInTheDocument();

    // Verify AI Write Caption in Create Post.
    fireEvent.click(screen.getAllByRole('button', { name: /create post/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: /skip for now/i }));

    fireEvent.change(screen.getByPlaceholderText(/tell your story/i), {
      target: { value: 'Morning espresso' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /ai write caption/i }));
    });

    expect(screen.getByPlaceholderText(/tell your story/i)).toHaveValue(
      'Golden espresso light before the morning rush hits the studio.'
    );
    expect(screen.getByPlaceholderText(/travel, nature/i)).toHaveValue(
      'StudioMorning, CoffeeCraft, DailyMoment'
    );
  });

  it('validates image URLs, expands People You May Know, opens Following modal, and blocks creators', async () => {
    expect(safeImageUrl('javascript:alert(1)')).toBe('');
    expect(safeImageUrl('http://insecure.example/a.png')).toBe('');
    expect(safeImageUrl('https://images.unsplash.com/photo-1?auto=format')).toBe(
      'https://images.unsplash.com/photo-1?auto=format'
    );

    await renderApp();

    // Expand People You May Know beyond the initial 3 entries.
    expect(screen.queryByText('Arjun Nair')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /see all \(5\)/i }));
    expect(screen.getByText('Arjun Nair')).toBeInTheDocument();

    // Open Following modal from ProfileCard stats.
    fireEvent.click(screen.getByRole('button', { name: /^\d+\s*following$/i }));
    expect(screen.getByRole('dialog', { name: /following creators/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /close following list/i }));

    // Block Nisha Kapoor from post options and confirm her post is hidden.
    const nishaArticle = screen.getByText('Nisha Kapoor').closest('article');
    const nishaOptions = nishaArticle.querySelector('button[aria-label="Post options"]');
    fireEvent.click(nishaOptions);
    fireEvent.click(screen.getByRole('button', { name: /block nisha kapoor/i }));
    expect(screen.queryByText(/found a little corner of calm/i)).not.toBeInTheDocument();
  });

  it('supports For You ranking, creator search strip, Report modal, and Note-to-Post workflow', async () => {
    const ranked = rankForYouPosts(
      [
        { id: 'a', author: { handle: '@other' }, tags: ['Tech'], likes: 10, comments: 0 },
        { id: 'b', author: { handle: '@fav' }, tags: ['Travel'], likes: 5, comments: 0 },
      ],
      { following: ['@fav'], interests: ['Travel'] },
    );
    expect(ranked[0].id).toBe('b');
    expect(ranked[0]._reason).toBe('Following');

    await renderApp();

    // Search discovery strip finds matching creator & tag.
    fireEvent.change(screen.getByPlaceholderText(/search people, photos, or tags/i), {
      target: { value: 'Riya' },
    });
    expect(await screen.findByText('@riyasingh')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /clear search/i }));

    // Save a post idea to private Notes and verify it stays off Home feed.
    const nishaArticle = screen.getByText('Nisha Kapoor').closest('article');
    fireEvent.click(nishaArticle.querySelector('button[aria-label="Post options"]'));
    fireEvent.click(screen.getByRole('button', { name: /save idea to notes/i }));

    // Report post modal hides the post upon submission.
    fireEvent.click(nishaArticle.querySelector('button[aria-label="Post options"]'));
    fireEvent.click(screen.getByRole('button', { name: /report post/i }));
    expect(screen.getByRole('dialog', { name: /report post/i })).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /submit report & hide post/i }));
    });
    expect(screen.queryByText(/found a little corner of calm/i)).not.toBeInTheDocument();

    // Verify saved idea appeared in Notes and Turn into Post opens composer prefilled.
    fireEvent.click(screen.getAllByRole('button', { name: /notes/i })[0]);
    expect(await screen.findByText(/idea from nisha kapoor/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /turn note into post/i }));
    fireEvent.click(screen.getByRole('button', { name: /skip for now/i }));
    expect(screen.getByDisplayValue(/idea from nisha kapoor/i)).toBeInTheDocument();
  });

  it('allows uploading videos up to 2 MB, rejects >2 MB videos, and posts video moments', async () => {
    expect(isVideoMedia('data:video/mp4;base64,AAAA')).toBe(true);
    expect(isVideoMedia('https://example.com/clip.mp4')).toBe(true);

    const tooBig = new File([new Uint8Array(2 * 1024 * 1024 + 10)], 'large.mp4', {
      type: 'video/mp4',
    });
    await expect(processMediaFile(tooBig)).rejects.toThrow(/2 MB/i);

    const smallVideo = new File([new Uint8Array(1024)], 'clip.mp4', { type: 'video/mp4' });
    const processed = await processMediaFile(smallVideo);
    expect(processed.mediaType).toBe('video');
    expect(processed.url.startsWith('data:video/mp4;base64,')).toBe(true);

    await renderApp();
    fireEvent.click(screen.getAllByRole('button', { name: /^video$/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: /skip for now/i }));

    expect(screen.getByText(/max/i)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/paste an image or video url/i), {
      target: { value: 'https://example.com/sunset.mp4' },
    });
    fireEvent.change(screen.getByPlaceholderText(/tell your story/i), {
      target: { value: 'Sunset video test' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /share post/i }));
    });
    expect(await screen.findByText('Sunset video test')).toBeInTheDocument();
    expect(document.querySelector('video.post-video')).toBeTruthy();
  });
});
