import { fireEvent, render, screen } from '@testing-library/react';
import { ParticipationChart, DemographicsChart } from './index.jsx';

describe('analytics charts', () => {
  it('renders accessible chart and accessible data table view', () => {
    render(<ParticipationChart data={{ series: [{ date: 'Oct 1', votes: 12 }], totalVotes: 12, turnoutPercent: 30 }}/>);
    expect(screen.getByRole('img', { name: /line and area chart/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /view as table/i }));
    expect(screen.getByRole('table')).toHaveTextContent('Oct 1');
  });
  it('suppresses demographic cohorts below five people', () => {
    const data = { ageGroup: { groups: [{ name: '18-24', count: 4 }, { name: '25-34', count: 8 }] }, gender: { groups: [] } };
    render(<DemographicsChart data={data} />);
    fireEvent.click(screen.getByRole('button', { name: /view as table/i }));
    expect(screen.getByRole('table')).toHaveTextContent('25-34');
    expect(screen.getByRole('table')).not.toHaveTextContent('18-24');
  });
});
