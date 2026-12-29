import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PaperWorkflow } from '@/components/admin/paper-workflow';
import { BookmarkButton } from '@/components/papers/paper-actions';
import { PaperCard } from '@/components/papers/paper-card';
import { NavLinks } from '@/components/site/nav-links';
import { ToastProvider } from '@/components/ui/toast';
import { adminPaper, stubFetch, summary, userWith } from './fixtures';

const user = userEvent.setup();

describe('PaperCard', () => {
  it('links to the paper and names its language', () => {
    render(<PaperCard paper={summary} />);
    expect(screen.getByRole('link', { name: 'Sample paper' })).toHaveAttribute(
      'href',
      '/papers/sample-paper',
    );
    expect(screen.getByText('Sinhala')).toBeVisible();
    expect(screen.queryByText('Marking scheme')).not.toBeInTheDocument();
  });
});

describe('BookmarkButton', () => {
  const show = () =>
    render(
      <ToastProvider>
        <BookmarkButton paperId="p" initial={false} />
      </ToastProvider>,
    );

  it('saves', async () => {
    const fetch = stubFetch(204);
    show();
    await user.click(screen.getByRole('button', { name: 'Bookmark' }));
    expect(fetch).toHaveBeenCalledWith(
      '/api/v1/bookmarks/p',
      expect.objectContaining({ method: 'PUT' }),
    );
    expect(await screen.findByRole('button', { name: 'Remove bookmark' })).toBeVisible();
  });

  it('does not claim success when the request fails', async () => {
    stubFetch(404, { error: { code: 'NOT_FOUND', message: 'Paper was not found.' } });
    show();
    await user.click(screen.getByRole('button', { name: 'Bookmark' }));
    expect(await screen.findByText('Paper was not found.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Bookmark' })).toBeEnabled();
  });
});

describe('PaperWorkflow', () => {
  const buttons = () => screen.queryAllByRole('button').map((button) => button.textContent);

  it('offers editors no review or publish actions', () => {
    render(
      <PaperWorkflow
        paper={adminPaper({ reviewStatus: 'pending' })}
        user={userWith('content_manager')}
      />,
    );
    expect(buttons()).toEqual([]);
  });

  it('offers reviewers a decision, but not on their own upload', () => {
    const admin = userWith('administrator');
    const paper = adminPaper({ reviewStatus: 'pending' });
    const { rerender } = render(<PaperWorkflow paper={paper} user={admin} />);
    expect(buttons()).toEqual(['Approve', 'Request changes', 'Delete paper']);
    rerender(
      <PaperWorkflow
        paper={{ ...paper, uploadedBy: { id: admin.id, displayName: 'Me' } }}
        user={admin}
      />,
    );
    expect(buttons()).toEqual(['Delete paper']);
  });

  it('does not offer to delete a published paper', () => {
    render(
      <PaperWorkflow
        paper={adminPaper({ status: 'published', reviewStatus: 'approved' })}
        user={userWith('administrator')}
      />,
    );
    expect(buttons()).toEqual(['Archive', 'Return to draft']);
  });
});

describe('NavLinks', () => {
  it('marks the current page', () => {
    const items = [
      { href: '/subjects', label: 'Subjects' },
      { href: '/grades', label: 'Grades' },
    ];
    render(<NavLinks label="Main" items={items} />);
    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Subjects');
  });
});
