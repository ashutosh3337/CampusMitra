import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DuplicateMatchModal } from './DuplicateMatchModal';
import { createSeedTickets } from '../../lib/seed-data';
import type { DuplicateMatch } from '../../types';

describe('DuplicateMatchModal', () => {
  it('shows the clean state when no duplicate matches exist', () => {
    render(
      <DuplicateMatchModal
        duplicateMatches={[]}
        currentUserId="usr-student-101"
        upvotedDuplicateId={null}
        onUpvoteDuplicate={vi.fn()}
        onTrackTickets={vi.fn()}
      />
    );

    expect(screen.getByText('Duplicate Issue Detection')).toBeInTheDocument();
    expect(
      screen.getByText('No active duplicate reports found for this building and room.')
    ).toBeInTheDocument();
  });

  it('displays duplicate matches and triggers upvote and track ticket callbacks', async () => {
    const user = userEvent.setup();
    const seed = createSeedTickets();
    const matchTicket = { ...seed[0], upvotedBy: ['usr-other-999'], upvotes: 14 };
    const matches: DuplicateMatch[] = [
      {
        ticket: matchTicket,
        similarityScore: 0.88,
        matchReason: 'Same building & room · Matching issue keywords',
      },
    ];

    const onUpvoteDuplicate = vi.fn();
    const onTrackTickets = vi.fn();

    const { rerender } = render(
      <DuplicateMatchModal
        duplicateMatches={matches}
        semanticDuplicateReason="Both reports describe Lab 204 packet drops."
        currentUserId="usr-student-101"
        upvotedDuplicateId={null}
        onUpvoteDuplicate={onUpvoteDuplicate}
        onTrackTickets={onTrackTickets}
      />
    );

    expect(screen.getByText('Both reports describe Lab 204 packet drops.')).toBeInTheDocument();
    expect(screen.getByText(matchTicket.title)).toBeInTheDocument();

    const upvoteBtn = screen.getByRole('button', { name: /Upvote Existing \(14\)/i });
    expect(upvoteBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(upvoteBtn);
    expect(onUpvoteDuplicate).toHaveBeenCalledWith(matchTicket.id);

    rerender(
      <DuplicateMatchModal
        duplicateMatches={[
          {
            ...matches[0],
            ticket: { ...matchTicket, upvotes: 15, upvotedBy: ['usr-other-999', 'usr-student-101'] },
          },
        ]}
        currentUserId="usr-student-101"
        upvotedDuplicateId={matchTicket.id}
        onUpvoteDuplicate={onUpvoteDuplicate}
        onTrackTickets={onTrackTickets}
      />
    );

    const upvotedBtn = screen.getByRole('button', { name: /Upvoted \(15\)/i });
    expect(upvotedBtn).toHaveAttribute('aria-pressed', 'true');

    const trackBtn = screen.getByRole('button', { name: /Track Ticket/i });
    await user.click(trackBtn);
    expect(onTrackTickets).toHaveBeenCalledTimes(1);
  });
});
