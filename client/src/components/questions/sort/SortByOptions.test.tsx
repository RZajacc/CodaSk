import {fireEvent, render, screen, within} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {SortByOptions} from './SortByOptions';

describe('SortByOptions', () => {
  const options = ['All', 'Popular', 'Oldest'];

  it('renders the title and options in both controls with list separators', () => {
    render(
      <SortByOptions
        title="Sort by:"
        handleSortChange={vi.fn()}
        options={options}
      />
    );

    expect(screen.getByText('Sort by:')).toBeInTheDocument();

    const selectOptions = within(screen.getByRole('combobox')).getAllByRole(
      'option'
    );
    expect(selectOptions.map((option) => option.textContent)).toEqual(options);

    const listItems = within(
      screen.getByRole('list', {hidden: true})
    ).getAllByRole('listitem', {hidden: true});
    expect(listItems).toHaveLength(3);
    expect(listItems[0]).toHaveTextContent(/^All \|$/);
    expect(listItems[1]).toHaveTextContent(/^Popular \|$/);
    expect(listItems[2]).toHaveTextContent(/^Oldest$/);
  });

  it('passes the selected option to the handler when a select option is clicked', () => {
    const handleSortChange = vi.fn();
    render(
      <SortByOptions
        title="Sort by:"
        handleSortChange={handleSortChange}
        options={options}
      />
    );

    fireEvent.click(screen.getByRole('option', {name: 'Popular'}));

    expect(handleSortChange).toHaveBeenCalledOnce();
    expect(handleSortChange).toHaveBeenCalledWith('Popular');
  });

  it('passes the selected option to the handler when a list item is clicked', () => {
    const handleSortChange = vi.fn();
    render(
      <SortByOptions
        title="Sort by:"
        handleSortChange={handleSortChange}
        options={options}
      />
    );

    const list = screen.getByRole('list', {hidden: true});
    fireEvent.click(within(list).getByText('Oldest'));

    expect(handleSortChange).toHaveBeenCalledOnce();
    expect(handleSortChange).toHaveBeenCalledWith('Oldest');
  });
});
