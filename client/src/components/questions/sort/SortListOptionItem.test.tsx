import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import SortListOptionItem from './SortListOptionItem';

describe('SortListOptionItem', () => {
  it('renders the option without a separator by default', () => {
    render(
      <ul>
        <SortListOptionItem handleSortChange={vi.fn()} option="Popular" />
      </ul>,
    );

    expect(screen.getByRole('listitem')).toHaveTextContent('Popular');
    expect(screen.queryByText('|')).not.toBeInTheDocument();
  });

  it('renders a separator when requested and handles clicks on it', () => {
    const handleSortChange = vi.fn();
    render(
      <ul>
        <SortListOptionItem
          handleSortChange={handleSortChange}
          option="Oldest"
          separator
        />
      </ul>,
    );

    expect(screen.getByRole('listitem')).toHaveTextContent('Oldest');
    fireEvent.click(screen.getByText('|'));

    expect(handleSortChange).toHaveBeenCalledOnce();
    expect(handleSortChange).toHaveBeenCalledWith('Oldest');
  });

  it('calls handleSortChange when the option label is clicked', () => {
    const handleSortChange = vi.fn();
    render(
      <ul>
        <SortListOptionItem handleSortChange={handleSortChange} option="Popular" />
      </ul>,
    );

    fireEvent.click(screen.getByText('Popular'));

    expect(handleSortChange).toHaveBeenCalledOnce();
    expect(handleSortChange).toHaveBeenCalledWith('Popular');
  });
});
