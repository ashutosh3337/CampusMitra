import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReportLocationFields } from './ReportLocationFields';
import { CAMPUS_BUILDINGS } from '../../lib/seed-data';

describe('ReportLocationFields', () => {
  it('allows selecting building chips, floor chips, quick-fill room presets, and displays validation alerts', async () => {
    const user = userEvent.setup();
    const onSelectBuilding = vi.fn();
    const onSelectFloor = vi.fn();
    const onChangeRoom = vi.fn();

    render(
      <ReportLocationFields
        building={CAMPUS_BUILDINGS[1].building}
        floor="2nd Floor"
        roomOrArea=""
        roomError="Please specify the room, lab, or area."
        onSelectBuilding={onSelectBuilding}
        onSelectFloor={onSelectFloor}
        onChangeRoom={onChangeRoom}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please specify the room, lab, or area.'
    );

    await user.click(screen.getByRole('button', { name: /Central Library & Commons/i }));
    expect(onSelectBuilding).toHaveBeenCalledWith('Central Library & Commons');

    await user.click(screen.getByRole('button', { name: '3rd Floor' }));
    expect(onSelectFloor).toHaveBeenCalledWith('3rd Floor');

    await user.click(screen.getByRole('button', { name: 'Server Room' }));
    expect(onChangeRoom).toHaveBeenCalledWith('Server Room');

    const roomInput = screen.getByLabelText(/Room, Lab, or Specific Area/i);
    await user.type(roomInput, 'Lab 204');
    expect(onChangeRoom).toHaveBeenCalled();
  });
});
