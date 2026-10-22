import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Table } from '@/components/ui/index.jsx';

describe('Table', () => {
  it('sorts rows and paginates when the data exceeds the page size', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Table
          columns={[{ key: 'name', label: 'Name', sortable: true }]}
          data={[{ id: '2', name: 'Berta' }, { id: '1', name: 'Asha' }]}
          pageSize={1}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sort by Name' }));
    expect(screen.getByRole('cell', { name: 'Asha' })).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(screen.getByRole('cell', { name: 'Berta' })).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Pagination' })).getByText('Page 2 of 2')).toBeInTheDocument();
  });
});
