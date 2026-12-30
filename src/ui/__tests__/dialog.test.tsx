import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useEffect } from 'react';

import { DialogProvider, useConfirm, type ConfirmOptions } from '../Dialog';
import { ThemeProvider } from '../theme';

const OPTIONS: ConfirmOptions = {
  title: 'Deaccession this object',
  body: 'It cannot be returned.',
  action: 'Deaccession',
  cancel: 'Keep it',
  destructive: true,
};

function Asks({ onAnswer }: { onAnswer: (value: boolean) => void }) {
  const confirm = useConfirm();
  useEffect(() => {
    void confirm(OPTIONS).then(onAnswer);
  }, [confirm, onAnswer]);
  return null;
}

async function ask() {
  const onAnswer = jest.fn();
  await render(
    <ThemeProvider wall="day">
      <DialogProvider>
        <Asks onAnswer={onAnswer} />
      </DialogProvider>
    </ThemeProvider>,
  );
  return onAnswer;
}

describe('the dialog card', () => {
  it('shows the question and resolves true for the action', async () => {
    const onAnswer = await ask();
    expect(screen.getByText('Deaccession this object')).toBeTruthy();
    expect(screen.getByText('It cannot be returned.')).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByText('Deaccession')));
    expect(onAnswer).toHaveBeenCalledWith(true);
    expect(screen.queryByText('Deaccession this object')).toBeNull();
  });

  it('resolves false when declined', async () => {
    const onAnswer = await ask();
    await act(async () => fireEvent.press(screen.getByText('Keep it')));
    expect(onAnswer).toHaveBeenCalledWith(false);
  });
});
