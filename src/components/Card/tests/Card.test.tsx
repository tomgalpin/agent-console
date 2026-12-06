import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Card, CardBody, CardFoot, CardHead } from '../Card';

describe('Card', () => {
  it('is an article with the default tone', () => {
    render(<Card aria-label="Approval">Body</Card>);
    const card = screen.getByRole('article', { name: 'Approval' });
    expect(card).toHaveClass('card', 'card--default');
  });

  it('can render as a section or div and take a tone', () => {
    const { container } = render(
      <>
        <Card as="section" tone="attention" aria-label="Waiting">
          A
        </Card>
        <Card as="div" tone="quiet">
          B
        </Card>
      </>,
    );
    expect(screen.getByRole('region', { name: 'Waiting' })).toHaveClass('card--attention');
    expect(container.querySelector('div.card')).toHaveClass('card--quiet');
  });

  it('lays out head, body and foot in order', () => {
    render(
      <Card aria-label="Send this email?">
        <CardHead>Head</CardHead>
        <CardBody>Body</CardBody>
        <CardFoot>Foot</CardFoot>
      </Card>,
    );
    const parts = [...screen.getByRole('article').children].map((el) => el.className);
    expect(parts).toEqual(['card__head', 'card__body', 'card__foot']);
  });
});
