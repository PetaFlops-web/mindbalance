import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Dialog } from './Dialog';

function DialogHarness() {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Buka modal
      </button>
      <Dialog open={open} title="Contoh Dialog" onClose={() => setOpen(false)}>
        <button type="button">Aksi pertama</button>
        <button type="button">Aksi kedua</button>
      </Dialog>
    </div>
  );
}

describe('Dialog (focus trap, restore focus, & Escape)', () => {
  it('memindahkan fokus ke dalam dialog, menjaga Tab di dalam dialog, dan memulihkan fokus saat ditutup', async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);

    const trigger = screen.getByRole('button', { name: 'Buka modal' });
    trigger.focus();
    expect(trigger).toHaveFocus();

    await user.click(trigger);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');
    expect(dialog.contains(document.activeElement)).toBe(true);

    const closeBtn = screen.getByRole('button', { name: 'Tutup' });
    const firstAction = screen.getByRole('button', { name: 'Aksi pertama' });
    const secondAction = screen.getByRole('button', { name: 'Aksi kedua' });

    // Tab berputar di dalam dialog: Tutup -> Aksi pertama -> Aksi kedua -> Tutup
    await user.tab();
    expect(closeBtn).toHaveFocus();
    await user.tab();
    expect(firstAction).toHaveFocus();
    await user.tab();
    expect(secondAction).toHaveFocus();
    await user.tab();
    expect(closeBtn).toHaveFocus();

    // Shift+Tab dari tombol pertama melompat ke tombol terakhir di dalam dialog
    await user.tab({ shift: true });
    expect(secondAction).toHaveFocus();

    // Escape menutup dialog dan mengembalikan fokus ke pemicu
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
    expect(trigger).toHaveFocus();
  });
});
