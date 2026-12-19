import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MissionCard, type SaveStep } from './MissionCard';

const task = {
  id: 'd1',
  dayLabel: 'Day 1',
  dayNumber: 1,
  title: 'Plan your VPC',
  duration: '25 min',
  learningFocus: 'Review CIDR notation.',
  actionItem: 'Sketch two subnets.',
  isCompleted: false,
  steps: [
    {
      id: 'network',
      title: 'Choose the VPC range',
      instruction: 'Plan the network.',
      complete: true,
      values: ['10.0.0.0/16'],
    },
    {
      id: 'subnets',
      title: 'Define two subnets',
      instruction: 'Enter two ranges.',
      complete: false,
      values: [],
    },
    {
      id: 'review',
      title: 'Review the plan',
      instruction: 'Review your blueprint.',
      complete: false,
      values: [],
    },
  ],
};

describe('MissionCard', () => {
  it('resumes a partially completed exercise and saves its ranges into the blueprint', async () => {
    function Harness() {
      const [data, setData] = useState(task);
      const [expanded, setExpanded] = useState(false);
      const save: SaveStep = async (id, complete, values = []) => {
        setData({
          ...data,
          steps: data.steps.map((s) => (s.id === id ? { ...s, complete, values } : s)),
        });
        return true;
      };
      return (
        <MissionCard
          task={data}
          expanded={expanded}
          onExpand={() => setExpanded(!expanded)}
          onToggleTask={vi.fn()}
          busy={false}
          save={save}
        />
      );
    }
    render(<Harness />);
    expect(screen.getByText(/Up next.*Define two subnets/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'View 3 steps' }));
    fireEvent.change(screen.getByLabelText('Subnet A CIDR'), { target: { value: '10.0.1.0/24' } });
    fireEvent.change(screen.getByLabelText('Subnet B CIDR'), { target: { value: '10.0.2.0/24' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save ranges' }));
    await waitFor(() => expect(screen.getByText('2 of 3 steps complete')).toBeVisible());
    expect(screen.getByText('Review your blueprint.')).toBeVisible();
    expect(within(screen.getByRole('figure')).getByText('10.0.2.0/24')).toBeVisible();
  });
});
