import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import SortOptionItem from './SortOptionItem';

describe('SortOptionItem', () => {
  it('renders the option label', () => {
    render(
      <select>
        <SortOptionItem handleSortChange={vi.fn()} option="Popular" />
      </select>,
    );

    expect(screen.getByRole('option', {name: 'Popular'})).toBeInTheDocument();
  });

  it('calls handleSortChange with the selected option when clicked', () => {
    const handleSortChange = vi.fn();
    render(
      <select>
        <SortOptionItem handleSortChange={handleSortChange} option="Oldest" />
      </select>,
    );

    fireEvent.click(screen.getByRole('option', {name: 'Oldest'}));

    expect(handleSortChange).toHaveBeenCalledOnce();
    expect(handleSortChange).toHaveBeenCalledWith('Oldest');
  });
});
